/**
 * « Doubles et manquantes » : préférences mémorisées pour chaque onglet (réglage « listsView »).
 */
import type { CardSet } from '../data/db'
import { defaultSetFor } from './seasons'

export type ListsTab = 'doubles' | 'manquantes'

/** Valeur mémorisée pour « Tous les sets ». */
export const ALL_SETS = '*'

export interface ListsTabView {
  /** Set choisi (identifiant) ou ALL_SETS. Absent : set par défaut. */
  set?: string
  /** Sets et sections repliés (identifiants). */
  collapsed?: string[]
}

export type ListsView = Partial<Record<ListsTab, ListsTabView>>

/**
 * Set à montrer : le dernier choix s'il existe encore et n'est pas archivé, sinon le set par défaut
 * (preset vedette actif, sinon la saison la plus récente). Chaîne vide : tous les sets.
 */
export function resolveListSet(sets: CardSet[], stored: string | undefined, featuredId: string | undefined): string {
  if (stored === ALL_SETS) return ''
  if (stored && sets.some((s) => s.id === stored && !s.archived)) return stored
  return defaultSetFor(sets, featuredId)?.id ?? ''
}

/** Replie ou déplie un bloc. */
export function toggleCollapsed(view: ListsTabView, id: string): ListsTabView {
  const cur = view.collapsed ?? []
  return { ...view, collapsed: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] }
}
