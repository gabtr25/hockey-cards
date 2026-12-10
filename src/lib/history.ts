/**
 * Historique des paquets et des échanges, rejoué dans l'ordre chronologique
 * (fonctions pures). Les modifications manuelles de quantité et « Ajouter mes cartes » ne font pas
 * partie de l'historique. Une carte de paquet est « nouvelle » selon le statut enregistré avec le paquet
 * (qui, lui, tient compte des cartes entrées à la main); pour les vieux paquets sans ce statut,
 * quand l'historique n'en contenait encore aucun exemplaire.
 */
import type { Pack, Trade } from '../data/db'

export type HistoryEvent =
  | { type: 'pack'; date: string; createdAt: string; pack: Pack }
  | { type: 'trade'; date: string; createdAt: string; trade: Trade }

/** Paquets et échanges du plus ancien au plus récent (date, puis heure d'enregistrement). */
export function orderedEvents(packs: Pack[], trades: Trade[]): HistoryEvent[] {
  const evs: HistoryEvent[] = [
    ...packs.map((pack) => ({ type: 'pack' as const, date: pack.date, createdAt: pack.createdAt, pack })),
    ...trades.map((trade) => ({ type: 'trade' as const, date: trade.date, createdAt: trade.createdAt, trade })),
  ]
  return evs.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
}

/** Une carte reçue (paquet ou échange), avec son statut au moment de la recevoir. */
export interface Received {
  cardId: string
  date: string
  source: 'pack' | 'trade'
  /** Identifiant du paquet ou de l'échange. */
  eventId: string
  isNew: boolean
}

/**
 * Rejoue l'historique. `onEvent` est appelé après chaque paquet ou échange avec les quantités
 * reconstituées à ce moment (pour dater un jalon, par exemple).
 */
export function replay(
  packs: Pack[],
  trades: Trade[],
  onEvent?: (ev: HistoryEvent, qty: ReadonlyMap<string, number>) => void,
): { received: Received[]; qty: Map<string, number> } {
  const qty = new Map<string, number>()
  const received: Received[] = []
  const add = (cardId: string, date: string, source: Received['source'], eventId: string, stored?: 'new' | 'double') => {
    const q = qty.get(cardId) ?? 0
    // Le statut enregistré avec le paquet tient compte des cartes entrées à la main (« Ajouter mes cartes »).
    received.push({ cardId, date, source, eventId, isNew: stored ? stored === 'new' : q === 0 })
    qty.set(cardId, q + 1)
  }
  for (const ev of orderedEvents(packs, trades)) {
    if (ev.type === 'pack') {
      ev.pack.cardIds.forEach((id, i) => add(id, ev.date, 'pack', ev.pack.id, ev.pack.kinds?.[i]))
    } else {
      for (const id of ev.trade.gave) qty.set(id, Math.max(0, (qty.get(id) ?? 0) - 1))
      for (const id of ev.trade.got) add(id, ev.date, 'trade', ev.trade.id)
    }
    onEvent?.(ev, qty)
  }
  return { received, qty }
}

/** Les dernières cartes nouvelles reçues, de la plus récente à la plus ancienne. */
export function latestFinds(packs: Pack[], trades: Trade[], limit = 8): Received[] {
  return replay(packs, trades)
    .received.filter((r) => r.isNew)
    .reverse()
    .slice(0, limit)
}
