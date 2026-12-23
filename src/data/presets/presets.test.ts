import { describe, expect, it } from 'vitest'
import { FEATURED_PRESET_ID, PRESET_PATCHES, PRESET_SET_IDS, PRESETS } from '.'
import { loadAllPresets } from './testing'
import { TIM_HORTONS_2023_24 } from './2023-24-tim-hortons'
import { TIM_HORTONS_2022_23 } from './2022-23-tim-hortons'
import { TIM_HORTONS_2023_LEGENDES } from './2023-tim-hortons-legendes'
import { TIM_HORTONS_2021_22 } from './2021-22-tim-hortons'
import { TIM_HORTONS_2021_22_CANADA } from './2021-22-tim-hortons-canada'
import { TIM_HORTONS_2026_27 } from './2026-27-tim-hortons'
import { TIM_HORTONS_2025_26 } from './2025-26-tim-hortons'
import { TIM_HORTONS_2025_26_OLYMPIQUE } from './2025-26-tim-hortons-olympique'
import { TIM_HORTONS_2024_25 } from './2024-25-tim-hortons'
import { TIM_HORTONS_2024_25_RR } from './2024-25-tim-hortons-retrospective'
import type { PresetSet } from './build'
import { normalizeNumber } from '../../lib/cardNumber'
import { sortCards } from '../../lib/collection'

const PRESET_SETS = await loadAllPresets()

const counts = (p: PresetSet) =>
  Object.fromEntries(p.sections.map((s) => [s.name, p.cards.filter((c) => c.sectionId === s.id).length]))

describe('Tim Hortons 2026-27 : nombre de cartes par section (sources)', () => {
  it('base 120 + insertions + autographes + chandails', () => {
    expect(counts(TIM_HORTONS_2026_27)).toEqual({
      Base: 120,
      'Sensational Cellys': 18,
      'First Liners': 18,
      'Platinum Profiles': 18,
      'Above the Ice': 18,
      'Attack Angle': 18,
      Sidekicks: 9,
      'Next Gen Phenoms': 9,
      'Powerhouse Pillars': 6,
      'Sidney Crosby Major Milestones': 1,
      'Premier choix au repêchage': 1,
      'NHL Jersey Relics': 18,
      'NHL Signatures': 15,
      'NHL Signature Jersey Relics': 6,
      'Superstar Signatures': 2,
      'Timbits Autographs': 1,
    })
    expect(TIM_HORTONS_2026_27.cards).toHaveLength(278)
  })
  it('cotes imprimées, sans séparateur de milliers', () => {
    const odds = Object.fromEntries(TIM_HORTONS_2026_27.sections.map((s) => [s.name, s.odds]))
    expect(odds).toMatchObject({
      'Sensational Cellys': '1:3',
      'First Liners': '1:4',
      'Platinum Profiles': '1:7',
      'Above the Ice': '1:8',
      'Attack Angle': '1:12',
      Sidekicks: '1:24',
      'Next Gen Phenoms': '1:75',
      'Powerhouse Pillars': '1:100',
      'Sidney Crosby Major Milestones': '1:12000',
      'NHL Jersey Relics': '1:1800',
      'NHL Signatures': '1:7200',
      'NHL Signature Jersey Relics': '1:76470',
    })
    for (const s of TIM_HORTONS_2026_27.sections) expect(s.odds ?? '').not.toMatch(/[,\s]/)
  })
  it('divergences confirmées ou marquées « À vérifier », coquilles gardées pour la recherche', () => {
    const by = (n: string) => TIM_HORTONS_2026_27.cards.find((c) => c.number === n)!
    // Correctif 4 : seule J-AS reste à vérifier.
    expect(TIM_HORTONS_2026_27.cards.filter((c) => c.details?.includes('À vérifier')).map((c) => c.number)).toEqual(['J-AS'])
    expect(by('13')).toMatchObject({ player: 'Sam Reinhart', team: 'Florida Panthers' })
    expect(by('13')).not.toHaveProperty('details')
    expect(by('75')).toMatchObject({ player: 'Tom Wilson', team: 'Washington Capitals' })
    expect(by('75')).not.toHaveProperty('details')
    for (const n of ['24', 'FL-12', '2006']) expect(by(n)).toMatchObject({ player: 'Seth Jarvis', team: 'Carolina Hurricanes' })
    expect(by('2006').details).toBe("Autographe · Photo d'enfance (Timbits) · 100 exemplaires")
    expect(by('7').aliases).toEqual(['Brady Tkahcuk'])
    expect(by('NG-6').aliases).toEqual(['Beckett Senecke'])
    expect(by('SC-10').aliases).toEqual(['Gabe Villardi'])
  })
})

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
    expect(odds).toMatchObject({ 'Pure Gold': '1:7', 'Above the Ice': '1:8', 'NHL Signatures Jersey Relics': '1:86598' })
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

/** « Section → [nombre de cartes, cote] », dans l'ordre du fichier. */
const contents = (p: PresetSet) =>
  Object.fromEntries(p.sections.map((s) => [s.name, [p.cards.filter((c) => c.sectionId === s.id).length, s.odds]]))
