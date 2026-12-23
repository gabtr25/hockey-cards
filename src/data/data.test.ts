import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { validateBackup } from './backup'
import { buildDemoData, DEMO_TEST_ANCHOR } from './demo'
import { CardsDB, type Card } from './db'
import {
  CardInUseError,
  DexieRepository,
  DuplicateNumberError,
  InsufficientQuantityError,
  PresetLockedError,
  SetInUseError,
} from './repository'
import { progressOf, toHoldingMap } from '../lib/collection'
import { PRESET_PATCHES, PRESETS, type PresetSource } from './presets'
import { asLoadable, loadAllPresets } from './presets/testing'
import { buildPreset, type PresetSet } from './presets/build'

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

/** Toutes les cartes des sets préchargés (chargées une fois pour ce fichier). */
const PRESET_SETS = await loadAllPresets()
const ALL_IDS = PRESET_SETS.map((p) => p.set.id)
const PRESET_PATCH_VERSION = PRESET_PATCHES[PRESET_PATCHES.length - 1].version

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
  const ALL = PRESET_SETS.map((p) => p.set.id)
  const sorted = (ids: string[]) => [...ids].sort()

  it('premier lancement : chaque set inséré une fois, quantités à 0', async () => {
    expect(await repo.seedPresetSets()).toEqual(ALL)
    const snap = await repo.getSnapshot()
    expect(snap.sets.map((s) => s.id).sort()).toEqual(sorted(ALL))
    expect(snap.cards).toHaveLength(total)
    expect(snap.holdings).toHaveLength(total)
    expect(snap.holdings.every((h) => h.quantity === 0)).toBe(true)
    expect(await seeded(repo)).toEqual(ALL)
  })

  it('relancer : aucun doublon', async () => {
    await repo.seedPresetSets()
    expect(await repo.seedPresetSets()).toEqual([])
    expect((await repo.getSnapshot()).sets).toHaveLength(ALL.length)
  })

  it('double montage (StrictMode) : appels simultanés, insertion unique', async () => {
    const res = await Promise.all([repo.seedPresetSets(), repo.seedPresetSets()])
    expect(res.flat().sort()).toEqual(sorted(ALL))
    const snap = await repo.getSnapshot()
    expect(snap.sets).toHaveLength(ALL.length)
    expect(snap.cards).toHaveLength(total)
  })

  it('deux onglets (deux connexions à la même base) : insertion unique', async () => {
    const name = `test-tabs-${n++}`
    const a = new DexieRepository(new CardsDB(name))
    const b = new DexieRepository(new CardsDB(name))
    const res = await Promise.all([a.seedPresetSets(), b.seedPresetSets()])
    expect(res.flat().sort()).toEqual(sorted(ALL))
    expect((await a.getSnapshot()).sets).toHaveLength(ALL.length)
    expect(await seeded(b)).toHaveLength(ALL.length)
  })

  it('set archivé ou supprimé : jamais réinséré', async () => {
    await repo.seedPresetSets()
    await repo.setSetArchived('th-2025-26', true)
    await repo.deleteSet('th-2025-26-oly')
    expect(await repo.seedPresetSets()).toEqual([])
    const snap = await repo.getSnapshot({ includeArchived: true })
    expect(snap.sets.map((s) => [s.id, s.archived])).toEqual([
      ['th-2026-27', false],
      ['th-2025-26', true],
      ['th-2024-25', false],
      ['th-2024-25-rr', false],
      ['th-2023-24', false],
      ['th-2022-23', false],
      ['th-2023-legendes', false],
      ['th-2021-22', false],
      ['th-2021-22-canada', false],
    ])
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
    expect(await repo.seedPresetSets(asLoadable([...PRESET_SETS, extra]))).toEqual(['mcdo-2003-04'])
    expect(await qtyOf(id)).toBe(3)
    expect((await repo.getSnapshot()).sets).toHaveLength(ALL.length + 1)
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
    expect(await other.seedPresetSets()).toEqual(ALL.filter((id) => id !== 'th-2025-26'))
    const snap = await other.getSnapshot()
    expect(snap.sets).toHaveLength(ALL.length)
    expect(snap.holdings.find((h) => h.cardId === 'th-2025-26:1')?.quantity).toBe(2)
  })

  it('le set de démo n’est pas préchargé', () => {
    expect(buildDemoData({ anchor: DEMO_TEST_ANCHOR }).sets[0].isPreset).toBe(false)
  })
})

