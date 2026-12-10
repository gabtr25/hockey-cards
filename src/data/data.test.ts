import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { validateBackup } from './backup'
import { buildDemoData, DEMO_TEST_ANCHOR } from './demo'
import { CardsDB } from './db'
import {
  CardInUseError,
  DexieRepository,
  DuplicateNumberError,
  InsufficientQuantityError,
  PresetLockedError,
  SetInUseError,
} from './repository'
import { progressOf, toHoldingMap } from '../lib/collection'
import { PRESET_SETS } from './presets'
import { buildPreset } from './presets/build'

let n = 0
let repo: DexieRepository

async function makeSet(isPreset = false) {
  const set = await repo.saveSetContent({
    set: { name: 'Test', year: '2025-26', brand: 'B', isPreset },
    sections: [
      { key: 'b', name: 'Base', kind: 'base', order: 0 },
      { key: 'i', name: 'Insert', kind: 'insert', odds: '1:8', order: 1 },
    ],
    cards: [
      { sectionKey: 'b', number: '1', player: 'Un', order: 0 },
      { sectionKey: 'b', number: '2', player: 'Deux', order: 1 },
      { sectionKey: 'i', number: 'AI-1', player: 'Trois', order: 0 },
    ],
  })
  const content = (await repo.getSetContent(set.id))!
  const byNum = Object.fromEntries(content.cards.map((c) => [c.number, c.id]))
  return { set, content, byNum }
}

const qtyOf = async (cardId: string) => (await repo.getSnapshot()).holdings.find((h) => h.cardId === cardId)?.quantity ?? 0

beforeEach(() => {
  repo = new DexieRepository(new CardsDB(`test-${n++}`))
})

describe('paquets', () => {
  it('enregistrer : +1 par carte, classement nouvelle / double', async () => {
    const { set, byNum } = await makeSet()
    await repo.setQuantity(byNum['2'], 1)
    const { kinds, pack } = await repo.savePack({ setId: set.id, date: '2026-12-01', cardIds: [byNum['1'], byNum['2'], byNum['1']] })
    expect(kinds).toEqual(['new', 'double', 'double'])
    expect(await qtyOf(byNum['1'])).toBe(2)
    expect(await qtyOf(byNum['2'])).toBe(2)
    expect((await repo.listPacks(set.id)).map((p) => p.id)).toEqual([pack.id])
  })

  it('annuler un paquet rétablit les quantités', async () => {
    const { set, byNum } = await makeSet()
    const { pack } = await repo.savePack({ setId: set.id, date: '2026-12-01', cardIds: [byNum['1'], byNum['AI-1']] })
    await repo.deletePack(pack.id)
    expect(await qtyOf(byNum['1'])).toBe(0)
    expect(await qtyOf(byNum['AI-1'])).toBe(0)
    expect(await repo.listPacks()).toEqual([])
  })

  it('refuse une carte d’un autre set (rien n’est modifié)', async () => {
    const { set } = await makeSet()
    await expect(repo.savePack({ setId: set.id, date: '2026-12-01', cardIds: ['inconnue'] })).rejects.toThrow()
    expect(await repo.listPacks()).toEqual([])
  })
})

describe('échanges', () => {
  it('enregistrer puis annuler : quantités ajustées puis rétablies', async () => {
    const { byNum } = await makeSet()
    await repo.setQuantity(byNum['1'], 3)
    await repo.setQuantity(byNum['AI-1'], 1)
    const trade = await repo.saveTrade({ date: '2026-12-02', partner: 'Réjean', gave: [byNum['1'], byNum['1']], got: [byNum['2'], byNum['AI-1']] })
    expect(await qtyOf(byNum['1'])).toBe(1)
    expect(await qtyOf(byNum['2'])).toBe(1)
    expect(await qtyOf(byNum['AI-1'])).toBe(2)
    await repo.deleteTrade(trade.id)
    expect(await qtyOf(byNum['1'])).toBe(3)
    expect(await qtyOf(byNum['2'])).toBe(0)
    expect(await qtyOf(byNum['AI-1'])).toBe(1)
    expect(await repo.listTrades()).toEqual([])
  })

  it('refuse de donner plus d’exemplaires qu’on en a', async () => {
    const { byNum } = await makeSet()
    await repo.setQuantity(byNum['1'], 1)
    await expect(repo.saveTrade({ date: '2026-12-02', gave: [byNum['1'], byNum['1']], got: [] })).rejects.toBeInstanceOf(
      InsufficientQuantityError,
    )
    expect(await qtyOf(byNum['1'])).toBe(1)
    expect(await repo.listTrades()).toEqual([])
  })
})