const cardOf = (p: PresetSet, n: string) => p.cards.find((c) => c.number === n)!

describe('sets plus anciens : nombre de cartes et cotes par section (sources)', () => {
  it('Tim Hortons 2023-24', () => {
    expect(contents(TIM_HORTONS_2023_24)).toEqual({
      Base: [120, undefined],
      'Hockey Triumphs': [18, '1:3'],
      'Superstar Showcase': [18, '1:4'],
      'Net Keepers': [18, '1:7'],
      'Point Leaders': [18, '1:8'],
      'InMotion Phenoms': [18, '1:12'],
      'Symmetry Standouts': [18, '1:24'],
      'Ice Gems': [6, '1:80'],
      'Hommage à Wayne Gretzky': [1, '1:12000'],
      'Premier choix au repêchage': [1, '1:12000'],
      'NHL Jersey Relics': [18, '1:1800'],
      'NHL Signatures': [15, '1:7200'],
      'NHL Jersey Relics Autographs': [6, '1:106134'],
      'Superstars Signature': [2, '1:159200'],
      'Timbits Autographs': [1, '1:159200'],
    })
    expect(cardOf(TIM_HORTONS_2023_24, 'DP-1')).toMatchObject({ player: 'Connor Bedard', team: 'Chicago Blackhawks' })
    expect(cardOf(TIM_HORTONS_2023_24, 'MP-1').player).toBe('Cale Makar')
    expect(cardOf(TIM_HORTONS_2023_24, '78')).toMatchObject({ player: 'Morgan Rielly', aliases: ['Morgan Reilly'] })
  })
  it('Tim Hortons Légendes 2023 (saison 2022-23)', () => {
    expect(TIM_HORTONS_2023_LEGENDES.set.year).toBe('2022-23')
    expect(contents(TIM_HORTONS_2023_LEGENDES)).toEqual({
      Base: [100, undefined],
      'Record Books': [15, '1:3'],
      'Championship Resume': [15, '1:4'],
      'Canvas Legends': [15, '1:6'],
      Trendsetters: [15, '1:8'],
      'Legendary Celebrations': [15, '1:24'],
      "World's Best": [5, '1:100'],
      'Legends Jersey Relics': [18, '1:5000'],
      'Legends Autographs': [15, '1:7200'],
      'Legends Showcase Signatures': [15, '1:30196'],
      'Legends Autograph Jersey Relics': [6, '1:89151'],
      'Legends Signatures': [3, '1:94544'],
    })
    for (const n of ['18', '20', '53']) expect(cardOf(TIM_HORTONS_2023_LEGENDES, n).team).toBe('Los Angeles Kings')
    expect(cardOf(TIM_HORTONS_2023_LEGENDES, 'AJ-LM').details).toContain('à vérifier')
  })
  it('Tim Hortons 2022-23', () => {
    expect(contents(TIM_HORTONS_2022_23)).toEqual({
      Base: [120, undefined],
      'Red Die-Cuts': [42, '1:4'],
      'Hockey Triumphs': [18, '1:5'],
      'Superstar Showcase': [18, '1:6'],
      'Gold Etchings': [18, '1:8'],
      'Spectrum Standouts': [18, '1:9'],
      'InMotion Phenoms': [18, '1:12'],
      'Flow of Time': [18, '1:24'],
      'Hommage à Wayne Gretzky': [1, '1:12000'],
      'Premier choix au repêchage': [1, '1:12000'],
      'NHL Jersey Relics': [18, '1:1800'],
      'NHL Signatures': [15, '1:7200'],
      'NHL Jersey Relics Autographs': [6, '1:125867'],
      'Superstar Signatures': [2, '1:188800'],
      'Timbits Autographs': [1, '1:188800'],
    })
    expect(cardOf(TIM_HORTONS_2022_23, 'J-IB').player).toBe("Ryan O'Reilly")
  })
  it('Tim Hortons 2021-22 (base de 125 cartes)', () => {
    expect(contents(TIM_HORTONS_2021_22)).toEqual({
      Base: [125, undefined],
      'Red Die-Cuts': [50, '1:4'],
      'Photo Finish': [15, '1:5'],
      'Superstar Showcase': [15, '1:6'],
      'Gold Etchings': [15, '1:8'],
      'NHL Canvas': [15, '1:9'],
      ProMotion: [15, '1:12'],
      'Hockey Heroes': [20, '1:24'],
      'Hommage à Wayne Gretzky': [1, '1:12000'],
      'Premier choix au repêchage': [1, '1:12000'],
      'NHL Jersey Relics': [18, '1:1800'],
      'NHL Signatures': [15, '1:7200'],
      'NHL Jersey Relics Autographs': [6, '1:121365'],
      'Superstars Signature': [2, '1:182048'],
      'Timbits Autographs': [1, '1:182048'],
    })
    // Erreurs de Checklist Center corrigées avec les autres sources.
    expect(cardOf(TIM_HORTONS_2021_22, 'PP-10')).toMatchObject({ player: 'Andrei Svechnikov', team: 'Carolina Hurricanes' })
    expect(cardOf(TIM_HORTONS_2021_22, '42').team).toBe('Vegas Golden Knights')
    expect(cardOf(TIM_HORTONS_2021_22, 'H-14').team).toBe('New York Islanders')
    expect(cardOf(TIM_HORTONS_2021_22, 'DP-LR').player).toBe('Lucas Raymond')
  })
  it('Tim Hortons Équipe Canada 2021-22', () => {
    expect(contents(TIM_HORTONS_2021_22_CANADA)).toEqual({
      Base: [100, undefined],
      'Championship Medals': [15, '1:2.5'],
      "Canada's Captains": [15, '1:4'],
      'Canada Moments Canvas': [15, '1:6'],
      'Program of Excellence Heroes': [15, '1:8'],
      'Team Canada Trios': [15, '1:24'],
      'Timbits to Team Canada': [5, '1:100'],
      'Team Canada Jersey Relics': [18, '1:1800'],
      'Team Canada Signatures': [15, '1:7200'],
      'Maple Leaf Forever Autographs': [15, '1:38699'],
      'Team Canada Autograph Jersey Relics': [6, '1:38699'],
      'Team Canada Signatures Crosby / MacKinnon': [4, '1:66722'],
    })
    expect(TIM_HORTONS_2021_22_CANADA.cards.every((c) => c.team === 'Équipe Canada')).toBe(true)
    expect(cardOf(TIM_HORTONS_2021_22_CANADA, '1999').player).toBe('Brendan Gallagher')
  })
})

