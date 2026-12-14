/**
 * Calculs sur la collection (fonctions pures, sans base de données) :
 * progression, doubles, valeur, rareté des sections, classement d'un paquet.
 */
import type { Card, CardSet, Holding, Section } from '../data/db'
import { compareCardNumbers } from './cardNumber'

export type HoldingMap = Map<string, Holding>

export const toHoldingMap = (holdings: Holding[]): HoldingMap => new Map(holdings.map((h) => [h.cardId, h]))

export const qtyOf = (map: HoldingMap, cardId: string) => map.get(cardId)?.quantity ?? 0

export type CardStatus = 'missing' | 'owned' | 'double'

export function statusOf(quantity: number): CardStatus {
  return quantity <= 0 ? 'missing' : quantity === 1 ? 'owned' : 'double'
}

/** Nombre d'exemplaires en trop (doubles) pour une quantité. */
export const extrasOf = (quantity: number) => Math.max(0, quantity - 1)

export interface Progress {
  owned: number
  total: number
  /** Nombre total d'exemplaires en trop. */
  doubles: number
  /** Nombre de cartes différentes en double. */
  doubleCards: number
  /** Somme valeur × quantité des cartes ayant une valeur. */
  value: number
}

export function progressOf(cards: Card[], map: HoldingMap): Progress {
  const p: Progress = { owned: 0, total: cards.length, doubles: 0, doubleCards: 0, value: 0 }
  for (const c of cards) {
    const h = map.get(c.id)
    const q = h?.quantity ?? 0
    if (q >= 1) p.owned++
    if (q >= 2) {
      p.doubles += q - 1
      p.doubleCards++
    }
    if (h?.value !== undefined && q > 0) p.value += h.value * q
  }
  return p
}

export const pctOf = (p: { owned: number; total: number }) => (p.total ? (p.owned / p.total) * 100 : 0)

export interface SectionProgress extends Progress {
  section: Section
}

export interface SetSummary {
  set: CardSet
  overall: Progress
  sections: SectionProgress[]
  /** Section de base (la première de type « base »), pour « Base 87 / 120 ». */
  base?: SectionProgress
}

export function summarizeSet(set: CardSet, sections: Section[], cards: Card[], map: HoldingMap): SetSummary {
  const own = sections.filter((s) => s.setId === set.id).sort((a, b) => a.order - b.order)
  const setCards = cards.filter((c) => c.setId === set.id)
  const bySection = groupBy(setCards, (c) => c.sectionId)
  const secs = own.map((section) => ({ section, ...progressOf(bySection.get(section.id) ?? [], map) }))
  return {
    set,
    overall: progressOf(setCards, map),
    sections: secs,
    base: secs.find((s) => s.section.kind === 'base'),
  }
}

/**
 * Rareté d'une section : le « 8 » de « 1:8 ». Base sans cote = 1.
 * Autographes et pièces de matériel sans cote sont considérés très rares.
 */
export function oddsRatio(section: Pick<Section, 'odds' | 'kind'>): number {
  const x = parseOdds(section.odds)
  if (x !== undefined) return x
  if (section.kind === 'autograph' || section.kind === 'memorabilia') return 1000
  if (section.kind === 'base') return 1
  return 2
}

/**
 * Le « x » d'une cote imprimée « 1:x », ou undefined si la cote est absente ou illisible.
 * « 1:8 », « 1 : 24 », « 1:12,000 » (virgule = milliers), « 1:8 (À vérifier) »,
 * « 1:134,280 / 1:154,345 » (on garde la première).
 */
export function parseOdds(odds: string | undefined): number | undefined {
  const m = odds?.replace(/\s/g, '').match(/^1[:/](\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)/)
  if (!m) return undefined
  const x = Number(m[1].replace(/,/g, ''))
  return x > 0 ? x : undefined
}

/**
 * Cote sans séparateur de milliers : « 1:12,000 », « 1:12 000 » et « 1 : 12000 » → « 1:12000 ».
 * Sert à l'affichage et à l'enregistrement; le reste du texte (« (À vérifier) ») est gardé.
 */
export function formatOdds(odds: string): string {
  return odds
    .trim()
    .replace(/\b1\s*([:/])\s*(?=\d)/g, '1$1')
    .replace(/\b(1[:/])(\d{1,3}(?:[,\s]\d{3})+)(?!\d)/g, (_, head: string, n: string) => head + n.replace(/\D/g, ''))
}

/** Section « rare » (badge doré) : 1:24 ou plus rare, ou autographes / matériel. */
export function isRareSection(section: Pick<Section, 'odds' | 'kind'>): boolean {
  return section.kind === 'autograph' || section.kind === 'memorabilia' || oddsRatio(section) >= 24
}

/** Cote de 1:100 ou plus rare. Une section sans cote n'en fait pas partie. */
export function hasRareOdds(section: Pick<Section, 'odds'>): boolean {
  return (parseOdds(section.odds) ?? 0) >= 100
}

/** « Rares et autographes » : cote de 1:100 ou plus rare, autographes et matériel. */
export function isScarceSection(section: Pick<Section, 'odds' | 'kind'>): boolean {
  return section.kind === 'autograph' || section.kind === 'memorabilia' || hasRareOdds(section)
}