describe('corrections des sets préchargés (presetPatchVersion)', () => {
  /** Le set olympique tel qu'inséré avant les corrections : noms publiés, sans orthographes. */
  const oldOly = (): PresetSet => {
    const p = PRESET_SETS.find((x) => x.set.id === 'th-2025-26-oly')!
    const typos: Record<string, string> = {
      'th-2025-26-oly:34': 'Morgan Reilly',
      'th-2025-26-oly:GM-7': 'Brant Burns',
      'th-2025-26-oly:POE-11': 'Brandan Shanahan',
    }
    return {
      ...p,
      cards: p.cards.map((c) => {
        const { aliases: _a, ...rest } = c
        void _a
        return typos[c.id] ? { ...rest, player: typos[c.id] } : rest
      }),
    }
  }
  const oldMain = (): PresetSet => {
    const p = PRESET_SETS.find((x) => x.set.id === 'th-2025-26')!
    return {
      ...p,
      sections: p.sections.map((s) => (s.id === 'th-2025-26:ai' ? { ...s, odds: '1:8 (À vérifier)' } : s)),
      cards: p.cards.map((c) => {
        if (c.id === 'th-2025-26:AA-4') return { ...c, team: 'Toronto Maple Leafs' }
        if (c.id === 'th-2025-26:TDP') return { ...c, details: 'Échange postal · sans numéro imprimé · À vérifier' }
        // État publié avant le correctif 2 (avec une vieille orthographe Maroon/Reaves à effacer).
        if (c.id === 'th-2025-26:S-MK' || c.id === 'th-2025-26:S-SK') {
          const { team: _t, ...rest } = c
          void _t
          const alias = c.id === 'th-2025-26:S-MK' ? 'Patrick Maroon' : 'Ryan Reaves'
          return { ...rest, details: 'Autographe · À vérifier', aliases: [alias] }
        }
        return c
      }),
    }
  }

  it('base déjà insérée : noms, équipe, détails, orthographes et cote corrigés; quantités intactes', async () => {
    await repo.seedPresetSets(asLoadable([oldMain(), oldOly()]))
    await repo.setQuantity('th-2025-26-oly:34', 2)
    await repo.setValue('th-2025-26-oly:34', 5)
    await repo.savePack({ setId: 'th-2025-26', date: '2026-12-01', cardIds: ['th-2025-26:AA-4'] })
    const before = (await repo.getSnapshot()).holdings

    expect(await repo.applyPresetPatches()).toBeGreaterThanOrEqual(6)
    const snap = await repo.getSnapshot()
    const card = (id: string) => snap.cards.find((c) => c.id === id)!
    expect(card('th-2025-26-oly:34')).toMatchObject({ player: 'Morgan Rielly', aliases: ['Morgan Reilly'] })
    expect(card('th-2025-26-oly:GM-7').player).toBe('Brent Burns')
    expect(card('th-2025-26:AA-4').team).toBe('Tampa Bay Lightning')
    expect(card('th-2025-26:TDP').details).not.toContain('À vérifier')
    expect(snap.sections.find((s) => s.id === 'th-2025-26:ai')?.odds).toBe('1:8')
    expect(card('th-2025-26:S-MK')).toEqual(expect.objectContaining({ player: 'Matthew Knies', team: 'Toronto Maple Leafs', details: 'Autographe' }))
    expect(card('th-2025-26:S-SK')).toEqual(expect.objectContaining({ player: 'Spencer Knight', team: 'Chicago Blackhawks', details: 'Autographe' }))
    expect(card('th-2025-26:S-MK').aliases).toBeUndefined()
    expect(card('th-2025-26:S-SK').aliases).toBeUndefined()
    expect(snap.holdings).toEqual(before)
    expect(await repo.getMeta('presetPatchVersion')).toBe(PRESET_PATCH_VERSION)
  })

  it('correctif 2 sur une base déjà au correctif 1 : Above the Ice, Knies, Knight; quantités intactes', async () => {
    await repo.seedPresetSets(asLoadable([oldMain(), oldOly()]))
    await repo.setMeta('presetPatchVersion', 1)
    await repo.setQuantity('th-2025-26:S-MK', 1)
    await repo.setQuantity('th-2025-26:AI-5', 3)
    await repo.setNote('th-2025-26:S-SK', 'signée devant moi')
    const before = (await repo.getSnapshot()).holdings

    expect(await repo.applyPresetPatches()).toBeGreaterThan(0)
    const snap = await repo.getSnapshot()
    expect(snap.sections.find((s) => s.id === 'th-2025-26:ai')?.odds).toBe('1:8')
    const mk = snap.cards.find((c) => c.id === 'th-2025-26:S-MK')!
    expect([mk.team, mk.details, mk.aliases]).toEqual(['Toronto Maple Leafs', 'Autographe', undefined])
    expect(snap.cards.find((c) => c.id === 'th-2025-26:S-SK')!.team).toBe('Chicago Blackhawks')
    expect(snap.holdings).toEqual(before)
    expect(await repo.getMeta('presetPatchVersion')).toBe(PRESET_PATCH_VERSION)
  })

  it('appliqué une seule fois par version', async () => {
    await repo.seedPresetSets(asLoadable([oldMain(), oldOly()]))
    await repo.applyPresetPatches()
    expect(await repo.applyPresetPatches()).toBe(0)
    // Une version plus récente recopie à nouveau.
    expect(await repo.applyPresetPatches(PRESETS, [...PRESET_PATCHES, { version: PRESET_PATCH_VERSION + 1, sets: ALL_IDS }])).toBe(0)
    expect(await repo.getMeta('presetPatchVersion')).toBe(PRESET_PATCH_VERSION + 1)
  })

  it('base neuve : rien à corriger, set archivé ou supprimé ignoré sans erreur', async () => {
    await repo.seedPresetSets()
    await repo.deleteSet('th-2025-26-oly')
    expect(await repo.applyPresetPatches()).toBe(0)
    expect((await repo.getSnapshot({ includeArchived: true })).sets.map((s) => s.id)).not.toContain('th-2025-26-oly')
  })

  it('importer une vieille sauvegarde réapplique les corrections', async () => {
    await repo.seedPresetSets(asLoadable([oldMain(), oldOly()]))
    const backup = await repo.exportAll()
    const other = new DexieRepository(new CardsDB(`test-patch-${n++}`))
    await other.applyPresetPatches()
    await other.replaceAll(backup)
    const c = (await other.getSetContent('th-2025-26-oly'))!.cards.find((x) => x.number === '34')!
    expect(c.player).toBe('Morgan Rielly')
  })

  it('la recherche trouve l’orthographe publiée', async () => {
    const { matchesQuery } = await import('../lib/cardNumber')
    const c = PRESET_SETS.find((x) => x.set.id === 'th-2025-26-oly')!.cards.find((x) => x.number === 'POE-7')!
    expect(c.player).toBe('Matt Duchene')
    expect(matchesQuery(c, 'duchesne')).toBe(true)
    expect(matchesQuery(c, 'duchene')).toBe(true)
  })
})

