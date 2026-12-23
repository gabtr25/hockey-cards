import { describe, expect, it } from 'vitest'
import type { Card, CardSet, Holding, Section } from '../data/db'
import {
  classifyPack,
  formatOdds,
  hasRareOdds,
  inMissingScope,
  isRareSection,
  isScarceSection,
  MISSING_SCOPES,
  oddsRatio,
  parseMissingScope,
  parseOdds,
  playerSortKey,
  progressOf,
  sortByCommonness,
  sortByPlayer,
  summarizeSet,
  toHoldingMap,
  tradeDelta,
} from './collection'
import { loadAllPresets } from '../data/presets/testing'

const set: CardSet = { id: 's', name: 'S', year: '2025-26', brand: 'B', isPreset: false, createdAt: '', archived: false }
const sections: Section[] = [
  { id: 'base', setId: 's', name: 'Base', kind: 'base', order: 0 },
  { id: 'ins', setId: 's', name: 'Insert', kind: 'insert', odds: '1:8', order: 1 },
]
const card = (id: string, sectionId = 'base'): Card => ({ id, setId: 's', sectionId, number: id, player: id, order: 0 })
const cards = [card('1'), card('2'), card('3'), card('4'), card('I1', 'ins'), card('I2', 'ins')]
const h = (cardId: string, quantity: number, value?: number): Holding => ({ cardId, quantity, value, updatedAt: '' })

const PRESET_SETS = await loadAllPresets()

describe('progression et doubles', () => {
  const map = toHoldingMap([h('1', 1), h('2', 3, 2.5), h('3', 0, 10), h('I1', 2)])

  it('possédées = quantité ≥ 1; doubles = quantité − 1', () => {
    const p = progressOf(cards, map)
    expect(p.owned).toBe(3)
    expect(p.total).toBe(6)
    expect(p.doubles).toBe(3) // 2 extras de « 2 » + 1 de « I1 »
    expect(p.doubleCards).toBe(2)
  })

  it('valeur = valeur × quantité, seulement pour les cartes possédées', () => {
    expect(progressOf(cards, map).value).toBe(7.5)
  })

  it('résumé par section avec la base en vedette', () => {
    const s = summarizeSet(set, sections, cards, map)
    expect(s.base?.owned).toBe(2)
    expect(s.base?.total).toBe(4)
    expect(s.sections.map((x) => [x.section.id, x.owned, x.total])).toEqual([
      ['base', 2, 4],
      ['ins', 1, 2],
    ])
  })
})

describe('rareté', () => {
  it('lit la cote imprimée', () => {
    expect(oddsRatio({ kind: 'insert', odds: '1:8' })).toBe(8)
    expect(oddsRatio({ kind: 'insert', odds: '1 : 24' })).toBe(24)
    expect(oddsRatio({ kind: 'base' })).toBe(1)
    expect(oddsRatio({ kind: 'insert', odds: '1:12,000' })).toBe(12000)
    expect(oddsRatio({ kind: 'autograph', odds: '1:134,280' })).toBe(134280)
    expect(isRareSection({ kind: 'insert', odds: '1:24' })).toBe(true)
    expect(isRareSection({ kind: 'insert', odds: '1:8' })).toBe(false)
    expect(isRareSection({ kind: 'autograph' })).toBe(true)
  })
  it('les plus courantes en premier : base, insertions par cote, puis autographes et matériel', () => {
    const xs = sortByCommonness([
      { id: 'auto-sans-cote', kind: 'autograph' as const, order: 0 },
      { id: 'ins-12000', kind: 'insert' as const, odds: '1:12000', order: 1 },
      { id: 'auto-7200', kind: 'autograph' as const, odds: '1:7,200', order: 2 },
      { id: 'ins-24', kind: 'insert' as const, odds: '1:24', order: 3 },
      { id: 'mat-1800', kind: 'memorabilia' as const, odds: '1:1800', order: 4 },
      { id: 'ins-3', kind: 'insert' as const, odds: '1:3', order: 5 },
      { id: 'ins-200', kind: 'insert' as const, odds: '1:200', order: 6 },
      { id: 'base', kind: 'base' as const, order: 7 },
      { id: 'ins-3-bis', kind: 'insert' as const, odds: '1:3', order: 8 },
    ])
    expect(xs.map((x) => x.id)).toEqual([
      'base', 'ins-3', 'ins-3-bis', 'ins-24', 'ins-200', 'ins-12000', 'mat-1800', 'auto-7200', 'auto-sans-cote',
    ])
  })
  it('sets fournis : la base d’abord, les « Rares et autographes » à la fin', () => {
    for (const p of PRESET_SETS) {
      const xs = sortByCommonness(p.sections)
      expect(xs[0].kind).toBe('base')
      const firstScarce = xs.findIndex((s) => isScarceSection(s))
      expect(xs.slice(firstScarce).every((s) => isScarceSection(s))).toBe(true)
    }
  })
})

describe('paquet : nouvelle ou double', () => {
  it('selon la collection et les cartes déjà vues dans le même paquet', () => {
    const q = (id: string) => (id === 'owned' ? 1 : 0)
    expect(classifyPack(['a', 'owned', 'a', 'b'], q)).toEqual(['new', 'double', 'double', 'new'])
  })
})

describe('échange', () => {
  it('donné −1, reçu +1 (cumulés)', () => {
    expect(Object.fromEntries(tradeDelta({ gave: ['a', 'a', 'b'], got: ['c', 'b'] }))).toEqual({ a: -2, b: 0, c: 1 })
  })
})

