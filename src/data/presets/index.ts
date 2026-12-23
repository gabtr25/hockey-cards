/**
 * Tous les sets fournis avec l'application. Ici : seulement une fiche légère par set; les cartes sont
 * dans un fichier à part, chargé à la demande (`load`) quand le set doit être inséré ou corrigé.
 * Le service worker garde tous ces fichiers en cache : ça marche aussi hors ligne.
 *
 * Pour ajouter un set (Série 2, années passées, McDonald's…) : créer son fichier ici et ajouter sa fiche
 * à PRESETS. Il sera inséré au prochain lancement, sans toucher aux données existantes
 * (voir Repository.seedPresetSets). Ne jamais changer l'identifiant d'un set déjà publié.
 * Les tests vérifient que chaque fiche correspond à son fichier (nom, saison, nombre de cartes).
 */
import type { PresetSet } from './build'

export type { PresetSet } from './build'

/** Le minimum pour insérer ou corriger un set. */
export interface PresetSource {
  id: string
  /** Charge les cartes (fichier séparé). */
  load: () => Promise<PresetSet>
}

export interface PresetMeta extends PresetSource {
  name: string
  /** Saison, « 2025-26 ». */
  year: string
  /** Set proposé par défaut au premier lancement (carte de bienvenue). Un seul preset l'a. */
  featured?: boolean
  cardCount: number
}

export const PRESETS: readonly PresetMeta[] = [
  {
    id: 'th-2026-27',
    name: 'Tim Hortons 2026-27',
    year: '2026-27',
    featured: true,
    cardCount: 278,
    load: async () => (await import('./2026-27-tim-hortons')).TIM_HORTONS_2026_27,
  },
  {
    id: 'th-2025-26',
    name: 'Tim Hortons 2025-26',
    year: '2025-26',
    cardCount: 278,
    load: async () => (await import('./2025-26-tim-hortons')).TIM_HORTONS_2025_26,
  },
  {
    id: 'th-2025-26-oly',
    name: 'Tim Hortons Équipe Canada olympique 2025-26',
    year: '2025-26',
    cardCount: 213,
    load: async () => (await import('./2025-26-tim-hortons-olympique')).TIM_HORTONS_2025_26_OLYMPIQUE,
  },
  {
    id: 'th-2024-25',
    name: 'Tim Hortons 2024-25',
    year: '2024-25',
    cardCount: 277,
    load: async () => (await import('./2024-25-tim-hortons')).TIM_HORTONS_2024_25,
  },
  {
    id: 'th-2024-25-rr',
    name: 'Tim Hortons Recrues rétrospectives 2024-25',
    year: '2024-25',
    cardCount: 198,
    load: async () => (await import('./2024-25-tim-hortons-retrospective')).TIM_HORTONS_2024_25_RR,
  },
  {
    id: 'th-2023-24',
    name: 'Tim Hortons 2023-24',
    year: '2023-24',
    cardCount: 278,
    load: async () => (await import('./2023-24-tim-hortons')).TIM_HORTONS_2023_24,
  },
  {
    id: 'th-2022-23',
    name: 'Tim Hortons 2022-23',
    year: '2022-23',
    cardCount: 314,
    load: async () => (await import('./2022-23-tim-hortons')).TIM_HORTONS_2022_23,
  },
  {
    // Sorti le 17 avril 2023 : saison 2022-23.
    id: 'th-2023-legendes',
    name: 'Tim Hortons Légendes 2023',
    year: '2022-23',
    cardCount: 237,
    load: async () => (await import('./2023-tim-hortons-legendes')).TIM_HORTONS_2023_LEGENDES,
  },
  {
    id: 'th-2021-22',
    name: 'Tim Hortons 2021-22',
    year: '2021-22',
    cardCount: 314,
    load: async () => (await import('./2021-22-tim-hortons')).TIM_HORTONS_2021_22,
  },
  {
    id: 'th-2021-22-canada',
    name: 'Tim Hortons Équipe Canada 2021-22',
    year: '2021-22',
    cardCount: 238,
    load: async () => (await import('./2021-22-tim-hortons-canada')).TIM_HORTONS_2021_22_CANADA,
  },
]

export const PRESET_SET_IDS: readonly string[] = PRESETS.map((p) => p.id)

/** Set proposé au premier lancement (preset marqué `featured`). */
export const FEATURED_PRESET_ID: string | undefined = PRESETS.find((p) => p.featured)?.id

export interface PresetPatch {
  version: number
  /** Sets dont le fichier a changé : seuls ceux-là sont chargés. */
  sets: readonly string[]
}

/**
 * Corrections de données des sets préchargés. AJOUTER une ligne (version + 1, sets touchés) chaque fois
 * qu'un nom, une équipe, des détails, des orthographes, une cote ou une note de section changent dans un preset déjà publié :
 * au prochain lancement, Repository.applyPresetPatches recopie ces champs sur les cartes et sections
 * déjà insérées (par identifiant fixe), sans jamais toucher aux quantités.
 */
export const PRESET_PATCHES: readonly PresetPatch[] = [
  // Phase 3 : coquilles corrigées (Rielly, Sanheim, Burns, Desbiens, Barzal, Duchene, Shanahan),
  // Kucherov AA-4 → Tampa Bay, Byfield #66 et Schaefer confirmés, « À vérifier » sur la cote Above the Ice.
  { version: 1, sets: ['th-2025-26', 'th-2025-26-oly'] },
  // Cote Above the Ice 1:8 confirmée; S-MK Matthew Knies (Toronto) et S-SK Spencer Knight (Chicago)
  // confirmés (« À vérifier » retiré).
  { version: 2, sets: ['th-2025-26'] },
  // Cotes sans séparateur de milliers (« 1:12000 »).
  { version: 3, sets: ['th-2025-26', 'th-2025-26-oly', 'th-2024-25', 'th-2024-25-rr'] },
  // 2026-27 : #13 Sam Reinhart et #75 Tom Wilson confirmés (« À vérifier » retiré); FL-12 et Timbits
  // « 2006 » Seth Jarvis à Carolina; numéro « 2006 » confirmé, détails « Photo d'enfance (Timbits) ».
  { version: 4, sets: ['th-2026-27'] },
  // Sets plus anciens : « Numéro à vérifier » retiré quand le code suit les initiales, note de section
  // « Numéros déduits des initiales » là où aucun code n'est confirmé, sources uniques signalées.
  { version: 5, sets: ['th-2023-24', 'th-2023-legendes', 'th-2022-23', 'th-2021-22'] },
]