describe('« Ajouter mes cartes » (ajout rapide)', () => {
  const A = 'th-2025-26:AI-5'
  const B = 'th-2025-26:1'

  it('+1 tout de suite, sans paquet; annuler retire 1 (jamais sous 0)', async () => {
    await repo.seedPresetSets()
    expect(await repo.quickAdd(A)).toBe(1)
    expect(await repo.quickAdd(A)).toBe(2)
    expect(await qtyOf(A)).toBe(2)
    expect(await repo.listPacks()).toEqual([])
    expect(await repo.undoQuickAdd(A)).toBe(1)
    expect(await repo.undoQuickAdd(A)).toBe(0)
    expect(await repo.undoQuickAdd(A)).toBe(0)
  })

  it('carte inconnue refusée, rien de modifié', async () => {
    await repo.seedPresetSets()
    await expect(repo.quickAdd('th-2025-26:ZZ-99')).rejects.toThrow('UNKNOWN_CARD')
    expect((await repo.getSnapshot()).holdings.some((h) => h.cardId === 'th-2025-26:ZZ-99')).toBe(false)
  })

  it('séance : liste continue, annuler la dernière ou une ligne, résumé', async () => {
    const { addEntry, emptySession, entryKind, removeEntry, summarizeSession } = await import('../lib/quickEntry')
    await repo.seedPresetSets()
    const content = (await repo.getSetContent('th-2025-26'))!
    const start = new Map(content.holdings.map((h) => [h.cardId, h.quantity]))
    let s = emptySession()
    for (const id of [A, B, A]) s = addEntry(s, id, await repo.quickAdd(id))
    expect(s.entries.map((e) => [e.cardId, e.quantity, entryKind(e.quantity)])).toEqual([
      [A, 1, 'new'],
      [B, 1, 'new'],
      [A, 2, 'double'],
    ])
    // Annuler la ligne B (au milieu), puis la dernière.
    let r = removeEntry(s, s.entries[1].key)
    await repo.undoQuickAdd(r.removed!.cardId)
    r = removeEntry(r.session)
    await repo.undoQuickAdd(r.removed!.cardId)
    s = r.session
    expect(s.entries.map((e) => e.cardId)).toEqual([A])
    expect(await qtyOf(A)).toBe(1)
    expect(await qtyOf(B)).toBe(0)
    expect(removeEntry(emptySession()).removed).toBeUndefined()

    const sum = summarizeSession(s, content.sections, content.cards, (id) => start.get(id) ?? 0)
    expect(sum.added).toBe(1)
    expect(sum.completed).toEqual([])
  })

  it('résumé : section complétée pendant la séance', async () => {
    const { addEntry, emptySession, summarizeSession } = await import('../lib/quickEntry')
    await repo.seedPresetSets()
    const content = (await repo.getSetContent('th-2025-26'))!
    const pillars = content.cards.filter((c) => c.number.startsWith('CP-'))
    let s = emptySession()
    for (const c of pillars) s = addEntry(s, c.id, await repo.quickAdd(c.id))
    const sum = summarizeSession(s, content.sections, content.cards, () => 0)
    expect(sum.completed.map((x) => x.name)).toEqual(['Powerhouse Pillars'])
  })

  it('statistiques de paquets : les cartes ajoutées à la main ne comptent pas', async () => {
    const { packStats, insertLuck } = await import('../lib/stats')
    const { latestFinds } = await import('../lib/history')
    await repo.seedPresetSets()
    // Beaucoup de cartes entrées à la main, dont 10 Above the Ice.
    const content = (await repo.getSetContent('th-2025-26'))!
    const manual = [A, ...content.cards.filter((x) => x.number.startsWith('AI-') && x.id !== A).slice(0, 9).map((c) => c.id), B]
    for (const id of manual) await repo.quickAdd(id)
    expect(packStats('th-2025-26', await repo.listPacks(), await repo.listTrades()).cardsOpened).toBe(0)

    // Puis 8 paquets : AI-5 (déjà en main) et la carte 2 (nouvelle).
    for (let i = 0; i < 8; i++)
      await repo.savePack({ setId: 'th-2025-26', date: '2026-12-01', cardIds: i === 0 ? [A, 'th-2025-26:2'] : ['th-2025-26:3'] })
    const packs = await repo.listPacks()
    const st = packStats('th-2025-26', packs, await repo.listTrades())
    expect(st).toMatchObject({ packs: 8, cardsOpened: 9 })
    // AI-5 était déjà en main (ajout rapide) : double, pas nouvelle.
    expect(st.newCards).toBe(2) // carte 2 et carte 3 (première fois)
    expect(st.doubleCards).toBe(7)
    // Chance : seule l'AI-5 tirée d'un paquet compte (1 tirée pour 8 paquets à 1:8).
    const ai = insertLuck(content.sections, content.cards, packs).find((l) => l.section.name === 'Above the Ice')!
    expect(ai.pulled).toBe(1)
    // Dernières trouvailles : l'AI-5 n'est pas une trouvaille.
    expect((await import('../lib/history')).replay(packs, []).received.find((x) => x.cardId === A)?.isNew).toBe(false)
    expect(latestFinds(packs, []).map((f) => f.cardId)).not.toContain(A)
  })
})

