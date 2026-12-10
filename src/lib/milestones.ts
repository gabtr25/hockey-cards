/**
 * Jalons calculés à partir de l'historique (jamais enregistrés comme vérité) :
 * première carte rare, base complétée (par set), 50 / 100 / 250 paquets, première carte reçue en échange.
 * Seule la liste des jalons déjà fêtés est enregistrée (méta « seenMilestones »).
 */
import type { Card, CardSet, Holding, Pack, Section, Trade } from '../data/db'
import { parseOdds } from './collection'
import { orderedEvents, replay } from './history'

export type Milestone =
  | { id: string; kind: 'firstRare'; date: string; card: Card }
  | { id: string; kind: 'baseComplete'; date?: string; set: CardSet; section: Section }
  | { id: string; kind: 'packs'; date: string; count: number }
  | { id: string; kind: 'firstTradeCard'; date: string; card: Card }

export const PACK_MILESTONES = [50, 100, 250] as const

/** Carte « rare » pour le jalon : cote 1:100 ou plus rare, ou autographe / matériel. */
export function isMilestoneRare(section: Pick<Section, 'kind' | 'odds'>): boolean {
  return section.kind === 'autograph' || section.kind === 'memorabilia' || (parseOdds(section.odds) ?? 0) >= 100
}

export interface MilestoneInput {
  sets: CardSet[]
  sections: Section[]
  cards: Card[]
  holdings: Holding[]
  packs: Pack[]
  trades: Trade[]
}

export function computeMilestones({ sets, sections, cards, holdings, packs, trades }: MilestoneInput): Milestone[] {
  const out: Milestone[] = []
  const cardById = new Map(cards.map((c) => [c.id, c]))
  const sectionById = new Map(sections.map((s) => [s.id, s]))

  // Base de chaque set : date à laquelle l'historique l'a complétée.
  const bases = sets
    .map((set) => {
      const section = sections.filter((s) => s.setId === set.id && s.kind === 'base').sort((a, b) => a.order - b.order)[0]
      const ids = section ? cards.filter((c) => c.sectionId === section.id).map((c) => c.id) : []
      return { set, section, ids, date: undefined as string | undefined }
    })
    .filter((b): b is typeof b & { section: Section } => !!b.section && b.ids.length > 0)

  const { received } = replay(packs, trades, (ev, qty) => {
    for (const b of bases) {
      if (!b.date && b.ids.every((id) => (qty.get(id) ?? 0) > 0)) b.date = ev.date
    }
  })

  const firstRare = received.find((r) => {
    const s = sectionById.get(cardById.get(r.cardId)?.sectionId ?? '')
    return s && isMilestoneRare(s)
  })
  if (firstRare) out.push({ id: 'first-rare', kind: 'firstRare', date: firstRare.date, card: cardById.get(firstRare.cardId)! })

  // Base complétée : selon l'historique, ou selon les quantités actuelles (entrées à la main, sans date).
  const qtyNow = new Map(holdings.map((h) => [h.cardId, h.quantity]))
  for (const b of bases) {
    const completeNow = b.ids.every((id) => (qtyNow.get(id) ?? 0) > 0)
    if (b.date || completeNow) {
      out.push({ id: `base-complete:${b.set.id}`, kind: 'baseComplete', date: b.date, set: b.set, section: b.section })
    }
  }

  const packEvents = orderedEvents(packs, []).filter((e) => e.type === 'pack')
  for (const count of PACK_MILESTONES) {
    const ev = packEvents[count - 1]
    if (ev) out.push({ id: `packs-${count}`, kind: 'packs', date: ev.date, count })
  }

  const firstTrade = received.find((r) => r.source === 'trade' && cardById.has(r.cardId))
  if (firstTrade) {
    out.push({ id: 'first-trade-card', kind: 'firstTradeCard', date: firstTrade.date, card: cardById.get(firstTrade.cardId)! })
  }

  return out.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
}

/** Jalons atteints mais pas encore fêtés. */
export function newMilestones(all: Milestone[], seen: readonly string[]): Milestone[] {
  const s = new Set(seen)
  return all.filter((m) => !s.has(m.id))
}

/** Sections que l'ajout de ces cartes complète (incomplètes avant, complètes après). */
export function sectionsCompletedBy(
  sections: Section[],
  cards: Card[],
  qtyBefore: (cardId: string) => number,
  addedCardIds: string[],
): Section[] {
  const added = new Set(addedCardIds)
  return [...sections]
    .sort((a, b) => a.order - b.order)
    .filter((s) => {
      const ids = cards.filter((c) => c.sectionId === s.id).map((c) => c.id)
      if (!ids.length || !ids.some((id) => added.has(id))) return false
      const before = ids.every((id) => qtyBefore(id) > 0)
      const after = ids.every((id) => qtyBefore(id) > 0 || added.has(id))
      return !before && after
    })
}
