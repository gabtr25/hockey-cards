import { PRESETS, type PresetSet, type PresetSource } from '.'

/** Pour les tests : toutes les cartes de tous les sets préchargés. */
export const loadAllPresets = (): Promise<PresetSet[]> => Promise.all(PRESETS.map((p) => p.load()))

/** Pour les tests : présente des sets déjà en mémoire comme des sets à charger. */
export const asLoadable = (presets: readonly PresetSet[]): PresetSource[] =>
  presets.map((p) => ({ id: p.set.id, load: () => Promise.resolve(p) }))