describe('Set vedette (carte de bienvenue)', () => {
  it('un seul preset vedette : Tim Hortons 2026-27', async () => {
    const { FEATURED_PRESET_ID } = await import('./presets')
    expect(PRESET_SETS.filter((p) => p.featured).map((p) => p.set.id)).toEqual(['th-2026-27'])
    expect(FEATURED_PRESET_ID).toBe('th-2026-27')
  })

  it('choisi même si le set olympique a été ajouté après; sinon le plus récent', async () => {
    const { welcomeSetFor } = await import('../lib/quickEntry')
    const { FEATURED_PRESET_ID } = await import('./presets')
    await repo.seedPresetSets()
    const sets = await repo.listSets()
    const oly = sets.find((s) => s.id === 'th-2025-26-oly')!
    const later = sets.map((s) => (s.id === oly.id ? { ...s, createdAt: '2099-01-01T00:00:00.000Z' } : s))
    expect(welcomeSetFor(later, FEATURED_PRESET_ID)?.id).toBe('th-2026-27')
    // Set vedette archivé (ou supprimé) : le set actif le plus récent.
    const archived = later.map((s) => (s.id === 'th-2026-27' ? { ...s, archived: true } : s))
    expect(welcomeSetFor(archived, FEATURED_PRESET_ID)?.id).toBe('th-2025-26-oly')
    expect(welcomeSetFor([], FEATURED_PRESET_ID)).toBeUndefined()
  })
})

describe('Set 2026-27 ajouté à une application déjà utilisée', () => {
  const older = () => PRESET_SETS.filter((p) => p.set.id !== 'th-2026-27')

  it('inséré une seule fois au lancement suivant; quantités et paquets d’avant intacts', async () => {
    await repo.seedPresetSets(asLoadable(older()))
    await repo.setQuantity('th-2025-26:87', 3)
    await repo.setQuantity('th-2024-25:1', 2)
    await repo.savePack({ setId: 'th-2025-26', date: '2026-11-30', cardIds: ['th-2025-26:AI-5', 'th-2025-26:2'] })
    const before = (await repo.getSnapshot()).holdings
    expect((await repo.listSets()).map((s) => s.id)).not.toContain('th-2026-27')

    await repo.seedPresetSets()
    await repo.applyPresetPatches()
    expect(await repo.seedPresetSets()).toEqual([])
    const snap = await repo.getSnapshot()
    expect(snap.sets.filter((s) => s.id === 'th-2026-27')).toHaveLength(1)
    expect(snap.cards.filter((c) => c.setId === 'th-2026-27')).toHaveLength(278)
    for (const h of before) expect(snap.holdings.find((x) => x.cardId === h.cardId)).toEqual(h)
    expect(snap.holdings.filter((h) => h.cardId.startsWith('th-2026-27:')).every((h) => h.quantity === 0)).toBe(true)
    expect(await repo.listPacks()).toHaveLength(1)
    // Saison en cours : 2026-27; les sets 2025-26 passent dans « Autres saisons ».
    const { collectionsLayout } = await import('../lib/seasons')
    const l = collectionsLayout(snap.sets)
    expect(l.season).toBe('2026-27')
    expect(l.current.map((s) => s.id)).toEqual(['th-2026-27'])
    expect(l.others.map((g) => g.season)).toEqual(['2025-26', '2024-25', '2023-24', '2022-23', '2021-22'])
  })
})

describe('Sets 2024-25 ajoutés à une application déjà utilisée', () => {
  const only2025 = () => PRESET_SETS.filter((p) => p.set.year === '2025-26')

  it('insérés une seule fois au lancement suivant; quantités 2025-26 intactes; correctif appliqué', async () => {
    // Application d'avant : seulement les sets 2025-26, avec des cartes et un paquet.
    await repo.seedPresetSets(asLoadable(only2025()))
    await repo.setQuantity('th-2025-26:87', 3)
    await repo.quickAdd('th-2025-26-oly:1')
    await repo.savePack({ setId: 'th-2025-26', date: '2026-11-30', cardIds: ['th-2025-26:AI-5', 'th-2025-26:2'] })
    const before = (await repo.getSnapshot()).holdings
    expect((await repo.listSets()).map((s) => s.id).sort()).toEqual(['th-2025-26', 'th-2025-26-oly'])

    // Lancement suivant (main.tsx) : semis par set, puis correctifs.
    await repo.seedPresetSets()
    await repo.applyPresetPatches()
    await repo.seedPresetSets()
    const snap = await repo.getSnapshot()
    expect(snap.sets.map((s) => s.id)).toEqual(ALL_IDS)
    expect(snap.cards.filter((c) => c.setId === 'th-2024-25')).toHaveLength(277)
    expect(snap.cards.filter((c) => c.setId === 'th-2024-25-rr')).toHaveLength(198)
    // Quantités d'avant inchangées; les nouvelles cartes à 0.
    for (const h of before) expect(snap.holdings.find((x) => x.cardId === h.cardId)).toEqual(h)
    expect(snap.holdings.filter((h) => h.cardId.startsWith('th-2024-25')).every((h) => h.quantity === 0)).toBe(true)
    expect(await repo.getMeta('seededPresetSetIds')).toEqual(expect.arrayContaining(['th-2024-25', 'th-2024-25-rr']))
    expect(snap.sections.find((s) => s.id === 'th-2025-26:ai')?.odds).toBe('1:8')
  })

  it('un set 2024-25 supprimé n’est pas réinséré', async () => {
    await repo.seedPresetSets()
    await repo.deleteSet('th-2024-25-rr')
    await repo.seedPresetSets()
    expect((await repo.listSets()).map((s) => s.id)).not.toContain('th-2024-25-rr')
  })

  it('Collections : saison la plus récente en premier', async () => {
    await repo.seedPresetSets()
    expect((await repo.listSets()).map((s) => s.year)).toEqual([
      '2026-27', '2025-26', '2025-26', '2024-25', '2024-25', '2023-24', '2022-23', '2022-23', '2021-22', '2021-22',
    ])
  })
})

