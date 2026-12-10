/**
 * Données de démonstration (développement seulement — chargées par import dynamique
 * derrière import.meta.env.DEV, donc absentes du build de production).
 *
 * Un set fictif « Démo 2025-26 » : base de 30 cartes, insertion de 9 cartes (1:8)
 * et insertion de 3 cartes (1:24). Noms de joueurs et d'équipes inventés.
 * Les quantités découlent des ~15 paquets ouverts, puis de 2 échanges.
 *
 * Génération déterministe : même graine + même date d'ancrage ⇒ mêmes données.
 */
import type { Card, CardSet, Holding, Pack, Section, Trade } from './db'
import type { BackupData } from './backup'

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const isoDateUtc = (ts: number) => {
  const d = new Date(ts)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

export const DEMO_SEED = 2025
export const DEMO_TEST_ANCHOR = '2026-12-09'

const FIRST = ['Mathis', 'Olivier', 'Félix', 'Samuel', 'Zachary', 'Antoine', 'Léo', 'Thomas', 'Émile', 'Noah', 'Jacob', 'Xavier', 'Raphaël', 'Nathan', 'Gabriel']
const LAST = ['Bérubé', 'Lacasse', 'Fortier', 'Dumont', 'Pelchat', 'Vachon', 'Thibodeau', 'Carrier', 'Desrosiers', 'Gauvin', 'Lemelin', 'Boisvert', 'Nadeau', 'Paradis', 'Rochon', 'Ouellet']
const TEAMS = ['Castors', 'Harfangs', 'Orignaux', 'Huards', 'Lynx', 'Carcajous']

export function buildDemoData({ anchor, seed = DEMO_SEED }: { anchor: string; seed?: number }): BackupData {
  const rand = mulberry32(seed)
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]
  const [ay, am, ad] = anchor.slice(0, 10).split('-').map(Number)
  const end = Date.UTC(ay, am - 1, ad, 12)
  const start = end - 400 * 86_400_000
  const createdAt = new Date(start - 86_400_000).toISOString()

  const set: CardSet = {
    id: 'demo-set',
    name: 'Démo 2025-26',
    year: '2025-26',
    brand: 'Démo',
    notes: 'Set fictif pour essayer l’application.',
    isPreset: false,
    createdAt,
    archived: false,
  }
  const sections: Section[] = [
    { id: 'demo-base', setId: set.id, name: 'Base', kind: 'base', order: 0 },
    { id: 'demo-em', setId: set.id, name: 'Étoiles montantes', kind: 'insert', odds: '1:8', order: 1 },
    { id: 'demo-gm', setId: set.id, name: 'Gardiens masqués', kind: 'insert', odds: '1:24', order: 2 },
  ]

  // Noms uniques, tirés sans remise.
  const usedNames = new Set<string>()
  const name = () => {
    for (;;) {
      const n = `${pick(FIRST)} ${pick(LAST)}`
      if (!usedNames.has(n)) {
        usedNames.add(n)
        return n
      }
    }
  }

  const cards: Card[] = []
  for (let i = 1; i <= 30; i++) {
    const c: Card = { id: `demo-b${i}`, setId: set.id, sectionId: 'demo-base', number: String(i), player: name(), team: TEAMS[i % TEAMS.length], order: i - 1 }
    if (i >= 26) c.details = 'Recrue'
    cards.push(c)
  }
  for (let i = 1; i <= 9; i++)
    cards.push({ id: `demo-em${i}`, setId: set.id, sectionId: 'demo-em', number: `EM-${i}`, player: name(), team: pick(TEAMS), order: i - 1 })
  for (let i = 1; i <= 3; i++)
    cards.push({ id: `demo-gm${i}`, setId: set.id, sectionId: 'demo-gm', number: `GM-${i}`, player: name(), team: pick(TEAMS), details: 'Gardien', order: i - 1 })

  const base = cards.filter((c) => c.sectionId === 'demo-base')
  const em = cards.filter((c) => c.sectionId === 'demo-em')
  const gm = cards.filter((c) => c.sectionId === 'demo-gm')

  // 15 paquets : 4 cartes de base, parfois une insertion.
  const packs: Pack[] = []
  const qty = new Map<string, number>()
  const PACKS = 15
  for (let p = 0; p < PACKS; p++) {
    const ts = start + ((end - start - 20 * 86_400_000) * (p + 0.3 + rand() * 0.4)) / PACKS
    const ids: string[] = []
    for (let k = 0; k < 4; k++) ids.push(pick(base).id)
    const r = rand()
    if (r < 0.12) ids.push(pick(gm).id)
    else if (r < 0.55) ids.push(pick(em).id)
    for (const id of ids) qty.set(id, (qty.get(id) ?? 0) + 1)
    const pack: Pack = {
      id: `demo-p${String(p + 1).padStart(2, '0')}`,
      setId: set.id,
      date: isoDateUtc(ts),
      cardIds: ids,
      createdAt: new Date(ts + 3_600_000).toISOString(),
    }
    if (p === 3) pack.notes = 'Avec le café du samedi.'
    packs.push(pack)
  }

  // 2 échanges : des doubles contre des manquantes.
  const trades: Trade[] = []
  const doublesNow = () => cards.filter((c) => (qty.get(c.id) ?? 0) >= 2)
  const missingNow = (pool: Card[]) => pool.filter((c) => (qty.get(c.id) ?? 0) === 0)
  const partners = ['Réjean', 'Ginette']
  for (let k = 0; k < 2; k++) {
    const gave = doublesNow().slice(k * 2, k * 2 + 2).map((c) => c.id)
    const got = [...missingNow(base).slice(0, 1), ...missingNow(k === 0 ? em : base).slice(k === 0 ? 0 : 1, k === 0 ? 1 : 2)].map((c) => c.id)
    if (!gave.length || !got.length) continue
    for (const id of gave) qty.set(id, (qty.get(id) ?? 0) - 1)
    for (const id of got) qty.set(id, (qty.get(id) ?? 0) + 1)
    const ts = end - (40 - k * 25) * 86_400_000
    trades.push({
      id: `demo-t${k + 1}`,
      date: isoDateUtc(ts),
      partner: partners[k],
      gave,
      got,
      createdAt: new Date(ts).toISOString(),
      ...(k === 0 ? { notes: 'Au salon de cartes du sous-sol de l’église.' } : {}),
    })
  }

  const updatedAt = new Date(end).toISOString()
  const holdings: Holding[] = [...qty]
    .filter(([, q]) => q > 0)
    .map(([cardId, quantity]) => ({ cardId, quantity, updatedAt }))
  // Quelques valeurs entrées à la main, et une note.
  const values: Record<string, number> = { 'demo-b26': 4, 'demo-b27': 3.5, 'demo-em1': 6, 'demo-gm1': 25 }
  for (const h of holdings) {
    if (values[h.cardId] !== undefined) h.value = values[h.cardId]
  }
  const noted = holdings.find((h) => h.quantity >= 2)
  if (noted) noted.note = 'Une copie avec un coin abîmé'

  return { sets: [set], sections, cards, holdings, packs, trades }
}
