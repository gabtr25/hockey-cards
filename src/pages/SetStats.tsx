import { useMemo } from 'react'
import type { SetContent } from '../data/repository'
import { useRepoQuery } from '../hooks/useRepo'
import { Badge, ButtonLink, Card as Panel, EmptyState, Stat } from '../components/ui'
import { InfoToggle } from '../components/InfoToggle'
import { formatOdds, progressOf, toHoldingMap } from '../lib/collection'
import { insertLuck, LUCKY_RATIO, packStats, remainingPacks, UNLUCKY_RATIO, type Luck } from '../lib/stats'
import { formatDec, formatInt, formatPct } from '../lib/format'
import { t } from '../i18n/fr'

const luckTone: Record<Luck, 'owned' | 'neutral' | 'missing'> = { lucky: 'owned', average: 'neutral', unlucky: 'missing' }

/** Onglet « Statistiques » d'un set. */
export function SetStats({ content }: { content: SetContent }) {
  const s = t.stats
  const history = useRepoQuery(async (r) => ({ packs: await r.listPacks(), trades: await r.listTrades() }), [])
  const map = useMemo(() => toHoldingMap(content.holdings), [content])

  if (!history) return <p className="text-ink-2">{t.common.loading}</p>
  const { packs, trades } = history
  const setId = content.set.id
  const ps = packStats(setId, packs, trades)
  const doubles = progressOf(content.cards, map)
  const luck = insertLuck(content.sections, content.cards, packs)
  const baseSection = content.sections.find((x) => x.kind === 'base')
  const remaining = baseSection
    ? remainingPacks(baseSection, content.cards, (id) => map.get(id)?.quantity ?? 0, packs)
    : undefined

  const doublesStat = (
    <Stat
      label={s.doublesOnHand}
      value={<span className="tabular text-dbl-ink">{formatInt(doubles.doubles)}</span>}
      hint={s.doublesOnHandHint}
    />
  )
  const remainingPanel = remaining && (
    <Panel>
      <div className="flex flex-wrap items-center gap-x-2">
        <h2 className="text-xl font-bold">{s.remainingTitle}</h2>
        <InfoToggle label={s.remainingInfoLabel}>{s.remainingInfo}</InfoToggle>
      </div>
      <p className="font-display tabular mt-1 text-[2.2rem] leading-tight font-bold text-navy">
        {s.remainingValue(formatInt(remaining.rounded))}
      </p>
      <p className="mt-1 text-ink-2">
        {s.remainingHint(remaining.missing, baseSection!.name, formatDec(remaining.basePerPack))}
      </p>
      <p className="mt-3 font-semibold text-owned">{s.remainingTrades}</p>
    </Panel>
  )

  if (ps.packs === 0)
    return (
      <div className="flex flex-col gap-6">
        <EmptyState
          icon="pack"
          text={s.noPacks}
          action={
            <ButtonLink to={`/paquet?set=${setId}`} variant="cta" size="lg" icon="pack">
              {t.pack.title}
            </ButtonLink>
          }
        />
        <div className={`grid gap-6 ${remaining ? 'md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]' : ''}`}>
          {doublesStat}
          {remainingPanel}
        </div>
      </div>
    )

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Stat label={s.packsTitle} value={<span className="tabular">{formatInt(ps.packs)}</span>} />
        <Stat
          label={s.cardsOpened}
          value={<span className="tabular">{formatInt(ps.cardsOpened)}</span>}
          hint={s.cardsOpenedHint(ps.packs)}
        />
        <Stat
          label={s.newVsDouble}
          value={<span className="tabular text-owned">{ps.cardsOpened ? formatPct(ps.pctNew) : '—'}</span>}
          hint={
            ps.cardsOpened ? (
              <span className="flex flex-col gap-2">
                <span className="flex h-3 overflow-hidden rounded-full bg-dbl/70" aria-hidden="true">
                  <span className="h-full bg-owned" style={{ width: `${ps.pctNew}%` }} />
                </span>
                <span>{s.newVsDoubleHint(formatPct(ps.pctNew), formatPct(ps.pctDouble))}</span>
                <span>{s.newVsDoubleSource}</span>
              </span>
            ) : undefined
          }
        />
        {doublesStat}
      </div>

      {remainingPanel}

      <Panel>
        <div className="flex flex-wrap items-center gap-x-2">
          <h2 className="text-xl font-bold">{s.luckTitle}</h2>
          <InfoToggle label={s.luckInfoLabel}>
            {s.luckInfo(formatDec(LUCKY_RATIO, 2), formatDec(UNLUCKY_RATIO, 2))}
          </InfoToggle>
        </div>
        {luck.length === 0 ? (
          <p className="mt-2 text-ink-2">{s.luckEmpty}</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-line">
            {luck.map((l) => (
              <li key={l.section.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="min-w-[12rem] flex-1 font-semibold">
                  {l.section.name} <span className="font-normal text-ink-2">· {formatOdds(l.section.odds ?? '')}</span>
                </span>
                <span className="tabular text-ink-2">{s.luckPulled(l.pulled, formatDec(l.expected))}</span>
                <Badge tone={luckTone[l.luck]}>{s.luck[l.luck]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