describe('Cinq sets plus anciens (2021-22 à 2023-24) ajoutés à une application déjà utilisée', () => {
  const NEW = ['th-2023-24', 'th-2022-23', 'th-2023-legendes', 'th-2021-22', 'th-2021-22-canada']
  const isNew = (cardId: string) => NEW.includes(cardId.split(':')[0])

  it('chacun inséré une fois, quantités à 0; quantités, notes, épingles et paquets d’avant intacts', async () => {
    await repo.seedPresetSets(PRESETS.filter((p) => !NEW.includes(p.id)))
    await repo.applyPresetPatches()
    await repo.setQuantity('th-2026-27:1', 4)
    await repo.setQuantity('th-2025-26:87', 3)
    await repo.setNote('th-2024-25:1', 'coin plié')
    await repo.setSetPinned('th-2024-25', true)
    await repo.savePack({ setId: 'th-2026-27', date: '2026-12-01', cardIds: ['th-2026-27:2', 'th-2026-27:3'] })
    const before = await repo.getSnapshot()
    const packs = await repo.listPacks()

    // Lancement suivant, avec le double montage de StrictMode.
    const res = await Promise.all([repo.seedPresetSets(), repo.seedPresetSets()])
    expect(res.flat().sort()).toEqual([...NEW].sort())
    await repo.applyPresetPatches()
    expect(await repo.seedPresetSets()).toEqual([])

    const snap = await repo.getSnapshot()
    for (const id of NEW) {
      expect(snap.sets.filter((s) => s.id === id)).toHaveLength(1)
      expect(snap.cards.filter((c) => c.setId === id)).toHaveLength(PRESETS.find((p) => p.id === id)!.cardCount)
    }
    const added = snap.holdings.filter((h) => isNew(h.cardId))
    expect(added).toHaveLength(278 + 314 + 237 + 314 + 238)
    expect(added.every((h) => h.quantity === 0)).toBe(true)
    // Tout ce qui existait est identique, cartes et sets compris.
    expect(snap.holdings.filter((h) => !isNew(h.cardId))).toEqual(before.holdings)
    expect(snap.cards.filter((c) => !isNew(c.id))).toEqual(before.cards)
    expect(snap.sets.filter((s) => !NEW.includes(s.id))).toEqual(before.sets)
    expect(await repo.listPacks()).toEqual(packs)

    const { collectionsLayout } = await import('../lib/seasons')
    const l = collectionsLayout(snap.sets)
    expect(l.season).toBe('2026-27')
    const inSeason = (x: string) => l.others.find((g) => g.season === x)?.sets.map((s) => s.id).sort()
    expect(inSeason('2023-24')).toEqual(['th-2023-24'])
    expect(inSeason('2022-23')).toEqual(['th-2022-23', 'th-2023-legendes'])
    expect(inSeason('2021-22')).toEqual(['th-2021-22', 'th-2021-22-canada'])
  })
})

describe('chargement à la demande des sets préchargés', () => {
  const spied = () => {
    const loads: string[] = []
    const presets: PresetSource[] = PRESETS.map((p) => ({ id: p.id, load: () => (loads.push(p.id), p.load()) }))
    return { loads, presets }
  }

  it('insertion : seuls les sets jamais insérés sont chargés', async () => {
    const { loads, presets } = spied()
    await repo.seedPresetSets(PRESETS.filter((p) => p.id !== 'th-2021-22'))
    await repo.deleteSet('th-2024-25-rr')
    expect(await repo.seedPresetSets(presets)).toEqual(['th-2021-22'])
    expect(loads).toEqual(['th-2021-22'])
    await repo.seedPresetSets(presets)
    expect(loads).toEqual(['th-2021-22'])
  })

  it('correctifs : seuls les sets touchés et présents sont chargés; rien si tout est à jour', async () => {
    const { loads, presets } = spied()
    await repo.seedPresetSets()
    await repo.setMeta('presetPatchVersion', 3)
    const upTo4 = PRESET_PATCHES.filter((p) => p.version <= 4)
    await repo.applyPresetPatches(presets, upTo4)
    expect(loads).toEqual(['th-2026-27'])
    await repo.applyPresetPatches(presets, upTo4)
    expect(loads).toHaveLength(1)
    await repo.deleteSet('th-2026-27')
    await repo.setMeta('presetPatchVersion', 3)
    await repo.applyPresetPatches(presets, upTo4)
    expect(loads).toHaveLength(1)
    expect(await repo.getMeta('presetPatchVersion')).toBe(4)
  })

  it('un fichier inaccessible n’empêche pas les autres sets; réessayé au lancement suivant', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = PRESETS.map((p) => (p.id === 'th-2022-23' ? { id: p.id, load: () => Promise.reject(new Error('hors ligne')) } : p))
    expect(await repo.seedPresetSets(broken)).toEqual(ALL_IDS.filter((id) => id !== 'th-2022-23'))
    expect(error).toHaveBeenCalledOnce()
    error.mockRestore()
    expect(await repo.seedPresetSets()).toEqual(['th-2022-23'])
  })

  it('sauvegarde importée pendant le chargement d’un correctif : correctifs repris au complet', async () => {
    await repo.seedPresetSets()
    const backup = await repo.exportAll()
    const c = backup.cards.find((x) => x.id === 'th-2025-26-oly:34')!
    c.player = 'Morgan Reilly'
    await repo.setMeta('presetPatchVersion', 3)
    let imported = false
    const presets = PRESETS.map((p) => ({
      id: p.id,
      load: async () => {
        if (!imported) {
          imported = true
          await repo.replaceAll(backup)
        }
        return p.load()
      },
    }))
    await repo.applyPresetPatches(presets)
    expect((await repo.getSnapshot()).cards.find((x) => x.id === c.id)!.player).toBe('Morgan Rielly')
  })
})

