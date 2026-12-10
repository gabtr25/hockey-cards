import { describe, expect, it } from 'vitest'
import { PRESET_SETS } from '.'
import { TIM_HORTONS_2025_26 } from './2025-26-tim-hortons'
import { TIM_HORTONS_2025_26_OLYMPIQUE } from './2025-26-tim-hortons-olympique'
import { TIM_HORTONS_2024_25 } from './2024-25-tim-hortons'
import { TIM_HORTONS_2024_25_RR } from './2024-25-tim-hortons-retrospective'
import type { PresetSet } from './build'
import { normalizeNumber } from '../../lib/cardNumber'
import { sortCards } from '../../lib/collection'

const counts = (p: PresetSet) =>
  Object.fromEntries(p.sections.map((s) => [s.name, p.cards.filter((c) => c.sectionId === s.id).length]))

describe('Tim Hortons 2025-26 : nombre de cartes par section (sources)', () => {
  it('base 120 + insertions + autographes + chandails', () => {
    expect(counts(TIM_HORTONS_2025_26)).toEqual({
      Base: 120,
      'Monumental Moments': 18,
      'True North Heroes': 18,
      'Goalie Etchings': 18,
      'Above the Ice': 18,
      'Attack Angle': 18,
      'Co-Stars': 9,
      'National Selections': 9,
      'Powerhouse Pillars': 6,
      'Hommage à Shea Weber': 1,
      'Premier choix au repêchage': 1,
      'NHL Jersey Relics': 18,
      'NHL Signatures': 15,
      'NHL Signature Jersey Relics': 6,
      'Superstars Signature': 2,
      'Timbits Autographs': 1,
    })
    expect(TIM_HORTONS_2025_26.cards).toHaveLength(278)
  })
  it('cotes imprimées', () => {
    const odds = Object.fromEntries(TIM_HORTONS_2025_26.sections.map((s) => [s.name, s.odds]))
    expect(odds['Above the Ice']).toBe('1:8')
    expect(odds['True North Heroes']).toBe('1:4')
    expect(odds['Co-Stars']).toBe('1:24')
  })
})

describe('Tim Hortons Équipe Canada olympique 2025-26 : nombre de cartes par section', () => {
  it('base 100 + 6 insertions + autographes', () => {
    expect(counts(TIM_HORTONS_2025_26_OLYMPIQUE)).toEqual({
      Base: 100,
      'Gold Medalists': 15,
      'Northern Stars': 15,
      'Celebrated Prodigies': 15,
      'Program of Excellence': 15,
      Duos: 15,
      'Maple Leaf Immortals': 5,
      'Team Canada Signatures': 30,
      'Sidney Crosby Team Canada Signatures': 1,
      'Nathan MacKinnon Team Canada Signatures': 1,
      'Golden Goal Autograph': 1,
    })
  })
})

describe('Tim Hortons 2024-25 : nombre de cartes par section (sources)', () => {
  it('base 120 (dont 20 SP) + insertions + chandails + autographes', () => {
    expect(counts(TIM_HORTONS_2024_25)).toEqual({
      Base: 120,
      'Frozen Hotshots': 18,
      'True North Future': 18,
      'Pure Gold': 18,
      'Above the Ice': 18,
      'InMotion Phenoms': 18,
      'Sidney Crosby Retrospective': 9,
      'Timbits to NHL': 9,
      'Franchise Trios': 6,
      'Hommage à Mario Lemieux': 1,
      'Premier choix au repêchage': 1,
      'NHL Jersey Relics': 18,
      'NHL Signatures': 15,
      'NHL Signatures Jersey Relics': 6,
      'Superstar Signatures': 2,
    })
    expect(TIM_HORTONS_2024_25.cards).toHaveLength(277)
    const sp = TIM_HORTONS_2024_25.cards.filter((c) => c.details?.includes('(SP)')).map((c) => Number(c.number))
    expect(sp).toEqual(Array.from({ length: 20 }, (_, i) => 101 + i))
  })
  it('cotes et cartes particulières', () => {
    const odds = Object.fromEntries(TIM_HORTONS_2024_25.sections.map((s) => [s.name, s.odds]))
    expect(odds).toMatchObject({ 'Pure Gold': '1:7', 'Above the Ice': '1:8', 'NHL Signatures Jersey Relics': '1:86,598' })
    const card = (n: string) => TIM_HORTONS_2024_25.cards.find((c) => c.number === n)!
    expect(card('DP-1')).toMatchObject({ player: 'Macklin Celebrini', team: 'San Jose Sharks' })
    expect(card('1993-A').player).toBe('Sidney Crosby')
    expect(card('1993-B').player).toBe('Brad Marchand')
    expect(card('2008').player).toBe('Dawson Mercer')
    expect(card('FT-3').player).toBe('William Nylander / Auston Matthews / Mitch Marner')
  })
})

