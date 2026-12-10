import {
  CardsDB,
  type Card,
  type CardSet,
  type Holding,
  type Pack,
  type Section,
  type Trade,
} from './db'
import { BACKUP_APP_ID, BACKUP_VERSION, type BackupData, type BackupFile } from './backup'
import { normalizeNumber } from '../lib/cardNumber'
import { classifyPack, countIds, tradeDelta, type PackEntryKind } from '../lib/collection'

export type { Card, CardSet, Holding, Pack, Section, SectionKind, Trade } from './db'

export type SetInput = Omit<CardSet, 'id' | 'createdAt' | 'archived' | 'isPreset'> &
  Partial<Pick<CardSet, 'id' | 'createdAt' | 'archived' | 'isPreset'>>

/** Section à enregistrer : sans id = nouvelle. `key` relie les cartes à une section pas encore créée. */
export type SectionDraft = Omit<Section, 'id' | 'setId'> & { id?: string; key: string }
/** Carte à enregistrer : sans id = nouvelle. `sectionKey` = `key` de sa section. */
export type CardDraft = Omit<Card, 'id' | 'setId' | 'sectionId'> & { id?: string; sectionKey: string }

export interface SetContentInput {
  set: SetInput
  sections: SectionDraft[]
  cards: CardDraft[]
}

export interface SetContent {
  set: CardSet
  sections: Section[]
  cards: Card[]
  holdings: Holding[]
}

export interface Snapshot {
  sets: CardSet[]
  sections: Section[]
  cards: Card[]
  holdings: Holding[]
}

export type PackInput = Omit<Pack, 'id' | 'createdAt'>
export type TradeInput = Omit<Trade, 'id' | 'createdAt'>

export type MetaKey =
  | 'persistGranted'
  | 'lastBackupAt'
  /** Dernier set utilisé pour ouvrir un paquet ou faire un échange. */
  | 'lastSetId'

/**
 * Point d'accès unique aux données. Les composants ne parlent qu'à cette
 * interface : une implémentation synchronisée pourra remplacer Dexie plus tard.
 */
export interface Repository {
  // Sets
  listSets(opts?: { includeArchived?: boolean }): Promise<CardSet[]>
  getSnapshot(opts?: { includeArchived?: boolean }): Promise<Snapshot>
  getSetContent(id: string): Promise<SetContent | undefined>
  /** Crée ou remplace un set avec ses sections et cartes (une seule transaction). */
  saveSetContent(input: SetContentInput): Promise<CardSet>
  setSetArchived(id: string, archived: boolean): Promise<void>
  /** Refuse (SetInUseError) si des paquets ou des échanges utilisent ce set. */
  deleteSet(id: string): Promise<void>

  // Possession
  setQuantity(cardId: string, quantity: number): Promise<void>
  /** Ajoute delta (jamais sous 0). Renvoie la nouvelle quantité. */
  adjustQuantity(cardId: string, delta: number): Promise<number>
  setValue(cardId: string, value: number | undefined): Promise<void>
  setNote(cardId: string, note: string | undefined): Promise<void>

  // Paquets
  listPacks(setId?: string): Promise<Pack[]>
  /** Ajoute 1 à chaque carte du paquet (transaction). Renvoie le classement nouvelle / double. */
  savePack(input: PackInput): Promise<{ pack: Pack; kinds: PackEntryKind[] }>
  /** Supprime le paquet et retire ses cartes des quantités. */
  deletePack(id: string): Promise<void>

  // Échanges
  listTrades(): Promise<Trade[]>
  /** Retire les cartes données, ajoute les reçues (transaction). InsufficientQuantityError sinon. */
  saveTrade(input: TradeInput): Promise<Trade>
  /** Supprime l'échange et rétablit les quantités. */
  deleteTrade(id: string): Promise<void>

  // Méta
  getMeta<T = unknown>(key: MetaKey): Promise<T | undefined>
  setMeta(key: MetaKey, value: unknown): Promise<void>

  // Sauvegarde
  exportAll(): Promise<BackupFile>
  /** Remplace TOUTES les données par le contenu de la sauvegarde. */
  replaceAll(data: BackupData): Promise<void>

  subscribe(listener: () => void): () => void
}

