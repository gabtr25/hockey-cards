import { describe, expect, it } from 'vitest'
import type { CardSet } from '../data/db'
import { collectionsLayout, compareSeasons, currentSeason, groupBySeason } from './seasons'

const set = (id: string, year: string, extra: Partial<CardSet> = {}): CardSet => ({
  id,
  name: extra.name ?? id,
  year,
  brand: 'Tim Hortons / Upper Deck',
  isPreset: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  archived: false,
  ...extra,
})

const sets = [
  set('th-2024-25-rr', '2024-25', { name: 'Tim Hortons Recrues rétrospectives 2024-25' }),
  set('th-2025-26-oly', '2025-26', { name: 'Tim Hortons Équipe Canada olympique 2025-26' }),
  set('mcdo', '2003-04', { name: 'McDonald’s 2003-04' }),
  set('th-2024-25', '2024-25', { name: 'Tim Hortons 2024-25' }),
  set('th-2025-26', '2025-26', { name: 'Tim Hortons 2025-26' }),
  set('demo', '2025-26', { name: 'Démo 2025-26' }),
  set('vieux', '2019-20', { name: 'Vieux set', archived: true }),
  set('maison', '', { name: 'Mon set maison' }),
]

describe('saisons', () => {
  it('ordre : la plus récente d’abord, sans saison à la fin', () => {
    expect(['2003-04', '', '2025-26', '2024-25', '2009-10'].sort(compareSeasons)).toEqual([
      '2025-26',
      '2024-25',
      '2009-10',
      '2003-04',
      '',
    ])
  })

  it('saison en cours : la plus récente parmi les sets actifs', () => {
    expect(currentSeason(sets)).toBe('2025-26')
    expect(currentSeason([set('a', '2030-31', { archived: true }), set('b', '2024-25')])).toBe('2024-25')
    expect(currentSeason([])).toBeUndefined()
  })

  it('groupes par saison, sets triés par nom, archivés exclus', () => {
    expect(groupBySeason(sets).map((g) => [g.season, g.sets.map((s) => s.id)])).toEqual([
      ['2025-26', ['demo', 'th-2025-26', 'th-2025-26-oly']],
      ['2024-25', ['th-2024-25', 'th-2024-25-rr']],
      ['2003-04', ['mcdo']],
      ['', ['maison']],
    ])
  })

  it('Collections : saison en cours, puis épinglés; autres saisons sans les épinglés; archivés à part', () => {
    const withPin = sets.map((s) => (s.id === 'th-2024-25' || s.id === 'mcdo' ? { ...s, pinned: true } : s))
    const l = collectionsLayout(withPin)
    expect(l.season).toBe('2025-26')
    expect(l.current.map((s) => s.id)).toEqual(['demo', 'th-2025-26', 'th-2025-26-oly', 'th-2024-25', 'mcdo'])
    expect([...l.pinnedIds].sort()).toEqual(['mcdo', 'th-2024-25'])
    expect(l.others.map((g) => [g.season, g.sets.map((s) => s.id)])).toEqual([
      ['2024-25', ['th-2024-25-rr']],
      ['', ['maison']],
    ])
    expect(l.archived.map((s) => s.id)).toEqual(['vieux'])
  })

  it('un set de la saison en cours épinglé ne bouge pas et n’est pas marqué « venu d’ailleurs »', () => {
    const l = collectionsLayout(sets.map((s) => (s.id === 'th-2025-26' ? { ...s, pinned: true } : s)))
    expect(l.current.map((s) => s.id)).toEqual(['demo', 'th-2025-26', 'th-2025-26-oly'])
    expect(l.pinnedIds.size).toBe(0)
  })

  it('épinglé mais archivé : caché', () => {
    const l = collectionsLayout(sets.map((s) => (s.id === 'vieux' ? { ...s, pinned: true } : s)))
    expect(l.current.map((s) => s.id)).not.toContain('vieux')
    expect(l.archived.map((s) => s.id)).toEqual(['vieux'])
  })
})