describe('formatOdds / parseOdds : séparateurs de milliers', () => {
  it('les trois formes sont lues et affichées pareil', () => {
    for (const x of ['1:12,000', '1:12 000', '1:12000', '1:12\u00a0000', '1:12\u202f000', ' 1 : 12,000 ']) {
      expect(parseOdds(x)).toBe(12000)
      expect(formatOdds(x)).toBe('1:12000')
    }
  })
  it('jamais de séparateur; le reste du texte est gardé', () => {
    for (let n = 1; n < 5_000_000; n = n * 3 + 7)
      for (const loc of ['en-CA', 'fr-CA']) expect(formatOdds(`1:${n.toLocaleString(loc)}`)).toBe(`1:${n}`)
    expect(formatOdds('1:8 (À vérifier)')).toBe('1:8 (À vérifier)')
    expect(formatOdds('1:134,280 / 1:154,345')).toBe('1:134280 / 1:154345')
    expect(formatOdds('')).toBe('')
  })
  it('sets fournis : aucune cote avec séparateur', () => {
    for (const p of PRESET_SETS) {
      for (const s of p.sections) if (s.odds) expect(formatOdds(s.odds)).toBe(s.odds)
      for (const c of p.cards) expect(c.details ?? '').not.toMatch(/1:\d+[,\s]\d{3}\b/)
    }
  })
})

describe('portée des manquantes', () => {
  const s = (kind: Section['kind'], odds?: string) => ({ kind, odds })
  const scopesOf = (x: ReturnType<typeof s>) => MISSING_SCOPES.filter((scope) => inMissingScope(x, scope))

  it('base : partout, même avec une cote rare', () => {
    expect(scopesOf(s('base'))).toEqual(['base', 'realistes', 'tout'])
    expect(scopesOf(s('base', '1:200'))).toEqual(['base', 'realistes', 'tout'])
  })
  it('réalistes : plus fréquent que 1:100, 1:100 exclu', () => {
    expect(scopesOf(s('insert', '1:99'))).toEqual(['realistes', 'tout'])
    expect(scopesOf(s('insert', '1:100'))).toEqual(['tout'])
    expect(scopesOf(s('autograph', '1:7200'))).toEqual(['tout'])
    expect(scopesOf(s('insert', '1:12,000'))).toEqual(['tout'])
  })
  it('sans cote : réaliste, sauf la base', () => {
    expect(scopesOf(s('insert'))).toEqual(['realistes', 'tout'])
    expect(scopesOf(s('autograph'))).toEqual(['realistes', 'tout'])
  })
  it('même seuil que « Rares et autographes » de Collections', () => {
    for (const odds of ['1:99', '1:100', '1:101']) expect(isScarceSection(s('insert', odds))).toBe(hasRareOdds(s('insert', odds)))
    expect(isScarceSection(s('autograph'))).toBe(true)
  })
  it('sets fournis : les rares masquées sont exactement « Rares et autographes »', () => {
    for (const p of PRESET_SETS)
      for (const x of p.sections.filter((y) => y.kind !== 'base')) expect([x.id, !inMissingScope(x, 'realistes')]).toEqual([x.id, isScarceSection(x)])
  })
  it('adresse : absente ou inconnue = réalistes', () => {
    expect(parseMissingScope(null)).toBe('realistes')
    expect(parseMissingScope('n’importe quoi')).toBe('realistes')
    for (const x of MISSING_SCOPES) expect(parseMissingScope(x)).toBe(x)
  })
})

describe('tri par joueur (nom de famille)', () => {
  it('clé : nom de famille avec particules, sans suffixe; premier joueur d’une carte double', () => {
    expect(playerSortKey('Ann-Renée Desbiens')).toEqual({ last: 'Desbiens', first: 'Ann-Renée' })
    expect(playerSortKey('J.J. Peterka')).toEqual({ last: 'Peterka', first: 'J.J.' })
    expect(playerSortKey('Pierre-Luc Dubois')).toEqual({ last: 'Dubois', first: 'Pierre-Luc' })
    expect(playerSortKey('James van Riemsdyk')).toEqual({ last: 'van Riemsdyk', first: 'James' })
    expect(playerSortKey('Martin St. Louis')).toEqual({ last: 'St. Louis', first: 'Martin' })
    expect(playerSortKey('Ken Griffey Jr.')).toEqual({ last: 'Griffey', first: 'Ken' })
    expect(playerSortKey('Brady Tkachuk / Tim Stutzle')).toEqual({ last: 'Tkachuk', first: 'Brady' })
    expect(playerSortKey('Wayne Gretzky')).toEqual({ last: 'Gretzky', first: 'Wayne' })
  })

  it('nom, puis prénom, puis numéro; sans accents ni casse', () => {
    const card = (number: string, player: string, order = 0) => ({ number, player, order })
    const cards = [
      card('10', 'Tim Stützle'),
      card('3', 'Pierre-Luc Dubois'),
      card('2', 'Matthew Tkachuk'),
      card('SK-3', 'Brady Tkachuk / Tim Stutzle'),
      card('1', 'Brady Tkachuk'),
      card('7', 'James van Riemsdyk'),
      card('5', 'Ann-Renée Desbiens'),
      card('4', 'Ken Griffey Jr.'),
      card('9', 'J.J. Peterka'),
      card('8', 'Tim Stutzle'),
      card('6', 'émilie dubois'),
    ]
    expect(sortByPlayer(cards).map((c) => `${c.number} ${c.player}`)).toEqual([
      '5 Ann-Renée Desbiens',
      '6 émilie dubois',
      '3 Pierre-Luc Dubois',
      '4 Ken Griffey Jr.',
      '9 J.J. Peterka',
      '8 Tim Stutzle',
      '10 Tim Stützle',
      '1 Brady Tkachuk',
      'SK-3 Brady Tkachuk / Tim Stutzle',
      '2 Matthew Tkachuk',
      '7 James van Riemsdyk',
    ])
  })
})
