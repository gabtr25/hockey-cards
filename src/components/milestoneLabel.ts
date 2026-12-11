import type { Milestone } from '../lib/milestones'
import { nbSeason } from '../lib/format'
import { t } from '../i18n/fr'

/** Texte d'un jalon. */
export function milestoneLabel(m: Milestone): string {
  const s = t.milestones
  switch (m.kind) {
    case 'firstRare':
      return s.firstRare(m.card.player, m.card.number)
    case 'baseComplete':
      return s.baseComplete(nbSeason(m.set.name))
    case 'packs':
      return s.packs(m.count)
    case 'firstTradeCard':
      return s.firstTradeCard(m.card.player)
  }
}
