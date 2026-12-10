/**
 * Session « Ajouter mes cartes » (fonctions pures) : liste continue des ajouts,
 * annulation, résumé de fin de session.
 */
import type { Card, CardSet, Section } from '../data/db'
import { sectionsCompletedBy } from './milestones'

export interface QuickEntry {
  /** Identifiant de la ligne (une carte peut être ajoutée plusieurs fois). */
  key: number
  cardId: string
  /** Quantité après l'ajout. */
  quantity: number
}

export interface QuickSession {
  entries: QuickEntry[]
  nextKey: number
}

export const emptySession = (): QuickSession => ({ entries: [], nextKey: 1 })

export function addEntry(s: QuickSession, cardId: string, quantity: number): QuickSession {
  return { entries: [...s.entries, { key: s.nextKey, cardId, quantity }], nextKey: s.nextKey + 1 }
}

/** Retire une ligne (la dernière si `key` est absent). */
export function removeEntry(s: QuickSession, key?: number): { session: QuickSession; removed?: QuickEntry } {
  const removed = key === undefined ? s.entries[s.entries.length - 1] : s.entries.find((e) => e.key === key)
  if (!removed) return { session: s }
  return { session: { ...s, entries: s.entries.filter((e) => e !== removed) }, removed }
}

/** « Ajoutée (1) » ou « Double (2) » selon la quantité après l'ajout. */
export const entryKind = (quantity: number): 'new' | 'double' => (quantity <= 1 ? 'new' : 'double')

export interface QuickSummary {
  added: number
  /** Sections complétées pendant la session (incomplètes au début, complètes à la fin). */
  completed: Section[]
}

/**
 * Résumé de session : nombre de cartes ajoutées (moins les annulations) et sections complétées,
 * en comparant les quantités du début de session à celles de la fin.
 */
export function summarizeSession(
  s: QuickSession,
  sections: Section[],
  cards: Card[],
  qtyAtStart: (cardId: string) => number,
): QuickSummary {
  return {
    added: s.entries.length,
    completed: sectionsCompletedBy(sections, cards, qtyAtStart, s.entries.map((e) => e.cardId)),
  }
}

/**
 * Set proposé par la carte de bienvenue : le preset vedette (`featured`) s'il est là et actif,
 * sinon le set actif le plus récent.
 */
export function welcomeSetFor(sets: CardSet[], featuredId: string | undefined): CardSet | undefined {
  const active = sets.filter((s) => !s.archived)
  return (
    active.find((s) => s.id === featuredId) ?? [...active].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  )
}
