import { describe, expect, it } from 'vitest'
import { nbSeason } from './format'

describe('nbSeason', () => {
  it('met un trait d’union insécable dans les saisons', () => {
    expect(nbSeason('Tim Hortons 2025-26')).toBe('Tim Hortons 2025\u201126')
    expect(nbSeason('2025-2026 · 2024-25')).toBe('2025\u20112026 · 2024\u201125')
  })
  it('laisse le reste intact', () => {
    for (const s of ['AI-5', 'Upper Deck', '', '2026-12-10']) expect(nbSeason(s)).toBe(s)
  })
})
