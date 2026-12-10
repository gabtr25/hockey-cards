import { describe, expect, it } from 'vitest'
import type { Card, Pack, Section, Trade } from '../data/db'
import { harmonic, insertLuck, luckLabel, packStats, remainingPacks, roundNicely } from './stats'
import { latestFinds, replay } from './history'
import { computeMilestones, isMilestoneRare, newMilestones, sectionsCompletedBy } from './milestones'

const sec = (id: string, kind: Section['kind'], odds?: string, order = 0): Section => ({ id, setId: 's', name: id, kind, odds, order })
const card = (id: string, sectionId: string): Card => ({ id, setId: 's', sectionId, number: id, player: `P ${id}`, order: 0 })
let k = 0
const pack = (cardIds: string[], date = '2026-01-01', setId = 's'): Pack => ({
  id: `p${++k}`,
  setId,
  date,
  cardIds,
  createdAt: `${date}T00:00:${String(k % 60).padStart(2, '0')}.000Z`,
})
const trade = (gave: string[], got: string[], date: string): Trade => ({ id: `t${++k}`, date, gave, got, createdAt: `${date}T12:00:00.000Z` })

const base = sec('base', 'base')
const ins = sec('ins', 'insert', '1:4', 1)
const auto = sec('auto', 'autograph', '1:7,200', 2)
const sections = [base, ins, auto]
const cards = [...['b1', 'b2', 'b3', 'b4'].map((id) => card(id, 'base')), card('i1', 'ins'), card('i2', 'ins'), card('a1', 'auto')]

describe('packStats', () => {
  it('aucun paquet', () => {
    expect(packStats('s', [])).toEqual({ packs: 0, cardsOpened: 0, newCards: 0, doubleCards: 0, pctNew: 0, pctDouble: 0 })
  })
  it('nouvelles et doubles selon l’historique, dans l’ordre', () => {
    const packs = [pack(['b1', 'b2', 'b1'], '2026-01-02'), pack(['b1', 'b3'], '2026-01-01'), pack(['x'], '2026-01-03', 'autre')]
    const s = packStats('s', packs)
    expect(s).toMatchObject({ packs: 2, cardsOpened: 5, newCards: 3, doubleCards: 2 })
    expect(s.pctNew).toBe(60)
  })
  it('une carte reçue en échange avant le paquet est une double', () => {
    const s = packStats('s', [pack(['b1'], '2026-02-01')], [trade([], ['b1'], '2026-01-01')])
    expect(s.newCards).toBe(0)
  })
})

describe('insertLuck', () => {
  it('masqué quand on attend moins d’une carte, ou sans cote', () => {
    expect(insertLuck(sections, cards, [pack(['b1']), pack(['b2'])])).toEqual([])
    expect(insertLuck([sec('x', 'insert')], cards, Array.from({ length: 20 }, () => pack(['b1'])))).toEqual([])
  })
  it('chanceux, dans la moyenne, pas chanceux', () => {
    const eight = (ins: number) => Array.from({ length: 8 }, (_, i) => pack(i < ins ? ['b1', 'i1'] : ['b1']))
    // 8 paquets à 1:4 : on attend 2.
    expect(insertLuck(sections, cards, eight(3))[0]).toMatchObject({ pulled: 3, expected: 2, luck: 'lucky' })
    expect(insertLuck(sections, cards, eight(2))[0].luck).toBe('average')
    expect(insertLuck(sections, cards, eight(1))[0].luck).toBe('unlucky')
    // L'autographe (1:7200) est masqué, et ce n'est pas une insertion.
    expect(insertLuck(sections, cards, eight(1))).toHaveLength(1)
  })
  it('seuils', () => {
    expect(luckLabel(1.25)).toBe('lucky')
    expect(luckLabel(1.24)).toBe('average')
    expect(luckLabel(0.76)).toBe('average')
    expect(luckLabel(0.75)).toBe('unlucky')
  })
})

describe('remainingPacks', () => {
  const q = (owned: string[]) => (id: string) => (owned.includes(id) ? 1 : 0)
  it('rien ne manque : pas d’estimation', () => {
    expect(remainingPacks(base, cards, q(['b1', 'b2', 'b3', 'b4']), [])).toBeUndefined()
  })
  it('sans paquet : 3 cartes de base par paquet', () => {
    const r = remainingPacks(base, cards, q([]), [])!
    expect(r.missing).toBe(4)
    expect(r.basePerPack).toBe(3)
    expect(r.expectedCards).toBeCloseTo(4 * (1 + 1 / 2 + 1 / 3 + 1 / 4))
    expect(r.packs).toBeCloseTo(r.expectedCards / 3)
  })
  it('moyenne observée de cartes de base par paquet', () => {
    const r = remainingPacks(base, cards, q(['b1', 'b2', 'b3']), [pack(['b1', 'b2', 'i1']), pack(['b3', 'b1', 'b2', 'b1'])])!
    expect(r.basePerPack).toBe(3) // (2 + 4) / 2
    expect(r.expectedCards).toBe(4)
    expect(r.rounded).toBe(1)
  })
  it('120 cartes, 60 manquantes : environ 160 paquets à 3 cartes', () => {
    const big = Array.from({ length: 120 }, (_, i) => card(`c${i}`, 'base'))
    const r = remainingPacks(base, big, (id) => (Number(id.slice(1)) < 60 ? 1 : 0), [])!
    expect(r.packs).toBeCloseTo((120 * harmonic(60)) / 3)
    expect(r.rounded).toBe(190)
  })
  it('arrondis', () => {
    expect(roundNicely(0.2)).toBe(1)
    expect(roundNicely(13.4)).toBe(13)
    expect(roundNicely(47)).toBe(45)
    expect(roundNicely(143)).toBe(140)
    expect(roundNicely(1234)).toBe(1250)
  })
})