describe('note de section', () => {
  const noteOf = async (r: DexieRepository) => (await r.getSetContent('th-2021-22'))!.sections.find((s) => s.id === 'th-2021-22:sj')?.note
  const NOTE = 'Numéros déduits des initiales'

  it('gardée à l’enregistrement du set et dans une sauvegarde; type validé', async () => {
    await repo.seedPresetSets()
    expect(await noteOf(repo)).toBe(NOTE)
    const c = (await repo.getSetContent('th-2021-22'))!
    await repo.saveSetContent({
      set: { ...c.set, notes: 'Cartable vert' },
      sections: c.sections.map((s) => ({ ...s, key: s.id })),
      cards: c.cards.map((x) => ({ ...x, sectionKey: x.sectionId })),
    })
    expect(await noteOf(repo)).toBe(NOTE)
    const backup = await repo.exportAll()
    expect(validateBackup(backup).ok).toBe(true)
    const other = new DexieRepository(new CardsDB(`test-note-${n++}`))
    await other.replaceAll(backup)
    expect(await noteOf(other)).toBe(NOTE)
    const bad = structuredClone(backup)
    ;(bad.sections[0] as unknown as Record<string, unknown>).note = 3
    expect(validateBackup(bad).ok).toBe(false)
  })

  it('un correctif peut la retirer', async () => {
    await repo.seedPresetSets()
    const p = PRESET_SETS.find((x) => x.set.id === 'th-2021-22')!
    const confirmed = { ...p, sections: p.sections.map(({ note: _n, ...s }) => (void _n, s)) }
    await repo.applyPresetPatches(asLoadable([confirmed]), [{ version: PRESET_PATCH_VERSION + 1, sets: ['th-2021-22'] }])
    expect(await noteOf(repo)).toBeUndefined()
  })
})

describe('Épingler un set', () => {
  it('épingle et retire l’épingle; persiste', async () => {
    await repo.seedPresetSets()
    await repo.setSetPinned('th-2024-25', true)
    expect((await repo.listSets()).find((s) => s.id === 'th-2024-25')?.pinned).toBe(true)
    await repo.setSetPinned('th-2024-25', false)
    expect((await repo.listSets()).find((s) => s.id === 'th-2024-25')).not.toHaveProperty('pinned')
    await repo.setSetPinned('inconnu', true) // sans effet, sans erreur
  })

  it('le correctif des presets ne touche jamais à l’épingle (ni aux quantités)', async () => {
    const old = PRESET_SETS.map((p) =>
      p.set.id === 'th-2025-26'
        ? { ...p, sections: p.sections.map((s) => (s.id === 'th-2025-26:ai' ? { ...s, odds: '1:8 (À vérifier)' } : s)) }
        : p,
    )
    await repo.seedPresetSets(asLoadable(old))
    await repo.setSetPinned('th-2024-25', true)
    await repo.setSetPinned('th-2025-26', true)
    await repo.setQuantity('th-2024-25:1', 2)
    await repo.setMeta('presetPatchVersion', 1)

    expect(await repo.applyPresetPatches()).toBeGreaterThan(0)
    await repo.seedPresetSets()
    const sets = await repo.listSets()
    expect(sets.filter((s) => s.pinned).map((s) => s.id).sort()).toEqual(['th-2024-25', 'th-2025-26'])
    expect(await qtyOf('th-2024-25:1')).toBe(2)
    expect((await repo.getSetContent('th-2025-26'))!.sections.find((s) => s.id === 'th-2025-26:ai')?.odds).toBe('1:8')
    // Les presets n'ont jamais d'épingle.
    expect(PRESET_SETS.some((p) => 'pinned' in p.set)).toBe(false)
  })

  it('modifier le set ne retire pas l’épingle', async () => {
    await repo.seedPresetSets()
    await repo.setSetPinned('th-2024-25-rr', true)
    const c = (await repo.getSetContent('th-2024-25-rr'))!
    const { pinned: _p, ...setWithoutPin } = c.set
    void _p
    await repo.saveSetContent({
      set: { ...setWithoutPin, notes: 'Mon cartable bleu' },
      sections: c.sections.map((s) => ({ ...s, key: s.id })),
      cards: c.cards.map((x) => ({ ...x, sectionKey: x.sectionId })),
    })
    const after = (await repo.getSetContent('th-2024-25-rr'))!.set
    expect(after).toMatchObject({ pinned: true, notes: 'Mon cartable bleu' })
  })

  it('sauvegarde : l’épingle est exportée, validée et restaurée', async () => {
    await repo.seedPresetSets()
    await repo.setSetPinned('th-2024-25', true)
    const backup = await repo.exportAll()
    expect(validateBackup(backup).ok).toBe(true)
    const other = new DexieRepository(new CardsDB(`test-pin-${n++}`))
    await other.replaceAll(backup)
    expect((await other.listSets()).find((s) => s.id === 'th-2024-25')?.pinned).toBe(true)
    const bad = structuredClone(backup)
    ;(bad.sets[0] as unknown as Record<string, unknown>).pinned = 'oui'
    expect(validateBackup(bad).ok).toBe(false)
  })
})