export class SetInUseError extends Error {
  constructor() {
    super('SET_IN_USE')
    this.name = 'SetInUseError'
  }
}
export class PresetLockedError extends Error {
  constructor() {
    super('PRESET_LOCKED')
    this.name = 'PresetLockedError'
  }
}
export class DuplicateNumberError extends Error {
  number: string
  constructor(number: string) {
    super('DUPLICATE_NUMBER')
    this.number = number
    this.name = 'DuplicateNumberError'
  }
}
export class CardInUseError extends Error {
  number: string
  constructor(number: string) {
    super('CARD_IN_USE')
    this.number = number
    this.name = 'CardInUseError'
  }
}
export class InsufficientQuantityError extends Error {
  cardIds: string[]
  constructor(cardIds: string[]) {
    super('INSUFFICIENT_QUANTITY')
    this.cardIds = cardIds
    this.name = 'InsufficientQuantityError'
  }
}

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

const nowIso = () => new Date().toISOString()

const byDateDesc = <T extends { date: string; createdAt: string }>(a: T, b: T) =>
  a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)

export class DexieRepository implements Repository {
  private db: CardsDB
  private listeners = new Set<() => void>()

  constructor(db = new CardsDB()) {
    this.db = db
  }

  private emit() {
    this.listeners.forEach((l) => l())
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /* Sets */
  async listSets(opts?: { includeArchived?: boolean }) {
    const all = await this.db.sets.toArray()
    return all
      .filter((s) => opts?.includeArchived || !s.archived)
      .sort((a, b) => b.year.localeCompare(a.year) || a.name.localeCompare(b.name, 'fr-CA'))
  }

  async getSnapshot(opts?: { includeArchived?: boolean }): Promise<Snapshot> {
    const [sets, sections, cards, holdings] = await Promise.all([
      this.listSets(opts),
      this.db.sections.toArray(),
      this.db.cards.toArray(),
      this.db.holdings.toArray(),
    ])
    const ids = new Set(sets.map((s) => s.id))
    return {
      sets,
      sections: sections.filter((s) => ids.has(s.setId)),
      cards: cards.filter((c) => ids.has(c.setId)),
      holdings,
    }
  }

  async getSetContent(id: string): Promise<SetContent | undefined> {
    const set = await this.db.sets.get(id)
    if (!set) return undefined
    const [sections, cards] = await Promise.all([
      this.db.sections.where('setId').equals(id).sortBy('order'),
      this.db.cards.where('setId').equals(id).toArray(),
    ])
    const holdings = (await this.db.holdings.bulkGet(cards.map((c) => c.id))).filter(
      (h): h is Holding => h !== undefined,
    )
    return { set, sections, cards, holdings }
  }

  async saveSetContent(input: SetContentInput) {
    const { db } = this
    const saved = await db.transaction(
      'rw',
      [db.sets, db.sections, db.cards, db.holdings, db.packs, db.trades],
      async () => {
        const existing = input.set.id ? await db.sets.get(input.set.id) : undefined
        const set: CardSet = {
          ...existing,
          ...input.set,
          id: input.set.id ?? newId(),
          createdAt: existing?.createdAt ?? input.set.createdAt ?? nowIso(),
          archived: input.set.archived ?? existing?.archived ?? false,
          isPreset: existing?.isPreset ?? input.set.isPreset ?? false,
        }

        // Numéros uniques dans le set (nécessaire pour retrouver une carte par son numéro).
        const seen = new Set<string>()
        for (const c of input.cards) {
          const k = normalizeNumber(c.number)
          if (!k || seen.has(k)) throw new DuplicateNumberError(c.number)
          seen.add(k)
        }

        const oldSections = existing ? await db.sections.where('setId').equals(set.id).toArray() : []
        const oldCards = existing ? await db.cards.where('setId').equals(set.id).toArray() : []
        const keptCardIds = new Set(input.cards.map((c) => c.id).filter(Boolean))
        const removedCards = oldCards.filter((c) => !keptCardIds.has(c.id))

        if (removedCards.length) {
          if (set.isPreset) throw new PresetLockedError()
          // Une carte présente dans un paquet ou un échange ne peut pas disparaître.
          const used = new Set<string>()
          await db.packs.where('setId').equals(set.id).each((p) => p.cardIds.forEach((id) => used.add(id)))
          await db.trades.each((t) => [...t.gave, ...t.got].forEach((id) => used.add(id)))
          const blocked = removedCards.find((c) => used.has(c.id))
          if (blocked) throw new CardInUseError(blocked.number)
        }

        const sectionIdByKey = new Map<string, string>()
        const sections: Section[] = input.sections.map((s, i) => {
          const id = s.id ?? newId()
          sectionIdByKey.set(s.key, id)
          const { key: _key, ...rest } = s
          void _key
          return { ...rest, id, setId: set.id, order: i }
        })
        const cards: Card[] = input.cards.map((c) => {
          const sectionId = sectionIdByKey.get(c.sectionKey)
          if (!sectionId) throw new Error('UNKNOWN_SECTION')
          const { sectionKey: _sk, ...rest } = c
          void _sk
          return { ...rest, id: c.id ?? newId(), setId: set.id, sectionId }
        })

        const keptSectionIds = new Set(sections.map((s) => s.id))
        await db.sets.put(set)
        await db.sections.bulkDelete(oldSections.filter((s) => !keptSectionIds.has(s.id)).map((s) => s.id))
        await db.cards.bulkDelete(removedCards.map((c) => c.id))
        await db.holdings.bulkDelete(removedCards.map((c) => c.id))
        await db.sections.bulkPut(sections)
        await db.cards.bulkPut(cards)
        return set
      },
    )
    this.emit()
    return saved
  }

  async setSetArchived(id: string, archived: boolean) {
    await this.db.sets.update(id, { archived })
    this.emit()
  }

  async deleteSet(id: string) {
    const { db } = this
    await db.transaction('rw', [db.sets, db.sections, db.cards, db.holdings, db.packs, db.trades], async () => {
      if ((await db.packs.where('setId').equals(id).count()) > 0) throw new SetInUseError()
      const cardIds = (await db.cards.where('setId').equals(id).primaryKeys()) as string[]
      const ids = new Set(cardIds)
      let inTrade = false
      await db.trades.each((t) => {
        if ([...t.gave, ...t.got].some((c) => ids.has(c))) inTrade = true
      })
      if (inTrade) throw new SetInUseError()
      await db.holdings.bulkDelete(cardIds)
      await db.cards.bulkDelete(cardIds)
      await db.sections.where('setId').equals(id).delete()
      await db.sets.delete(id)
    })
    this.emit()
  }

  /* Possession */
  private async patchHolding(cardId: string, patch: (h: Holding) => Holding) {
    const cur = (await this.db.holdings.get(cardId)) ?? { cardId, quantity: 0, updatedAt: nowIso() }
    const next = patch({ ...cur })
    next.updatedAt = nowIso()
    await this.db.holdings.put(next)
    return next
  }

  async setQuantity(cardId: string, quantity: number) {
    await this.patchHolding(cardId, (h) => ({ ...h, quantity: Math.max(0, Math.round(quantity)) }))
    this.emit()
  }

  async adjustQuantity(cardId: string, delta: number) {
    const h = await this.db.transaction('rw', this.db.holdings, () =>
      this.patchHolding(cardId, (h) => ({ ...h, quantity: Math.max(0, h.quantity + delta) })),
    )
    this.emit()
    return h.quantity
  }

  async setValue(cardId: string, value: number | undefined) {
    await this.patchHolding(cardId, (h) => {
      const next = { ...h }
      if (value === undefined || !Number.isFinite(value)) delete next.value
      else next.value = Math.round(value * 100) / 100
      return next
    })
    this.emit()
  }

  async setNote(cardId: string, note: string | undefined) {
    await this.patchHolding(cardId, (h) => {
      const next = { ...h }
      const n = note?.trim()
      if (n) next.note = n
      else delete next.note
      return next
    })
    this.emit()
  }

  /** Applique des variations de quantité (jamais sous 0). À appeler dans une transaction. */
  private async applyDeltas(deltas: Map<string, number>) {
    for (const [cardId, d] of deltas) {
      if (d === 0) continue
      await this.patchHolding(cardId, (h) => ({ ...h, quantity: Math.max(0, h.quantity + d) }))
    }
  }

  /* Paquets */
  async listPacks(setId?: string) {
    const all = setId ? await this.db.packs.where('setId').equals(setId).toArray() : await this.db.packs.toArray()
    return all.sort(byDateDesc)
  }

  async savePack(input: PackInput) {
    const { db } = this
    const res = await db.transaction('rw', [db.packs, db.holdings, db.cards], async () => {
      const cards = await db.cards.bulkGet(input.cardIds)
      if (cards.some((c) => !c || c.setId !== input.setId)) throw new Error('UNKNOWN_CARD')
      const before = new Map<string, number>()
      for (const id of new Set(input.cardIds)) before.set(id, (await db.holdings.get(id))?.quantity ?? 0)
      const kinds = classifyPack(input.cardIds, (id) => before.get(id) ?? 0)
      const pack: Pack = { ...input, id: newId(), createdAt: nowIso() }
      if (!pack.notes?.trim()) delete pack.notes
      await db.packs.add(pack)
      await this.applyDeltas(countIds(input.cardIds))
      return { pack, kinds }
    })
    this.emit()
    return res
  }

  async deletePack(id: string) {
    const { db } = this
    await db.transaction('rw', [db.packs, db.holdings], async () => {
      const pack = await db.packs.get(id)
      if (!pack) return
      const d = new Map([...countIds(pack.cardIds)].map(([k, v]) => [k, -v]))
      await this.applyDeltas(d)
      await db.packs.delete(id)
    })
    this.emit()
  }

  /* Échanges */
  async listTrades() {
    return (await this.db.trades.toArray()).sort(byDateDesc)
  }

  async saveTrade(input: TradeInput) {
    const { db } = this
    const trade = await db.transaction('rw', [db.trades, db.holdings], async () => {
      const short: string[] = []
      for (const [id, n] of countIds(input.gave)) {
        const q = (await db.holdings.get(id))?.quantity ?? 0
        if (q < n) short.push(id)
      }
      if (short.length) throw new InsufficientQuantityError(short)
      const t: Trade = { ...input, id: newId(), createdAt: nowIso() }
      if (!t.partner?.trim()) delete t.partner
      if (!t.notes?.trim()) delete t.notes
      await db.trades.add(t)
      await this.applyDeltas(tradeDelta(t))
      return t
    })
    this.emit()
    return trade
  }

  async deleteTrade(id: string) {
    const { db } = this
    await db.transaction('rw', [db.trades, db.holdings], async () => {
      const t = await db.trades.get(id)
      if (!t) return
      const d = new Map([...tradeDelta(t)].map(([k, v]) => [k, -v]))
      await this.applyDeltas(d)
      await db.trades.delete(id)
    })
    this.emit()
  }

  /* Méta */
  async getMeta<T = unknown>(key: string) {
    const rec = await this.db.meta.get(key)
    return rec?.value as T | undefined
  }

  async setMeta(key: string, value: unknown) {
    await this.db.meta.put({ key, value })
    this.emit()
  }

  /* Sauvegarde */
  async exportAll(): Promise<BackupFile> {
    const { db } = this
    const [sets, sections, cards, holdings, packs, trades] = await Promise.all([
      db.sets.toArray(),
      db.sections.toArray(),
      db.cards.toArray(),
      db.holdings.toArray(),
      db.packs.toArray(),
      db.trades.toArray(),
    ])
    return {
      app: BACKUP_APP_ID,
      version: BACKUP_VERSION,
      exportedAt: nowIso(),
      sets,
      sections,
      cards,
      holdings,
      packs,
      trades,
    }
  }

  async replaceAll(data: BackupData) {
    const { db } = this
    const tables = [db.sets, db.sections, db.cards, db.holdings, db.packs, db.trades]
    await db.transaction('rw', tables, async () => {
      await Promise.all(tables.map((t) => t.clear()))
      await db.sets.bulkPut(data.sets)
      await db.sections.bulkPut(data.sections)
      await db.cards.bulkPut(data.cards)
      await db.holdings.bulkPut(data.holdings)
      await db.packs.bulkPut(data.packs)
      await db.trades.bulkPut(data.trades)
    })
    this.emit()
  }
}

/** Instance utilisée par l'application. */
export const repo: Repository = new DexieRepository()