describe('historique', () => {
  it('rejoue paquets et échanges dans l’ordre', () => {
    const { received, qty } = replay([pack(['b1'], '2026-01-01'), pack(['b1'], '2026-01-03')], [trade(['b1'], ['b2'], '2026-01-02')])
    expect(received.map((r) => [r.cardId, r.isNew])).toEqual([
      ['b1', true],
      ['b2', true],
      ['b1', true],
    ])
    expect(qty.get('b1')).toBe(1)
  })
  it('dernières trouvailles : nouvelles seulement, plus récente d’abord', () => {
    const finds = latestFinds([pack(['b1', 'b2'], '2026-01-01'), pack(['b1', 'b3'], '2026-01-05')], [trade([], ['i1'], '2026-01-03')], 3)
    expect(finds.map((f) => f.cardId)).toEqual(['b3', 'i1', 'b2'])
  })
})

describe('jalons', () => {
  const set = { id: 's', name: 'Set', year: '', brand: '', isPreset: false, createdAt: '', archived: false }
  const input = (packs: Pack[], trades: Trade[] = [], holdings: { cardId: string; quantity: number; updatedAt: string }[] = []) => ({
    sets: [set],
    sections,
    cards,
    holdings,
    packs,
    trades,
  })

  it('carte rare : 1:100 et plus, autographes, matériel', () => {
    expect(isMilestoneRare(sec('x', 'insert', '1:100'))).toBe(true)
    expect(isMilestoneRare(sec('x', 'insert', '1:24'))).toBe(false)
    expect(isMilestoneRare(sec('x', 'memorabilia'))).toBe(true)
  })

  it('première rare, base complétée, première carte en échange, avec dates', () => {
    const ms = computeMilestones(
      input(
        [pack(['b1', 'b2'], '2026-01-01'), pack(['a1', 'b3'], '2026-01-04'), pack(['b4'], '2026-01-09')],
        [trade([], ['i1'], '2026-01-06')],
      ),
    )
    const byId = Object.fromEntries(ms.map((m) => [m.id, m.date]))
    expect(byId).toEqual({ 'first-rare': '2026-01-04', 'base-complete:s': '2026-01-09', 'first-trade-card': '2026-01-06' })
  })

  it('50 paquets : date du 50e', () => {
    const packs = Array.from({ length: 51 }, (_, i) => pack(['b1'], `2026-03-${String(1 + Math.floor(i / 2)).padStart(2, '0')}`))
    const m = computeMilestones(input(packs)).find((x) => x.id === 'packs-50')
    expect(m?.date).toBe('2026-03-25')
    expect(computeMilestones(input(packs)).some((x) => x.id === 'packs-100')).toBe(false)
  })

  it('base complète entrée à la main : jalon sans date', () => {
    const holdings = ['b1', 'b2', 'b3', 'b4'].map((cardId) => ({ cardId, quantity: 1, updatedAt: '' }))
    const m = computeMilestones(input([], [], holdings)).find((x) => x.kind === 'baseComplete')
    expect(m).toBeDefined()
    expect(m?.date).toBeUndefined()
  })

  it('nouveaux jalons = pas encore vus', () => {
    const ms = computeMilestones(input([pack(['a1'])], [trade([], ['b1'], '2026-02-01')]))
    expect(newMilestones(ms, ['first-rare']).map((m) => m.id)).toEqual(['first-trade-card'])
  })

  it('section complétée par un paquet', () => {
    const before = (id: string) => (id === 'i1' ? 1 : 0)
    expect(sectionsCompletedBy(sections, cards, before, ['i2', 'b1']).map((s) => s.id)).toEqual(['ins'])
    // Déjà complète avant : pas de fête.
    expect(sectionsCompletedBy(sections, cards, () => 1, ['i2'])).toEqual([])
    // Deux exemplaires de la même carte dans le paquet ne complètent rien d'autre.
    expect(sectionsCompletedBy(sections, cards, () => 0, ['i1', 'i1'])).toEqual([])
  })
})