describe('correctif 4 : confirmations 2026-27', () => {
  it('une base au correctif 3 reçoit les confirmations; quantités intactes; J-AS reste à vérifier', async () => {
    // Données 2026-27 telles que publiées avant le correctif 4.
    const before4: Record<string, Partial<Card>> = {
      'th-2026-27:13': { details: 'À vérifier' },
      'th-2026-27:75': { details: 'À vérifier' },
      'th-2026-27:FL-12': { team: 'Nashville Predators' },
      'th-2026-27:2006': { team: 'Nashville Predators', details: 'Autographe · 100 exemplaires · À vérifier' },
    }
    const old = PRESET_SETS.map((p) =>
      p.set.id === 'th-2026-27' ? { ...p, cards: p.cards.map((c) => ({ ...c, ...before4[c.id] })) } : p,
    )
    await repo.seedPresetSets(asLoadable(old))
    await repo.setMeta('presetPatchVersion', 3)
    await repo.setQuantity('th-2026-27:13', 2)
    await repo.setQuantity('th-2026-27:2006', 1)
    await repo.setQuantity('th-2026-27:J-AS', 1)
    const holdings = (await repo.getSnapshot()).holdings

    expect(await repo.applyPresetPatches()).toBeGreaterThan(0)
    const snap = await repo.getSnapshot()
    const card = (n: string) => snap.cards.find((c) => c.id === `th-2026-27:${n}`)!
    expect(card('13')).toMatchObject({ player: 'Sam Reinhart', team: 'Florida Panthers' })
    expect(card('13')).not.toHaveProperty('details')
    expect(card('75')).toMatchObject({ player: 'Tom Wilson' })
    expect(card('75')).not.toHaveProperty('details')
    for (const n of ['24', 'FL-12', '2006']) expect(card(n).team).toBe('Carolina Hurricanes')
    expect(card('2006').details).toBe("Autographe · Photo d'enfance (Timbits) · 100 exemplaires")
    expect(card('J-AS').details).toBe('Chandail · À vérifier')
    expect(snap.holdings).toEqual(holdings)
    expect(await repo.getMeta('presetPatchVersion')).toBe(PRESET_PATCH_VERSION)
    // Relancer : rien à refaire.
    expect(await repo.applyPresetPatches()).toBe(0)
  })
})