/** Portée de la liste des manquantes : base seulement, base et insertions réalistes, ou tout. */
export const MISSING_SCOPES = ['base', 'realistes', 'tout'] as const
export type MissingScope = (typeof MISSING_SCOPES)[number]
export const DEFAULT_MISSING_SCOPE: MissingScope = 'realistes'

/** Lit « ?portee= »; absente ou inconnue : la portée par défaut. */
export function parseMissingScope(raw: string | null): MissingScope {
  return MISSING_SCOPES.find((s) => s === raw) ?? DEFAULT_MISSING_SCOPE
}

/** Section montrée dans cette portée. */
export function inMissingScope(section: Pick<Section, 'odds' | 'kind'>, scope: MissingScope): boolean {
  if (scope === 'tout' || section.kind === 'base') return true
  return scope === 'realistes' && !hasRareOdds(section)
}

/** Base d'abord, puis insertions et autres, puis autographes et matériel. */
const commonTier = (s: Pick<Section, 'kind'>) => (s.kind === 'base' ? 0 : s.kind === 'autograph' || s.kind === 'memorabilia' ? 2 : 1)

/**
 * Sections de la plus courante à la plus rare : la base, les insertions par cote croissante
 * (1:3, 1:4 … 1:12000), puis les autographes et le matériel, ceux sans cote en dernier.
 * À égalité : l'ordre du set. Les cartes d'une section restent dans l'ordre des numéros (sortCards).
 */
export function sortByCommonness<T extends Pick<Section, 'odds' | 'kind' | 'order'>>(sections: T[]): T[] {
  const odds = (s: T) => (commonTier(s) === 2 ? (parseOdds(s.odds) ?? Infinity) : oddsRatio(s))
  return [...sections].sort((a, b) => commonTier(a) - commonTier(b) || odds(a) - odds(b) || a.order - b.order)
}

export function sortCards<T extends Pick<Card, 'number' | 'order'>>(cards: T[]): T[] {
  return [...cards].sort((a, b) => compareCardNumbers(a.number, b.number) || a.order - b.order)
}

export type PackEntryKind = 'new' | 'double'

/**
 * Classe chaque carte d'un paquet, dans l'ordre : « nouvelle » si on n'en avait aucune
 * (y compris plus tôt dans le même paquet), sinon « double ».
 */
export function classifyPack(cardIds: string[], quantityOf: (cardId: string) => number): PackEntryKind[] {
  const seen = new Map<string, number>()
  return cardIds.map((id) => {
    const before = quantityOf(id) + (seen.get(id) ?? 0)
    seen.set(id, (seen.get(id) ?? 0) + 1)
    return before === 0 ? 'new' : 'double'
  })
}

/** Variation des quantités causée par un échange (donné −1, reçu +1). */
export function tradeDelta(trade: { gave: string[]; got: string[] }): Map<string, number> {
  const d = new Map<string, number>()
  for (const id of trade.gave) d.set(id, (d.get(id) ?? 0) - 1)
  for (const id of trade.got) d.set(id, (d.get(id) ?? 0) + 1)
  return d
}

/** Compte les occurrences : ['a','a','b'] → {a:2, b:1}. */
export function countIds(ids: string[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const id of ids) m.set(id, (m.get(id) ?? 0) + 1)
  return m
}

export function groupBy<T, K>(xs: T[], key: (x: T) => K): Map<K, T[]> {
  const m = new Map<K, T[]>()
  for (const x of xs) {
    const k = key(x)
    const arr = m.get(k)
    if (arr) arr.push(x)
    else m.set(k, [x])
  }
  return m
}

const PARTICLES = new Set(['de', 'du', 'des', 'van', 'von', 'der', 'den', 'da', 'di', 'la', 'le', 'st.', 'st'])
const SUFFIXES = new Set(['jr.', 'jr', 'sr.', 'sr', 'ii', 'iii', 'iv'])
const playerCollator = new Intl.Collator('fr', { sensitivity: 'base' })

/**
 * Clé de tri d'un nom de joueur : nom de famille (dernier mot, avec ses particules « van », « de », « St. »…,
 * sans « Jr. », « II »…), puis prénom. Carte à plusieurs joueurs (« A / B ») : le premier.
 */
export function playerSortKey(name: string): { last: string; first: string } {
  const words = (name.split('/')[0] ?? '').trim().split(/\s+/).filter(Boolean)
  while (words.length > 1 && SUFFIXES.has(words[words.length - 1].toLowerCase().replace(/,$/, ''))) words.pop()
  if (words.length > 0) words[words.length - 1] = words[words.length - 1].replace(/,$/, '')
  let i = words.length - 1
  while (i > 1 && PARTICLES.has(words[i - 1].toLowerCase())) i--
  return { last: words.slice(i).join(' '), first: words.slice(0, i).join(' ') }
}

/** Tri par joueur : nom de famille, prénom (sans accents ni casse), puis numéro (ordre naturel). */
export function comparePlayers<T extends Pick<Card, 'player' | 'number' | 'order'>>(a: T, b: T): number {
  const ka = playerSortKey(a.player)
  const kb = playerSortKey(b.player)
  return (
    playerCollator.compare(ka.last, kb.last) ||
    playerCollator.compare(ka.first, kb.first) ||
    compareCardNumbers(a.number, b.number) ||
    a.order - b.order
  )
}

export function sortByPlayer<T extends Pick<Card, 'player' | 'number' | 'order'>>(cards: T[]): T[] {
  return [...cards].sort(comparePlayers)
}