describe('sets', () => {
  it('numéros uniques dans un set (normalisés)', async () => {
    await expect(
      repo.saveSetContent({
        set: { name: 'X', year: '', brand: '' },
        sections: [{ key: 'b', name: 'Base', kind: 'base', order: 0 }],
        cards: [
          { sectionKey: 'b', number: 'AI-5', player: 'A', order: 0 },
          { sectionKey: 'b', number: 'ai5', player: 'B', order: 1 },
        ],
      }),
    ).rejects.toBeInstanceOf(DuplicateNumberError)
  })

  it('set préchargé : impossible de retirer des cartes', async () => {
    const { set, content } = await makeSet(true)
    await expect(
      repo.saveSetContent({
        set: { ...set },
        sections: content.sections.map((s) => ({ ...s, key: s.id })),
        cards: content.cards.slice(1).map((c) => ({ ...c, sectionKey: c.sectionId })),
      }),
    ).rejects.toBeInstanceOf(PresetLockedError)
  })

  it('carte utilisée dans un paquet : ne peut pas être retirée; set utilisé : ne peut pas être supprimé', async () => {
    const { set, content, byNum } = await makeSet()
    await repo.savePack({ setId: set.id, date: '2026-12-01', cardIds: [byNum['1']] })
    await expect(
      repo.saveSetContent({
        set: { ...set },
        sections: content.sections.map((s) => ({ ...s, key: s.id })),
        cards: content.cards.filter((c) => c.number !== '1').map((c) => ({ ...c, sectionKey: c.sectionId })),
      }),
    ).rejects.toBeInstanceOf(CardInUseError)
    await expect(repo.deleteSet(set.id)).rejects.toBeInstanceOf(SetInUseError)
  })

  it('set libre : suppression complète', async () => {
    const { set, byNum } = await makeSet()
    await repo.setQuantity(byNum['1'], 2)
    await repo.deleteSet(set.id)
    const snap = await repo.getSnapshot({ includeArchived: true })
    expect(snap.sets).toEqual([])
    expect(snap.cards).toEqual([])
    expect(snap.holdings).toEqual([])
  })
})

describe('données de démo', () => {
  const demo = buildDemoData({ anchor: DEMO_TEST_ANCHOR })

  it('un set fictif : base 30 + insertion 9 (1:8) + insertion 3 (1:24)', () => {
    expect(demo.sets).toHaveLength(1)
    expect(demo.sets[0].name).toBe('Démo 2025-26')
    const count = (id: string) => demo.cards.filter((c) => c.sectionId === id).length
    expect(demo.sections.map((s) => [s.odds ?? '', count(s.id)])).toEqual([
      ['', 30],
      ['1:8', 9],
      ['1:24', 3],
    ])
  })

  it('~15 paquets, 2 échanges, doubles et manquantes', () => {
    expect(demo.packs).toHaveLength(15)
    expect(demo.trades).toHaveLength(2)
    const p = progressOf(demo.cards, toHoldingMap(demo.holdings))
    expect(p.doubles).toBeGreaterThan(5)
    expect(p.owned).toBeLessThan(p.total)
  })

  it('les quantités correspondent aux paquets et aux échanges', () => {
    const expected = new Map<string, number>()
    for (const pk of demo.packs) for (const id of pk.cardIds) expected.set(id, (expected.get(id) ?? 0) + 1)
    for (const tr of demo.trades) {
      for (const id of tr.gave) expected.set(id, (expected.get(id) ?? 0) - 1)
      for (const id of tr.got) expected.set(id, (expected.get(id) ?? 0) + 1)
    }
    for (const h of demo.holdings) expect(h.quantity).toBe(expected.get(h.cardId))
  })

  it('déterministe', () => {
    expect(buildDemoData({ anchor: DEMO_TEST_ANCHOR })).toEqual(demo)
  })

  it('passe la validation de sauvegarde', () => {
    expect(validateBackup({ app: 'hockey-cards', version: 1, exportedAt: '', ...demo }).ok).toBe(true)
  })
})