describe('correctif 5 : notes « à vérifier » des sets plus anciens', () => {
  // Cartes publiées avec « · Numéro à vérifier » à la fin des détails (déploiement du 22 décembre 2026).
  const numberNotes: Record<string, string> = {
    'th-2023-24':
      'J-AE J-BB J-BT J-BW J-CM J-CP J-EP J-JM J-JN J-JT J-MM J-RN J-WN S-AT S-CJ S-DB S-DP S-EB S-GV S-JM S-JS S-NE S-ST SJ-JE SJ-JH SJ-JM SJ-KC SJ-MB SJ-ZH SA-NM SA-SC',
    'th-2023-legendes':
      'A-AM A-BB A-BH A-DG A-DH A-DP A-JG A-JH A-KS A-LR A-MR A-RE A-RW LSS-AB LSS-AJ LSS-BP LSS-CC LSS-CP LSS-DG LSS-FM LSS-HW LSS-JB LSS-PF LSS-PL LSS-RV LSS-TL AJ-DG AJ-DH AJ-HW AJ-LR AJ-PC',
    'th-2022-23':
      'SA-NM',
    'th-2021-22':
      'S-AM S-BB S-CM S-DB S-EL S-JM S-JR S-MM S-NS S-TC S-TS S-ZH SJ-BG SJ-BH SJ-CH SJ-JT SJ-LD SJ-MT SA-NM SA-SC',
  }
  // Autres détails publiés avant le correctif 5.
  const otherDetails: Record<string, string> = {
    'th-2023-24:S-AN': 'Autographe · Numéro à vérifier · Équipe à vérifier',
    'th-2023-legendes:AJ-LM': 'Autographe · chandail · Numéro et joueur à vérifier',
    'th-2023-legendes:LS-ML': 'Autographe · 66 exemplaires · 1:141831 · Numéro à vérifier',
    'th-2023-legendes:LS-PR': 'Autographe · 33 exemplaires · 1:283661 · Numéro à vérifier',
    'th-2023-legendes:LS-WG': 'Autographe · 99 exemplaires · 1:94544 · Numéro à vérifier',
    'th-2022-23:DP-1': 'Échange postal · 1 573 exemplaires',
  }
  const PATCHED = ['th-2023-24', 'th-2023-legendes', 'th-2022-23', 'th-2021-22']
  const noted = new Set(Object.entries(numberNotes).flatMap(([id, nums]) => nums.split(' ').map((x) => `${id}:${x}`)))
  const published = PRESET_SETS.map((p) =>
    PATCHED.includes(p.set.id)
      ? {
          ...p,
          sections: p.sections.map(({ note: _n, ...s }) => (void _n, s)),
          cards: p.cards.map((c) => ({
            ...c,
            ...(noted.has(c.id) ? { details: `${c.details} · Numéro à vérifier` } : {}),
            ...(otherDetails[c.id] ? { details: otherDetails[c.id] } : {}),
          })),
        }
      : p,
  )

  it('une base déjà remplie est nettoyée, quantités intactes; relancer ne change rien', async () => {
    await repo.seedPresetSets(asLoadable(published))
    await repo.setMeta('presetPatchVersion', 4)
    await repo.setQuantity('th-2023-24:S-MC', 2)
    await repo.setQuantity('th-2023-legendes:AJ-LM', 1)
    await repo.setQuantity('th-2022-23:DP-1', 3)
    await repo.setQuantity('th-2021-22:1', 4)
    await repo.setQuantity('th-2026-27:1', 5)
    await repo.setNote('th-2021-22:1', 'Coin plié')
    await repo.setSetPinned('th-2021-22', true)
    const before = await repo.getSnapshot()
    expect(before.cards.filter((c) => c.details?.includes('Numéro à vérifier'))).toHaveLength(89)

    const sections = PRESET_SETS.flatMap((p) => p.sections).filter((s) => s.note).length
    expect(await repo.applyPresetPatches()).toBe(noted.size + Object.keys(otherDetails).length + sections)
    const after = await repo.getSnapshot()
    // Cartes et sections identiques à celles d'une nouvelle installation.
    const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]))
    expect(byId(after.cards)).toEqual(byId(PRESET_SETS.flatMap((p) => p.cards)))
    expect(byId(after.sections)).toEqual(byId(PRESET_SETS.flatMap((p) => p.sections)))
    expect(after.holdings).toEqual(before.holdings)
    expect(after.sets).toEqual(before.sets)
    expect(await repo.getMeta('presetPatchVersion')).toBe(5)

    // Deuxième lancement, puis correctif forcé une deuxième fois : aucune écriture.
    expect(await repo.applyPresetPatches()).toBe(0)
    await repo.setMeta('presetPatchVersion', 4)
    expect(await repo.applyPresetPatches()).toBe(0)
    expect(await repo.getSnapshot()).toEqual(after)
  })

  it('ne charge que les quatre sets touchés', async () => {
    await repo.seedPresetSets(asLoadable(published))
    await repo.setMeta('presetPatchVersion', 4)
    const loaded: string[] = []
    const spies = PRESETS.map((p) => ({ ...p, load: () => (loaded.push(p.id), p.load()) }))
    await repo.applyPresetPatches(spies)
    expect(loaded.sort()).toEqual([...PATCHED].sort())
  })
})

describe('cotes sans séparateur de milliers', () => {
  it('correctif 3 : une base au correctif 2 reçoit les nouvelles cotes; quantités intactes', async () => {
    const withCommas = (x: string) => x.replace(/1:(\d+)(\d{3})\b/g, '1:$1,$2')
    // Les sets d'avant le correctif 3 (les années plus anciennes sont arrivées ensuite, sans virgules).
    const old = PRESET_SETS.filter((p) => ['2025-26', '2024-25'].includes(p.set.year)).map((p) => ({
      ...p,
      sections: p.sections.map((s) => (s.odds ? { ...s, odds: withCommas(s.odds) } : s)),
      cards: p.cards.map((c) => (c.details ? { ...c, details: withCommas(c.details) } : c)),
    }))
    await repo.seedPresetSets(asLoadable(old))
    await repo.setMeta('presetPatchVersion', 2)
    await repo.setQuantity('th-2025-26:SA-SC', 2)
    const section = async () => (await repo.getSnapshot()).sections.find((s) => s.id === 'th-2025-26:sj')?.odds
    expect(await section()).toBe('1:89,520')
    const before = (await repo.getSnapshot()).holdings

    expect(await repo.applyPresetPatches()).toBeGreaterThan(0)
    const snap = await repo.getSnapshot()
    expect(await section()).toBe('1:89520')
    expect(snap.sections.filter((s) => s.odds?.includes(','))).toEqual([])
    expect(snap.cards.filter((c) => /1:\d+,/.test(c.details ?? ''))).toEqual([])
    expect(snap.holdings).toEqual(before)
  })

  it('enregistrer un set : « 1:12,000 » et « 1:12 000 » deviennent « 1:12000 »', async () => {
    const odds = ['1:12,000', '1:12 000', '1:12000', '1:8']
    const saved = await repo.saveSetContent({
      set: { name: 'Essai', year: '2025-26', brand: '', isPreset: false },
      sections: odds.map((o, i) => ({ key: `k${i}`, name: `S${i}`, kind: 'insert', odds: o, order: i })),
      cards: [],
    })
    const c = (await repo.getSetContent(saved.id))!
    expect([...c.sections].sort((a, b) => a.order - b.order).map((s) => s.odds)).toEqual(['1:12000', '1:12000', '1:12000', '1:8'])
  })
})
