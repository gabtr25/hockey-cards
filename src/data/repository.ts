import {
  CardsDB,
  type Card,
  type CardSet,
  type Holding,
  type Pack,
  type Section,
  type Trade,
} from './db'
import { PRESET_PATCHES, PRESET_SET_IDS, PRESETS, type PresetPatch, type PresetSet, type PresetSource } from './presets'
import { BACKUP_APP_ID, BACKUP_VERSION, type BackupData, type BackupFile } from './backup'
import { normalizeNumber } from '../lib/cardNumber'
import { formatOdds, classifyPack, countIds, tradeDelta, type PackEntryKind } from '../lib/collection'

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
  /** Sets préchargés déjà insérés une fois : jamais réinsérés, même archivés ou supprimés. */
  | 'seededPresetSetIds'
  /** Dernière version de corrections des sets préchargés appliquée (voir PRESET_PATCHES). */
  | 'presetPatchVersion'
  /** Jalons déjà fêtés (identifiants). Absent = premier lancement : tout marquer comme vu, sans fête. */
  | 'seenMilestones'
  /** Collections : saisons dépliées dans « Autres saisons » (repliées par défaut). */
  | 'openSeasons'
  /** « Doubles et manquantes » : set choisi et blocs repliés, pour chaque onglet (voir ListsView). */
  | 'listsView'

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
  /** Épingle (ou non) un set avec la saison en cours dans Collections. */
  setSetPinned(id: string, pinned: boolean): Promise<void>
  /** Refuse (SetInUseError) si des paquets ou des échanges utilisent ce set. */
  deleteSet(id: string): Promise<void>

  /**
   * Insère chaque set préchargé jamais inséré (un set = une transaction), puis le note
   * dans `seededPresetSetIds`. Renvoie les identifiants ajoutés.
   */
  seedPresetSets(presets?: readonly PresetSource[]): Promise<string[]>
  /**
   * Si `presetPatchVersion` est plus vieux que `version`, recopie joueur, équipe, détails,
   * orthographes et cotes des presets sur les cartes et sections déjà en base (par identifiant).
   * Ne touche jamais aux quantités. Renvoie le nombre de cartes et sections modifiées.
   */
  applyPresetPatches(presets?: readonly PresetSource[], patches?: readonly PresetPatch[]): Promise<number>

  // Possession
  setQuantity(cardId: string, quantity: number): Promise<void>
  /**
   * « Ajouter mes cartes » : +1 sur une carte déjà en main (transaction), sans paquet.
   * Ces cartes ne comptent donc pas dans les statistiques de paquets. Renvoie la nouvelle quantité.
   */
  quickAdd(cardId: string): Promise<number>
  /** Annule un ajout rapide : −1 (jamais sous 0). Renvoie la nouvelle quantité. */
  undoQuickAdd(cardId: string): Promise<number>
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
  /**
   * Remplace TOUTES les données par le contenu de la sauvegarde. Les sets préchargés présents
   * dans la sauvegarde sont notés comme insérés; les autres le seront au prochain lancement.
   */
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
        // L'épingle n'est pas modifiée par l'éditeur de set : on garde celle de la base.
        if (existing?.pinned) set.pinned = true
        else delete set.pinned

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
          const section: Section = { ...rest, id, setId: set.id, order: i }
          if (section.odds) section.odds = formatOdds(section.odds)
          return section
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

  async setSetPinned(id: string, pinned: boolean) {
    const { db } = this
    await db.transaction('rw', db.sets, async () => {
      const set = await db.sets.get(id)
      if (!set) return
      const next: CardSet = { ...set }
      if (pinned) next.pinned = true
      else delete next.pinned
      await db.sets.put(next)
    })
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

  /* Sets préchargés */
  async seedPresetSets(presets: readonly PresetSource[] = PRESETS) {
    const { db } = this
    const added: string[] = []
    const known = new Set(((await db.meta.get('seededPresetSetIds'))?.value as string[] | undefined) ?? [])
    // Seuls les sets jamais insérés sont chargés. Hors transaction : IndexedDB la fermerait pendant l'attente.
    const loaded = await Promise.all(
      presets.filter((p) => !known.has(p.id)).map((p) =>
        p.load().catch((e: unknown) => {
          // Fichier inaccessible (réseau) : on réessaiera au prochain lancement, sans bloquer les autres sets.
          console.error(`Set préchargé non chargé : ${p.id}`, e)
          return undefined
        }),
      ),
    )
    for (const preset of loaded) {
      if (!preset) continue
      // Une transaction par set : IndexedDB met en file deux appels simultanés (StrictMode, deux onglets),
      // le second voit l'identifiant déjà noté et ne fait rien.
      const inserted = await db.transaction('rw', [db.sets, db.sections, db.cards, db.holdings, db.meta], async () => {
        const seeded = ((await db.meta.get('seededPresetSetIds'))?.value as string[] | undefined) ?? []
        if (seeded.includes(preset.set.id)) return false
        let didInsert = false
        if (!(await db.sets.get(preset.set.id))) {
          const now = nowIso()
          await db.sets.add({ ...preset.set, createdAt: now })
          await db.sections.bulkPut(preset.sections)
          await db.cards.bulkPut(preset.cards)
          const existing = new Set((await db.holdings.bulkGet(preset.cards.map((c) => c.id))).map((h) => h?.cardId))
          await db.holdings.bulkPut(
            preset.cards.filter((c) => !existing.has(c.id)).map((c) => ({ cardId: c.id, quantity: 0, updatedAt: now })),
          )
          didInsert = true
        }
        await db.meta.put({ key: 'seededPresetSetIds', value: [...seeded, preset.set.id] })
        return didInsert
      })
      if (inserted) added.push(preset.set.id)
    }
    if (added.length) this.emit()
    return added
  }

  async applyPresetPatches(
    presets: readonly PresetSource[] = PRESETS,
    patches: readonly PresetPatch[] = PRESET_PATCHES,
  ): Promise<number> {
    const { db } = this
    const version = Math.max(0, ...patches.map((p) => p.version))
    const readVersion = async () => ((await db.meta.get('presetPatchVersion'))?.value as number | undefined) ?? 0
    const before = await readVersion()
    if (before >= version) return 0
    // Seuls les sets touchés par les correctifs manquants, et présents dans la base, sont chargés (hors transaction).
    const touched = new Set(patches.filter((p) => p.version > before).flatMap((p) => p.sets))
    const targets: PresetSet[] = []
    for (const p of presets) if (touched.has(p.id) && (await db.sets.get(p.id))) targets.push(await p.load())
    // Pas de table holdings dans la transaction : les quantités ne peuvent pas être touchées.
    const changed = await db.transaction('rw', [db.sections, db.cards, db.meta], async () => {
      const current = await readVersion()
      if (current >= version) return 0
      // Une sauvegarde a été importée pendant le chargement : la liste des sets à corriger a changé.
      if (current !== before) return undefined
      let n = 0
      for (const preset of targets) {
        const oldCards = new Map(
          (await db.cards.bulkGet(preset.cards.map((c) => c.id))).filter((c): c is Card => !!c).map((c) => [c.id, c]),
        )
        const cards: Card[] = []
        for (const def of preset.cards) {
          const old = oldCards.get(def.id)
          if (!old || old.setId !== def.setId) continue
          const next: Card = { ...old, player: def.player }
          for (const k of ['team', 'details', 'aliases'] as const) {
            if (def[k] === undefined) delete next[k]
            else (next as unknown as Record<string, unknown>)[k] = def[k]
          }
          if (JSON.stringify(next) !== JSON.stringify(old)) cards.push(next)
        }
        const sections: Section[] = []
        for (const def of preset.sections) {
          const old = await db.sections.get(def.id)
          if (!old || old.setId !== def.setId || (old.odds === def.odds && old.note === def.note)) continue
          const next = { ...old }
          if (def.odds === undefined) delete next.odds
          else next.odds = def.odds
          if (def.note === undefined) delete next.note
          else next.note = def.note
          sections.push(next)
        }
        await db.cards.bulkPut(cards)
        await db.sections.bulkPut(sections)
        n += cards.length + sections.length
      }
      await db.meta.put({ key: 'presetPatchVersion', value: version })
      return n
    })
    if (changed === undefined) return this.applyPresetPatches(presets, patches)
    if (changed) this.emit()
    return changed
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

  async quickAdd(cardId: string) {
    const { db } = this
    const q = await db.transaction('rw', [db.cards, db.holdings], async () => {
      if (!(await db.cards.get(cardId))) throw new Error('UNKNOWN_CARD')
      return (await this.patchHolding(cardId, (h) => ({ ...h, quantity: h.quantity + 1 }))).quantity
    })
    this.emit()
    return q
  }

  undoQuickAdd(cardId: string) {
    return this.adjustQuantity(cardId, -1)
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
      const pack: Pack = { ...input, kinds, id: newId(), createdAt: nowIso() }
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
    await db.transaction('rw', [...tables, db.meta], async () => {
      await Promise.all(tables.map((t) => t.clear()))
      // Les sets préchargés de la sauvegarde comptent comme insérés; les absents seront ajoutés au prochain lancement.
      const present = new Set(data.sets.map((s) => s.id))
      await db.meta.put({ key: 'seededPresetSetIds', value: PRESET_SET_IDS.filter((id) => present.has(id)) })
      // Une vieille sauvegarde peut contenir des noms d'avant les corrections : on les réapplique.
      await db.meta.put({ key: 'presetPatchVersion', value: 0 })
      await db.sets.bulkPut(data.sets)
      await db.sections.bulkPut(data.sections)
      await db.cards.bulkPut(data.cards)
      await db.holdings.bulkPut(data.holdings)
      await db.packs.bulkPut(data.packs)
      await db.trades.bulkPut(data.trades)
    })
    await this.applyPresetPatches()
    this.emit()
  }
}

/** Instance utilisée par l'application. */
export const repo: Repository = new DexieRepository()