describe('validateBackup', () => {
  const demo = buildDemoData({ anchor: DEMO_TEST_ANCHOR })
  const file = { app: 'hockey-cards', version: 1, exportedAt: '', ...demo }

  it('refuse un fichier étranger ou mal formé', () => {
    expect(validateBackup(null).ok).toBe(false)
    expect(validateBackup([]).ok).toBe(false)
    expect(validateBackup({ ...file, app: 'golf-tracker' }).ok).toBe(false)
    expect(validateBackup({ ...file, version: 99 }).ok).toBe(false)
    const { trades: _t, ...noTrades } = file
    void _t
    expect(validateBackup(noTrades).ok).toBe(false)
  })

  it('signale le champ invalide', () => {
    const bad = { ...file, holdings: [{ ...demo.holdings[0], quantity: -1 }] }
    const r = validateBackup(bad)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('quantity')
  })

  it('refuse les liens brisés (carte sans set)', () => {
    const bad = { ...file, cards: [...demo.cards, { ...demo.cards[0], id: 'x', setId: 'absent' }] }
    expect(validateBackup(bad).ok).toBe(false)
  })

  it('export puis import : aller-retour identique', async () => {
    await repo.replaceAll(demo)
    const exported = await repo.exportAll()
    const r = validateBackup(JSON.parse(JSON.stringify(exported)))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.cards).toHaveLength(demo.cards.length)
      expect(r.data.holdings).toHaveLength(demo.holdings.length)
    }
  })
})

