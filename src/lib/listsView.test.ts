import { describe, expect, it } from 'vitest'
import type { CardSet } from '../data/db'
import { ALL_SETS, resolveListSet, toggleCollapsed } from './listsView'

const set = (id: string, year: string, extra: Partial<CardSet> = {}): CardSet => ({
  id,
  name: id,
  year,
  brand: '',
  isPreset: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  archived: false,
  ...extra,
})

describe('Doubles et manquantes : set par défaut et mémorisé', () => {
  const sets = [set('th-2025-26', '2025-26'), set('th-2026-27', '2026-27'), set('mcdo', '2026-27', { name: 'McDonald’s' })]

  it('par défaut : le preset vedette s’il est actif', () => {
    expect(resolveListSet(sets, undefined, 'th-2026-27')).toBe('th-2026-27')
  })

  it('vedette archivé ou absent : un set de la saison la plus récente', () => {
    const archived = sets.map((s) => (s.id === 'th-2026-27' ? { ...s, archived: true } : s))
    expect(resolveListSet(archived, undefined, 'th-2026-27')).toBe('mcdo')
    expect(resolveListSet(sets.filter((s) => s.id === 'th-2025-26'), undefined, 'th-2026-27')).toBe('th-2025-26')
    expect(resolveListSet([], undefined, 'th-2026-27')).toBe('')
  })

  it('dernier choix gardé; « Tous les sets » aussi; set archivé ou supprimé : retour au défaut', () => {
    expect(resolveListSet(sets, 'th-2025-26', 'th-2026-27')).toBe('th-2025-26')
    expect(resolveListSet(sets, ALL_SETS, 'th-2026-27')).toBe('')
    expect(resolveListSet(sets, 'supprime', 'th-2026-27')).toBe('th-2026-27')
    const archived = sets.map((s) => (s.id === 'th-2025-26' ? { ...s, archived: true } : s))
    expect(resolveListSet(archived, 'th-2025-26', 'th-2026-27')).toBe('th-2026-27')
  })

  it('replier / déplier', () => {
    const v = toggleCollapsed({ set: 'x' }, 'a')
    expect(v).toEqual({ set: 'x', collapsed: ['a'] })
    expect(toggleCollapsed(v, 'a').collapsed).toEqual([])
  })
})