describe('Tim Hortons Recrues rétrospectives 2024-25 : nombre de cartes par section', () => {
  it('base 100 + 6 insertions + autographes', () => {
    expect(counts(TIM_HORTONS_2024_25_RR)).toEqual({
      Base: 100,
      'Initial Strides': 15,
      'In the Books': 15,
      'Celebrated Prodigies': 15,
      'Take a Bow': 15,
      'Starting Success': 15,
      'Dynamic Debuts': 5,
      'Debut Autographs': 16,
      'Debut Season Autographs': 2,
    })
    expect(TIM_HORTONS_2024_25_RR.cards).toHaveLength(198)
  })
  it('coquilles corrigées, orthographe publiée gardée pour la recherche', () => {
    const card = (n: string) => TIM_HORTONS_2024_25_RR.cards.find((c) => c.number === n)!
    expect(card('DA-RB')).toMatchObject({ player: "Rod Brind'Amour", aliases: ['Rod Brind`Amour'] })
    expect(card('DA-TH').team).toBe('Minnesota Frost')
    expect(card('84')).toMatchObject({ player: 'Ann-Renée Desbiens', aliases: ['Ann-Renee Desbiens'] })
    expect(card('1').team).toBe('Toronto Maple Leafs / Buffalo Sabres')
  })
})

it('équipes : aucune coquille connue, « / » toujours entouré d’espaces', () => {
  for (const p of PRESET_SETS) for (const c of p.cards) expect(c.team ?? '').not.toMatch(/Forst|\S\/|\/\S/)
})

it('un seul set vedette, toujours Tim Hortons 2025-26', () => {
  expect(PRESET_SETS.filter((p) => p.featured).map((p) => p.set.id)).toEqual(['th-2025-26'])
})

describe.each(PRESET_SETS.map((p) => [p.set.name, p] as const))('%s', (_name, p) => {
  it('set préchargé, identifiants fixes', () => {
    expect(p.set.isPreset).toBe(true)
    expect(p.set.brand).toBe('Tim Hortons / Upper Deck')
    for (const c of p.cards) {
      expect(c.id).toBe(`${p.set.id}:${c.number}`)
      expect(c.setId).toBe(p.set.id)
    }
    expect(new Set(p.sections.map((s) => s.id)).size).toBe(p.sections.length)
  })

  it('numéros uniques dans le set (normalisés)', () => {
    const keys = p.cards.map((c) => normalizeNumber(c.number))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('le tri naturel redonne l’ordre imprimé dans chaque section', () => {
    for (const s of p.sections) {
      const printed = p.cards.filter((c) => c.sectionId === s.id)
      expect(sortCards(printed).map((c) => c.number)).toEqual(printed.map((c) => c.number))
    }
  })

  it('chaque carte a un joueur', () => {
    for (const c of p.cards) expect(c.player.trim()).not.toBe('')
  })
})

it('identifiants de sets uniques', () => {
  const ids = PRESET_SETS.map((p) => p.set.id)
  expect(ids).toEqual(['th-2025-26', 'th-2025-26-oly', 'th-2024-25', 'th-2024-25-rr'])
})
