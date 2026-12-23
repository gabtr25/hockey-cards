import type { Card, CardSet, Section, SectionKind } from '../db'

/** Set fourni avec l'application, prêt à insérer. */
export interface PresetSet {
  /** Set proposé par défaut au premier lancement (carte de bienvenue). Un seul preset l'a. */
  featured?: boolean
  set: CardSet
  sections: Section[]
  cards: Card[]
}

/** [numéro tel qu'imprimé, joueur, équipe?, détails?, autres orthographes?] */
export type CardRow = [number: string, player: string, team?: string, details?: string, aliases?: string[]]

export interface SectionDef {
  /** Morceau d'identifiant stable : « base », « ai »… */
  slug: string
  name: string
  kind: SectionKind
  odds?: string
  /** Remarque affichée dans l'en-tête de la section. */
  note?: string
  cards: CardRow[]
}

export interface PresetDef {
  id: string
  name: string
  year: string
  brand: string
  notes?: string
  /** Set proposé par défaut au premier lancement (carte de bienvenue). Un seul preset l'a. */
  featured?: boolean
  sections: SectionDef[]
}

/** Date fixe : remplacée par la date d'insertion au moment de l'ajout dans la base. */
const PRESET_CREATED_AT = '2025-10-06T00:00:00.000Z'

/**
 * Construit un set préchargé avec des identifiants fixes :
 * set « th-2025-26 », section « th-2025-26:ai », carte « th-2025-26:AI-5 ».
 */
export function buildPreset(def: PresetDef): PresetSet {
  const set: CardSet = {
    id: def.id,
    name: def.name,
    year: def.year,
    brand: def.brand,
    isPreset: true,
    createdAt: PRESET_CREATED_AT,
    archived: false,
  }
  if (def.notes) set.notes = def.notes
  const sections: Section[] = []
  const cards: Card[] = []
  def.sections.forEach((s, i) => {
    const sectionId = `${def.id}:${s.slug}`
    const section: Section = { id: sectionId, setId: def.id, name: s.name, kind: s.kind, order: i }
    if (s.odds) section.odds = s.odds
    if (s.note) section.note = s.note
    sections.push(section)
    s.cards.forEach(([number, player, team, details, aliases], j) => {
      const card: Card = { id: `${def.id}:${number}`, setId: def.id, sectionId, number, player, order: j }
      if (team) card.team = team
      if (details) card.details = details
      if (aliases?.length) card.aliases = aliases
      cards.push(card)
    })
  })
  return def.featured ? { featured: true, set, sections, cards } : { set, sections, cards }
}

/** Ajoute la même équipe à une liste [numéro, joueur, détails?, autres orthographes?]. */
export const withTeam = (team: string, rows: [string, string, string?, string[]?][]): CardRow[] =>
  rows.map(([n, p, d, a]) => [n, p, team, d, a])
