/**
 * Regroupement des sets par saison (fonctions pures) : Collections, sélecteurs de set.
 * La saison vient de CardSet.year (ex. « 2025-26 »). La « saison en cours » est la plus récente
 * parmi les sets actifs (non archivés).
 */
import type { CardSet } from '../data/db'

export interface SeasonGroup {
  /** « 2025-26 »; chaîne vide pour les sets sans saison. */
  season: string
  sets: CardSet[]
}

/** Ordre des saisons : la plus récente d'abord, les sets sans saison à la fin. */
export function compareSeasons(a: string, b: string): number {
  if (!a !== !b) return a ? -1 : 1
  return b.localeCompare(a, 'fr-CA', { numeric: true })
}

const byName = (a: CardSet, b: CardSet) => a.name.localeCompare(b.name, 'fr-CA')

/** Saison la plus récente parmi les sets actifs. */
export function currentSeason(sets: CardSet[]): string | undefined {
  const seasons = [...new Set(sets.filter((s) => !s.archived).map((s) => s.year))].sort(compareSeasons)
  return seasons[0]
}

/** Tous les sets actifs, groupés par saison (la plus récente d'abord), triés par nom dans chaque saison. */
export function groupBySeason(sets: CardSet[]): SeasonGroup[] {
  const map = new Map<string, CardSet[]>()
  for (const s of sets) {
    if (s.archived) continue
    const list = map.get(s.year) ?? []
    list.push(s)
    map.set(s.year, list)
  }
  return [...map.entries()]
    .sort(([a], [b]) => compareSeasons(a, b))
    .map(([season, list]) => ({ season, sets: list.sort(byName) }))
}

export interface CollectionsLayout {
  season?: string
  /** « Saison en cours » : les sets de la saison la plus récente, puis les sets épinglés des autres saisons. */
  current: CardSet[]
  /** Sets épinglés venus d'autres saisons (sous-ensemble de `current`). */
  pinnedIds: Set<string>
  /** « Autres saisons », sans les sets épinglés (ils sont déjà en haut). Les saisons vides disparaissent. */
  others: SeasonGroup[]
  archived: CardSet[]
}

export function collectionsLayout(sets: CardSet[]): CollectionsLayout {
  const groups = groupBySeason(sets)
  const season = groups[0]?.season
  const head = groups[0]?.sets ?? []
  const pinned = groups.slice(1).flatMap((g) => g.sets.filter((s) => s.pinned))
  return {
    season,
    current: [...head, ...pinned],
    pinnedIds: new Set(pinned.map((s) => s.id)),
    others: groups
      .slice(1)
      .map((g) => ({ season: g.season, sets: g.sets.filter((s) => !s.pinned) }))
      .filter((g) => g.sets.length > 0),
    archived: sets.filter((s) => s.archived).sort(byName),
  }
}

/**
 * Set proposé par défaut (« Doubles et manquantes ») : le preset vedette s'il est actif,
 * sinon le premier set (par nom) de la saison la plus récente.
 */
export function defaultSetFor(sets: CardSet[], featuredId: string | undefined): CardSet | undefined {
  const active = sets.filter((s) => !s.archived)
  return active.find((s) => s.id === featuredId) ?? groupBySeason(active)[0]?.sets[0]
}
