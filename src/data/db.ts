import Dexie, { type Table } from 'dexie'

/* ------------------------------------------------------------------ */
/* Modèle de données                                                   */
/* ------------------------------------------------------------------ */

export type SectionKind = 'base' | 'insert' | 'autograph' | 'memorabilia' | 'other'

export interface CardSet {
  id: string
  name: string
  /** Saison, ex. « 2025-26 ». */
  year: string
  brand: string
  notes?: string
  /** Set fourni avec l'application : ses cartes ne peuvent pas être supprimées. */
  isPreset: boolean
  createdAt: string
  archived: boolean
  /**
   * Épinglé par l'utilisateur : affiché avec la saison en cours dans Collections.
   * Donnée de l'utilisateur : jamais dans les presets, jamais touchée par les correctifs.
   */
  pinned?: boolean
}

export interface Section {
  id: string
  setId: string
  name: string
  kind: SectionKind
  /** Cote telle qu'imprimée, ex. « 1:8 ». */
  odds?: string
  /** Remarque sur toute la section, ex. « Numéros déduits des initiales ». */
  note?: string
  order: number
}

export interface Card {
  id: string
  setId: string
  sectionId: string
  /** Numéro tel qu'imprimé : « 45 », « AI-5 », « CS-3 ». */
  number: string
  player: string
  team?: string
  /** Ex. « Recrue ». */
  details?: string
  /** Autres orthographes (celle imprimée, si elle est fautive) : trouvées par la recherche. */
  aliases?: string[]
  order: number
}

export interface Holding {
  cardId: string
  /** 0..n. Possédée = 1 ou plus; doubles = quantité − 1. */
  quantity: number
  /** Valeur d'une carte, en dollars canadiens, entrée par l'utilisateur. */
  value?: number
  note?: string
  updatedAt: string
}

export interface Pack {
  id: string
  setId: string
  /** Date ISO (AAAA-MM-JJ). */
  date: string
  /** Cartes dans l'ordre d'ouverture (une carte peut apparaître deux fois). */
  cardIds: string[]
  /**
   * Nouvelle ou double, pour chaque carte, selon la collection au moment d'enregistrer
   * (cartes entrées à la main comprises). Absent dans les paquets d'avant la version 1.0.
   */
  kinds?: ('new' | 'double')[]
  notes?: string
  createdAt: string
}

export interface Trade {
  id: string
  /** Date ISO (AAAA-MM-JJ). */
  date: string
  partner?: string
  gave: string[]
  got: string[]
  notes?: string
  createdAt: string
}

export interface MetaRecord {
  key: string
  value: unknown
}

/* ------------------------------------------------------------------ */
/* Base Dexie — importée UNIQUEMENT par repository.ts                  */
/* ------------------------------------------------------------------ */

export class CardsDB extends Dexie {
  sets!: Table<CardSet, string>
  sections!: Table<Section, string>
  cards!: Table<Card, string>
  holdings!: Table<Holding, string>
  packs!: Table<Pack, string>
  trades!: Table<Trade, string>
  meta!: Table<MetaRecord, string>

  constructor(name = 'hockey-cards') {
    super(name)
    this.version(1).stores({
      sets: 'id, name, archived, createdAt',
      sections: 'id, setId, order',
      cards: 'id, setId, sectionId',
      holdings: 'cardId',
      packs: 'id, setId, date',
      trades: 'id, date',
      meta: 'key',
    })
  }
}