describe('sets préchargés', () => {
  const total = PRESET_SETS.reduce((n, p) => n + p.cards.length, 0)
  const seeded = (r: DexieRepository) => r.getMeta<string[]>('seededPresetSetIds')

  it('premier lancement : chaque set inséré une fois, quantités à 0', async () => {
    expect(await repo.seedPresetSets()).toEqual(['th-2025-26', 'th-2025-26-oly'])
    const snap = await repo.getSnapshot()
    expect(snap.sets.map((s) => s.id).sort()).toEqual(['th-2025-26', 'th-2025-26-oly'])
    expect(snap.cards).toHaveLength(total)
    expect(snap.holdings).toHaveLength(total)
    expect(snap.holdings.every((h) => h.quantity === 0)).toBe(true)
    expect(await seeded(repo)).toEqual(['th-2025-26', 'th-2025-26-oly'])
  })

  it('relancer : aucun doublon', async () => {
    await repo.seedPresetSets()
    expect(await repo.seedPresetSets()).toEqual([])
    expect((await repo.getSnapshot()).sets).toHaveLength(2)
  })

  it('double montage (StrictMode) : appels simultanés, insertion unique', async () => {
    const res = await Promise.all([repo.seedPresetSets(), repo.seedPresetSets()])
    expect(res.flat().sort()).toEqual(['th-2025-26', 'th-2025-26-oly'])
    const snap = await repo.getSnapshot()
    expect(snap.sets).toHaveLength(2)
    expect(snap.cards).toHaveLength(total)
  })

  it('deux onglets (deux connexions à la même base) : insertion unique', async () => {
    const name = `test-tabs-${n++}`
    const a = new DexieRepository(new CardsDB(name))
    const b = new DexieRepository(new CardsDB(name))
    const res = await Promise.all([a.seedPresetSets(), b.seedPresetSets()])
    expect(res.flat().sort()).toEqual(['th-2025-26', 'th-2025-26-oly'])
    expect((await a.getSnapshot()).sets).toHaveLength(2)
    expect(await seeded(b)).toHaveLength(2)
  })

  it('set archivé ou supprimé : jamais réinséré', async () => {
    await repo.seedPresetSets()
    await repo.setSetArchived('th-2025-26', true)
    await repo.deleteSet('th-2025-26-oly')
    expect(await repo.seedPresetSets()).toEqual([])
    const snap = await repo.getSnapshot({ includeArchived: true })
    expect(snap.sets.map((s) => [s.id, s.archived])).toEqual([['th-2025-26', true]])
  })

  it('nouveau set préchargé dans une mise à jour : ajouté sans toucher aux données', async () => {
    await repo.seedPresetSets()
    const id = (await repo.getSetContent('th-2025-26'))!.cards[0].id
    await repo.setQuantity(id, 3)
    const extra = buildPreset({
      id: 'mcdo-2003-04',
      name: 'McDonald’s 2003-04',
      year: '2003-04',
      brand: 'Upper Deck',
      sections: [{ slug: 'base', name: 'Base', kind: 'base', cards: [['1', 'Un'], ['2', 'Deux']] }],
    })
    expect(await repo.seedPresetSets([...PRESET_SETS, extra])).toEqual(['mcdo-2003-04'])
    expect(await qtyOf(id)).toBe(3)
    expect((await repo.getSnapshot()).sets).toHaveLength(3)
  })

  it('les cartes d’un set préchargé ne peuvent pas être retirées', async () => {
    await repo.seedPresetSets()
    const c = (await repo.getSetContent('th-2025-26'))!
    await expect(
      repo.saveSetContent({
        set: { ...c.set },
        sections: c.sections.map((s) => ({ ...s, key: s.id })),
        cards: c.cards.slice(1).map((x) => ({ ...x, sectionKey: x.sectionId })),
      }),
    ).rejects.toBeInstanceOf(PresetLockedError)
  })

  it('paquet avec un numéro d’insertion (« ai5 » → AI-5)', async () => {
    await repo.seedPresetSets()
    const c = (await repo.getSetContent('th-2025-26'))!
    const card = c.cards.find((x) => x.number === 'AI-5')!
    expect(card.player).toBe('Ryan Nugent-Hopkins')
    const { kinds } = await repo.savePack({ setId: 'th-2025-26', date: '2026-12-01', cardIds: [card.id] })
    expect(kinds).toEqual(['new'])
  })

  it('importer une sauvegarde : ses sets préchargés sont notés, les absents reviennent au prochain lancement', async () => {
    await repo.seedPresetSets()
    await repo.setQuantity('th-2025-26:1', 2)
    const backup = await repo.exportAll()
    const onlyMain = {
      ...backup,
      sets: backup.sets.filter((s) => s.id === 'th-2025-26'),
      sections: backup.sections.filter((s) => s.setId === 'th-2025-26'),
      cards: backup.cards.filter((x) => x.setId === 'th-2025-26'),
      holdings: backup.holdings.filter((h) => h.cardId.startsWith('th-2025-26:')),
    }
    const other = new DexieRepository(new CardsDB(`test-import-${n++}`))
    await other.seedPresetSets()
    await other.replaceAll(onlyMain)
    expect(await seeded(other)).toEqual(['th-2025-26'])
    expect(await other.seedPresetSets()).toEqual(['th-2025-26-oly'])
    const snap = await other.getSnapshot()
    expect(snap.sets).toHaveLength(2)
    expect(snap.holdings.find((h) => h.cardId === 'th-2025-26:1')?.quantity).toBe(2)
  })

  it('le set de démo n’est pas préchargé', () => {
    expect(buildDemoData({ anchor: DEMO_TEST_ANCHOR }).sets[0].isPreset).toBe(false)
  })
})
