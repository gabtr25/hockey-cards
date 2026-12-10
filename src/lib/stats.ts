/**
 * Statistiques d'un set (fonctions pures) : paquets, nouvelles / doubles, chance aux insertions,
 * estimation des paquets restants pour compléter la base.
 */
import type { Card, Pack, Section, Trade } from '../data/db'
import { parseOdds } from './collection'
import { replay } from './history'

export interface PackStats {
  packs: number
  cardsOpened: number
  newCards: number
  doubleCards: number
  /** 0..100; 0 sans paquet. */
  pctNew: number
  pctDouble: number
}

/**
 * Paquets d'un set (undefined = tous les sets). Nouvelle / double selon l'historique (paquets et échanges rejoués dans l'ordre),
 * jamais selon les quantités modifiées à la main.
 */
export function packStats(setId: string | undefined, packs: Pack[], trades: Trade[] = []): PackStats {
  const own = setId === undefined ? packs : packs.filter((p) => p.setId === setId)
  const ownIds = new Set(own.map((p) => p.id))
  const opened = replay(packs, trades).received.filter((r) => r.source === 'pack' && ownIds.has(r.eventId))
  const newCards = opened.filter((r) => r.isNew).length
  const n = opened.length
  return {
    packs: own.length,
    cardsOpened: n,
    newCards,
    doubleCards: n - newCards,
    pctNew: n ? (newCards / n) * 100 : 0,
    pctDouble: n ? ((n - newCards) / n) * 100 : 0,
  }
}

export type Luck = 'lucky' | 'average' | 'unlucky'

export interface SectionLuck {
  section: Section
  /** Le « x » de 1:x. */
  odds: number
  pulled: number
  /** Paquets / x. */
  expected: number
  /** pulled / expected. */
  ratio: number
  luck: Luck
}

export const LUCKY_RATIO = 1.25
export const UNLUCKY_RATIO = 0.75

export function luckLabel(ratio: number): Luck {
  if (ratio >= LUCKY_RATIO) return 'lucky'
  if (ratio <= UNLUCKY_RATIO) return 'unlucky'
  return 'average'
}

/**
 * « Ta chance » : pour chaque section d'insertion avec une cote 1:x, cartes tirées des paquets
 * comparées à paquets / x. Sections masquées quand on attendrait moins d'une carte.
 */
export function insertLuck(sections: Section[], cards: Card[], packs: Pack[]): SectionLuck[] {
  const sectionOf = new Map(cards.map((c) => [c.id, c.sectionId]))
  const out: SectionLuck[] = []
  for (const section of [...sections].sort((a, b) => a.order - b.order)) {
    if (section.kind !== 'insert') continue
    const odds = parseOdds(section.odds)
    if (odds === undefined) continue
    const own = packs.filter((p) => p.setId === section.setId)
    const expected = own.length / odds
    if (expected < 1) continue
    let pulled = 0
    for (const p of own) for (const id of p.cardIds) if (sectionOf.get(id) === section.id) pulled++
    const ratio = pulled / expected
    out.push({ section, odds, pulled, expected, ratio, luck: luckLabel(ratio) })
  }
  return out
}

/** Nombre harmonique 1 + 1/2 + … + 1/m. */
export function harmonic(m: number): number {
  let h = 0
  for (let k = 1; k <= m; k++) h += 1 / k
  return h
}

export const FALLBACK_BASE_PER_PACK = 3

export interface RemainingEstimate {
  missing: number
  /** Cartes de base à ouvrir, en moyenne : N × H(m). */
  expectedCards: number
  /** Moyenne de cartes de base par paquet observée (ou 3 sans historique). */
  basePerPack: number
  /** Estimation brute, en paquets. */
  packs: number
  /** Arrondi lisible (« environ 140 paquets »). */
  rounded: number
}

/** Arrondi « parlant » : à l'unité sous 20, à 5 près sous 100, à 10 près sous 1000, puis à 50 près. */
export function roundNicely(n: number): number {
  const step = n < 20 ? 1 : n < 100 ? 5 : n < 1000 ? 10 : 50
  return Math.max(1, Math.round(n / step) * step)
}

/**
 * Paquets restants pour compléter la base (collectionneur de coupons) :
 * N cartes de base, m manquantes ⇒ N × (1 + 1/2 + … + 1/m) cartes de base à ouvrir,
 * divisées par la moyenne de cartes de base par paquet observée. undefined si rien ne manque.
 */
export function remainingPacks(
  baseSection: Section,
  cards: Card[],
  ownedQty: (cardId: string) => number,
  packs: Pack[],
): RemainingEstimate | undefined {
  const base = cards.filter((c) => c.sectionId === baseSection.id)
  const N = base.length
  const missing = base.filter((c) => ownedQty(c.id) <= 0).length
  if (N === 0 || missing === 0) return undefined
  const baseIds = new Set(base.map((c) => c.id))
  const own = packs.filter((p) => p.setId === baseSection.setId)
  const baseOpened = own.reduce((n, p) => n + p.cardIds.filter((id) => baseIds.has(id)).length, 0)
  const basePerPack = own.length && baseOpened ? baseOpened / own.length : FALLBACK_BASE_PER_PACK
  const expectedCards = N * harmonic(missing)
  const est = expectedCards / basePerPack
  return { missing, expectedCards, basePerPack, packs: est, rounded: roundNicely(est) }
}