it('sets plus anciens : « à vérifier » seulement pour les vrais doutes', () => {
  const older = PRESET_SETS.filter((p) => p.set.year < '2024-25')
  const flagged = older.flatMap((p) => p.cards.filter((c) => /à vérifier/i.test(c.details ?? '')).map((c) => [c.id, c.details]))
  expect(Object.fromEntries(flagged)).toEqual({
    'th-2023-24:S-AN': 'Autographe · Équipe à vérifier',
    'th-2023-24:S-TO': 'Autographe · Numéro à vérifier',
    'th-2022-23:DP-1': 'Échange postal · 1 573 exemplaires · Joueur à vérifier',
    'th-2023-legendes:LSS-BU': 'Autographe · Numéro à vérifier',
    'th-2023-legendes:AJ-LM': 'Autographe · chandail · Joueur à vérifier',
    'th-2023-legendes:LS-ML': 'Autographe · 66 exemplaires · 1:141831 · Cote à vérifier',
    'th-2023-legendes:LS-PR': 'Autographe · 33 exemplaires · 1:283661 · Cote à vérifier',
    'th-2023-legendes:LS-WG': 'Autographe · 99 exemplaires · 1:94544 · Cote à vérifier',
    'th-2021-22:89': 'Équipe à vérifier',
    'th-2021-22:WGT-1': '1 500 exemplaires (à vérifier)',
  })
})

it('note de section : seulement là où aucun code n’est confirmé', () => {
  const noted = PRESET_SETS.flatMap((p) => p.sections.filter((s) => s.note).map((s) => [s.id, s.note]))
  expect(noted).toEqual(
    ['th-2023-24:sj', 'th-2023-24:sa', 'th-2023-legendes:aj', 'th-2023-legendes:ls', 'th-2021-22:sj', 'th-2021-22:sa'].map((id) => [
      id,
      'Numéros déduits des initiales',
    ]),
  )
})

it('fiches légères (index.ts) : identiques au contenu de chaque fichier', () => {
  expect(PRESETS.map((p) => ({ id: p.id, name: p.name, year: p.year, featured: p.featured, cardCount: p.cardCount }))).toEqual(
    PRESET_SETS.map((p) => ({ id: p.set.id, name: p.set.name, year: p.set.year, featured: p.featured, cardCount: p.cards.length })),
  )
  expect(FEATURED_PRESET_ID).toBe('th-2026-27')
})

it('correctifs : versions croissantes, sets existants', () => {
  expect(PRESET_PATCHES.map((p) => p.version)).toEqual(PRESET_PATCHES.map((_, i) => i + 1))
  for (const p of PRESET_PATCHES) for (const id of p.sets) expect(PRESET_SET_IDS).toContain(id)
})

it('équipes : aucune coquille connue, « / » toujours entouré d’espaces', () => {
  for (const p of PRESET_SETS) for (const c of p.cards) expect(c.team ?? '').not.toMatch(/Forst|Angels|Lightnings|Canadians|Nationals|Washington Ovechkin|\S\/|\/\S/)
})

it('un seul set vedette, toujours Tim Hortons 2026-27', () => {
  expect(PRESET_SETS.filter((p) => p.featured).map((p) => p.set.id)).toEqual(['th-2026-27'])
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
  expect(ids).toEqual([
    'th-2026-27',
    'th-2025-26',
    'th-2025-26-oly',
    'th-2024-25',
    'th-2024-25-rr',
    'th-2023-24',
    'th-2022-23',
    'th-2023-legendes',
    'th-2021-22',
    'th-2021-22-canada',
  ])
})
