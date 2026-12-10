/**
 * Tous les sets fournis avec l'application. Pour en ajouter un (Série 2, années passées, McDonald's…),
 * créer son fichier ici et l'ajouter à la liste : il sera inséré au prochain lancement,
 * sans toucher aux données existantes (voir Repository.seedPresetSets).
 * Ne jamais changer l'identifiant d'un set déjà publié.
 */
import { TIM_HORTONS_2025_26 } from './2025-26-tim-hortons'
import { TIM_HORTONS_2025_26_OLYMPIQUE } from './2025-26-tim-hortons-olympique'
import type { PresetSet } from './build'

export type { PresetSet } from './build'

export const PRESET_SETS: readonly PresetSet[] = [TIM_HORTONS_2025_26, TIM_HORTONS_2025_26_OLYMPIQUE]

export const PRESET_SET_IDS: readonly string[] = PRESET_SETS.map((p) => p.set.id)
