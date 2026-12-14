/**
 * Tous les sets fournis avec l'application. Pour en ajouter un (Série 2, années passées, McDonald's…),
 * créer son fichier ici et l'ajouter à la liste : il sera inséré au prochain lancement,
 * sans toucher aux données existantes (voir Repository.seedPresetSets).
 * Ne jamais changer l'identifiant d'un set déjà publié.
 */
import { TIM_HORTONS_2026_27 } from './2026-27-tim-hortons'
import { TIM_HORTONS_2024_25 } from './2024-25-tim-hortons'
import { TIM_HORTONS_2024_25_RR } from './2024-25-tim-hortons-retrospective'
import { TIM_HORTONS_2025_26 } from './2025-26-tim-hortons'
import { TIM_HORTONS_2025_26_OLYMPIQUE } from './2025-26-tim-hortons-olympique'
import type { PresetSet } from './build'

export type { PresetSet } from './build'

export const PRESET_SETS: readonly PresetSet[] = [
  TIM_HORTONS_2026_27,
  TIM_HORTONS_2025_26,
  TIM_HORTONS_2025_26_OLYMPIQUE,
  TIM_HORTONS_2024_25,
  TIM_HORTONS_2024_25_RR,
]

export const PRESET_SET_IDS: readonly string[] = PRESET_SETS.map((p) => p.set.id)

/** Set proposé au premier lancement (preset marqué `featured`). */
export const FEATURED_PRESET_ID: string | undefined = PRESET_SETS.find((p) => p.featured)?.set.id

/**
 * Version des corrections de données des sets préchargés. À AUGMENTER de 1 chaque fois qu'un nom,
 * une équipe, des détails, des orthographes ou une cote changent dans un fichier de preset :
 * au prochain lancement, Repository.applyPresetPatches recopie ces champs sur les cartes et sections
 * déjà insérées (par identifiant fixe), sans jamais toucher aux quantités.
 * Historique :
 * 1 — Phase 3 : coquilles corrigées (Rielly, Sanheim, Burns, Desbiens, Barzal, Duchene, Shanahan),
 *     Kucherov AA-4 → Tampa Bay, Byfield #66 et Schaefer confirmés, « À vérifier » sur la cote Above the Ice.
 * 2 — Cote Above the Ice 1:8 confirmée; S-MK Matthew Knies (Toronto) et S-SK Spencer Knight (Chicago)
 *     confirmés (« À vérifier » retiré).
 * 3 — Cotes sans séparateur de milliers (« 1:12000 »).
 * 4 — 2026-27 : #13 Sam Reinhart et #75 Tom Wilson confirmés (« À vérifier » retiré); FL-12 et Timbits
 *     « 2006 » Seth Jarvis à Carolina; numéro « 2006 » confirmé, détails « Photo d'enfance (Timbits) ».
 */
export const PRESET_PATCH_VERSION = 4
