const LOCALE = 'fr-CA'

/** Date locale du jour au format ISO AAAA-MM-JJ (sans décalage UTC). */
export function todayIso(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Convertit 'AAAA-MM-JJ' en Date locale (midi, pour éviter les surprises de fuseau). */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, 12)
}

/** « 14 juin 2026 » */
export function formatDate(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })
}

/** Nombre de jours entiers entre deux dates. */
export function daysBetween(fromIso: string, to = new Date()): number {
  return Math.floor((to.getTime() - new Date(fromIso).getTime()) / 86_400_000)
}

/** Pourcentage arrondi : « 12 % » (espace insécable, usage québécois). */
export function formatPct(n: number): string {
  return `${Math.round(n)} %`
}

/** « 1 234 » */
export function formatInt(n: number): string {
  return Math.round(n).toLocaleString(LOCALE)
}

/** « 12,50 $ » */
export function formatMoney(n: number): string {
  return n.toLocaleString(LOCALE, { style: 'currency', currency: 'CAD' })
}

/** Montant pour un champ de saisie : « 12,5 » → « 12,50 »; vide si aucune valeur. */
export function moneyInput(n: number | undefined): string {
  if (n === undefined) return ''
  return n.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })
}

/**
 * Lit un montant tapé à la main : « 12,50 », « 12.5 », « 12 $ », « 1 200 ».
 * '' → undefined (pas de valeur); texte illisible ou négatif → null.
 */
export function parseMoney(raw: string): number | undefined | null {
  const s = raw.replace(/[\s  $]/g, '').replace(',', '.')
  if (!s) return undefined
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null
  return Number(s)
}

/** « 2,5 » : nombre à une décimale au plus. */
export function formatDec(n: number, digits = 1): string {
  return n.toLocaleString(LOCALE, { maximumFractionDigits: digits })
}

/**
 * Saison affichée sans coupure de ligne : « 2025-26 » avec un trait d'union insécable (U+2011).
 * Affichage seulement : les données gardent le trait d'union ordinaire.
 */
export function nbSeason(text: string): string {
  return text.replace(/\b(\d{4})-(\d{2}(?:\d{2})?)\b(?!-)/g, '$1\u2011$2')
}
