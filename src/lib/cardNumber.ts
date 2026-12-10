/**
 * Numéros de cartes : normalisation (pour retrouver « ai-5 », « AI5 », « AI-05 »)
 * et tri naturel (2 avant 10, « AI-2 » avant « AI-10 »).
 */

/**
 * Clé de comparaison d'un numéro : majuscules, sans espaces ni ponctuation,
 * sans zéros en tête des parties numériques.
 * « ai-5 » → « AI5 », « AI 05 » → « AI5 », « #045 » → « 45 ».
 */
export function normalizeNumber(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/(^|[A-Z])0+(?=\d)/g, '$1')
}

/** Découpe en morceaux lettres / chiffres : « AI-10b » → ['AI', 10, 'B']. */
function chunks(s: string): (string | number)[] {
  const out: (string | number)[] = []
  const re = /(\d+)|([A-Z]+)/g
  for (const m of normalizeNumber(s).matchAll(re)) {
    out.push(m[1] !== undefined ? Number(m[1]) : m[2])
  }
  return out
}

/**
 * Comparaison « naturelle » de deux numéros de cartes.
 * Les numéros purement numériques passent avant les numéros à préfixe (45 avant AI-1).
 */
export function compareCardNumbers(a: string, b: string): number {
  const ca = chunks(a)
  const cb = chunks(b)
  const n = Math.max(ca.length, cb.length)
  for (let i = 0; i < n; i++) {
    const x = ca[i]
    const y = cb[i]
    if (x === undefined) return -1
    if (y === undefined) return 1
    if (typeof x === 'number' && typeof y === 'number') {
      if (x !== y) return x - y
    } else if (typeof x === 'number') {
      return -1
    } else if (typeof y === 'number') {
      return 1
    } else if (x !== y) {
      return x < y ? -1 : 1
    }
  }
  // Même clé : départage stable sur le texte brut.
  return a < b ? -1 : a > b ? 1 : 0
}

/** Texte de recherche sans accents ni majuscules. */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

/** La carte correspond-elle à la recherche (numéro ou nom du joueur) ? */
export function matchesQuery(
  card: { number: string; player: string; team?: string; aliases?: string[] },
  query: string,
): boolean {
  const q = fold(query)
  if (!q) return true
  const qn = normalizeNumber(query)
  if (qn && normalizeNumber(card.number).startsWith(qn)) return true
  return (
    fold(card.player).includes(q) ||
    (card.team ? fold(card.team).includes(q) : false) ||
    (card.aliases?.some((a) => fold(a).includes(q)) ?? false)
  )
}

/** Carte dont le numéro correspond exactement, après normalisation (« ai5 » = « AI-5 »). */
export function findByNumber<T extends { number: string }>(cards: T[], raw: string): T | undefined {
  const key = normalizeNumber(raw)
  return key ? cards.find((c) => normalizeNumber(c.number) === key) : undefined
}
