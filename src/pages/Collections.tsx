import { useState } from 'react'
import { Link } from 'react-router'
import { useRepoQuery } from '../hooks/useRepo'
import { Badge, ButtonLink, EmptyState, PageHeader, Toggle } from '../components/ui'
import { Icon } from '../components/Icon'
import { ProgressBar } from '../components/cards'
import { isRareSection, pctOf, summarizeSet, toHoldingMap, type SetSummary } from '../lib/collection'
import { daysBetween, formatDate, formatInt, formatMoney, formatPct } from '../lib/format'
import { packStats, type PackStats } from '../lib/stats'
import { latestFinds } from '../lib/history'
import { computeMilestones } from '../lib/milestones'
import { milestoneLabel } from '../components/milestoneLabel'
import type { Card, CardSet, Section } from '../data/repository'
import { FEATURED_PRESET_ID } from '../data/presets'
import { welcomeSetFor } from '../lib/quickEntry'
import { t } from '../i18n/fr'

const BACKUP_REMINDER_DAYS = 30

export function Collections() {
  const [showArchived, setShowArchived] = useState(false)
  const data = useRepoQuery(
    async (r) => ({
      snap: await r.getSnapshot({ includeArchived: true }),
      lastBackupAt: await r.getMeta<string>('lastBackupAt'),
      packs: await r.listPacks(),
      trades: await r.listTrades(),
    }),
    [],
  )

  if (!data) return <p className="text-ink-2">{t.common.loading}</p>
  const { snap, lastBackupAt, packs, trades } = data
  const map = toHoldingMap(snap.holdings)
  const summaries = snap.sets
    .filter((s) => showArchived || !s.archived)
    .map((s) => summarizeSet(s, snap.sections, snap.cards, map))
  const hasArchived = snap.sets.some((s) => s.archived)
  const ownsSomething = snap.holdings.some((h) => h.quantity > 0)

  const daysSinceBackup = lastBackupAt ? daysBetween(lastBackupAt) : null
  // Premier lancement (sets chargés, aucune carte) : on invite à entrer les cartes déjà en main,
  // dans le set vedette (Tim Hortons 2025-26). Le choix du set reste possible sur « Ajouter mes cartes ».
  const welcomeSet = ownsSomething ? undefined : welcomeSetFor(snap.sets, FEATURED_PRESET_ID)

  const showBackupReminder = ownsSomething && (daysSinceBackup === null || daysSinceBackup > BACKUP_REMINDER_DAYS)

  return (
    <>
      <PageHeader
        title={t.collections.title}
        subtitle={t.collections.subtitle}
        actions={
          snap.sets.length > 0 && (
            <>
              <ButtonLink to="/sets/nouveau" variant="secondary" size="lg" icon="plus">
                {t.collections.newSet}
              </ButtonLink>
              <ButtonLink to="/ajouter" variant="secondary" size="lg" icon="collection">
                {t.quick.action}
              </ButtonLink>
              <ButtonLink to="/paquet" variant="cta" size="lg" icon="pack">
                {t.collections.openPack}
              </ButtonLink>
            </>
          )
        }
      />

      {showBackupReminder && (
        <div className="card mb-6 flex flex-wrap items-center gap-4 border-gold/40 bg-gold-bg p-5">
          <Icon name="shield" size={28} className="text-gold-ink" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">{t.collections.backupReminderTitle}</h2>
            <p className="text-ink-2">{t.collections.backupReminderText(daysSinceBackup)}</p>
          </div>
          <ButtonLink to="/reglages" variant="primary" icon="download">
            {t.collections.backupReminderButton}
          </ButtonLink>
        </div>
      )}

      {welcomeSet && (
        <section className="card mb-6 flex flex-col gap-5 border-navy/25 bg-navy-soft p-6 md:flex-row md:items-center md:p-8">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white text-navy">
            <Icon name="collection" size={34} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink-2">{t.welcome.title}</p>
            <h2 className="text-[1.7rem] leading-tight font-bold">{t.welcome.text}</h2>
            <p className="mt-1 text-ink-2">{t.welcome.hint(welcomeSet.name)}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink to={`/ajouter?set=${welcomeSet.id}`} variant="cta" size="lg" icon="plus">
              {t.welcome.addCards}
            </ButtonLink>
            <ButtonLink to={`/paquet?set=${welcomeSet.id}`} variant="secondary" size="lg" icon="pack">
              {t.welcome.openPack}
            </ButtonLink>
          </div>
        </section>
      )}

      {snap.sets.length === 0 ? (
        <EmptyState
          icon="collection"
          title={t.collections.emptyTitle}
          text={t.collections.emptyText}
          action={
            <ButtonLink to="/sets/nouveau" variant="cta" size="lg" icon="plus">
              {t.collections.emptyAction}
            </ButtonLink>
          }
        />
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {summaries.map((s) => (
            <SetCard key={s.set.id} summary={s} stats={packStats(s.set.id, packs, trades)} />
          ))}
        </div>
      )}

      {snap.sets.length > 0 && (
        <div className="mt-8 grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <LatestFinds
            finds={latestFinds(packs, trades, 8)}
            cards={snap.cards}
            sections={snap.sections}
            sets={snap.sets}
          />
          <Milestones milestones={computeMilestones({ ...snap, packs, trades })} />
        </div>
      )}

      {hasArchived && (
        <div className="mt-6">
          <Toggle checked={showArchived} onChange={setShowArchived} label={t.collections.showArchived} />
        </div>
      )}
    </>
  )
}

function LatestFinds({
  finds,
  cards,
  sections,
  sets,
}: {
  finds: ReturnType<typeof latestFinds>
  cards: Card[]
  sections: Section[]
  sets: CardSet[]
}) {
  const f = t.finds
  const cardById = new Map(cards.map((c) => [c.id, c]))
  const sectionById = new Map(sections.map((s) => [s.id, s]))
  const setById = new Map(sets.map((s) => [s.id, s]))
  const rows = finds.flatMap((r) => {
    const card = cardById.get(r.cardId)
    return card ? [{ r, card, section: sectionById.get(card.sectionId), set: setById.get(card.setId) }] : []
  })
  return (
    <section className="card p-5 md:p-6">
      <h2 className="mb-3 flex items-center gap-2 text-xl font-bold">
        <Icon name="sparkle" className="text-owned" />
        {f.title}
      </h2>
      {rows.length === 0 ? (
        <p className="text-ink-2">{f.empty}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {rows.map(({ r, card, section, set }) => (
            <li key={`${r.eventId}-${r.cardId}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
              <span className="font-display tabular w-20 text-[1.1rem] font-bold">{card.number}</span>
              <span className="min-w-[10rem] flex-1">
                <span className="block font-semibold">
                  {card.player}{' '}
                  {section && isRareSection(section) && (
                    <Badge tone="gold">
                      <Icon name="star" size={14} className="mr-1" />
                      {t.status.rare}
                    </Badge>
                  )}
                </span>
                <span className="block text-[0.92rem] text-ink-2">
                  {set?.name}
                  {section && section.kind !== 'base' ? ` · ${section.name}` : ''}
                </span>
              </span>
              <span className="text-right text-[0.92rem] text-ink-2">
                <span className="block">{formatDate(r.date)}</span>
                <span className="block">{r.source === 'pack' ? f.fromPack : f.fromTrade}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Milestones({ milestones }: { milestones: ReturnType<typeof computeMilestones> }) {
  if (!milestones.length) return null
  return (
    <section className="card p-5 md:p-6">
      <h2 className="mb-3 flex items-center gap-2 text-xl font-bold">
        <Icon name="trophy" className="text-gold-ink" />
        {t.milestones.title}
      </h2>
      <ul className="flex flex-col gap-2">
        {milestones.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-gold/35 bg-gold-bg px-3.5 py-2">
            <Icon name="trophy" size={18} className="shrink-0 text-gold-ink" />
            <span className="min-w-0 flex-1 font-semibold text-gold-ink">{milestoneLabel(m)}</span>
            <span className="text-[0.88rem] text-ink-2">{m.date ? formatDate(m.date) : t.milestones.noDate}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function SetCard({ summary, stats }: { summary: SetSummary; stats: PackStats }) {
  const { set, overall, sections, base } = summary
  const pct = pctOf(overall)
  return (
    <Link
      to={`/sets/${set.id}`}
      className="card group flex flex-col gap-5 p-6 transition-[border-color,box-shadow] hover:border-navy/50 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[1.5rem] leading-tight font-bold">{set.name}</h2>
          <p className="mt-0.5 text-ink-2">{[set.brand, set.year].filter(Boolean).join(' · ')}</p>
          {set.archived && (
            <div className="mt-2">
              <Badge tone="neutral">{t.collections.archived}</Badge>
            </div>
          )}
        </div>
        <div className="shrink-0 text-right">
          <div className="font-display tabular text-[2.4rem] leading-none font-bold text-navy">{formatPct(pct)}</div>
          <div className="text-sm text-ink-2">{t.collections.overall}</div>
        </div>
      </div>

      {base && (
        <div>
          <p className="font-display tabular mb-2 text-[1.15rem] font-semibold">
            {t.collections.baseProgress(base.section.name, base.owned, base.total)}
          </p>
          <ProgressBar owned={base.owned} total={base.total} label={base.section.name} />
        </div>
      )}

      {sections.filter((s) => s !== base).length > 0 && (
        <ul className="flex flex-col gap-2.5">
          {sections
            .filter((s) => s !== base)
            .map((s) => (
              <li key={s.section.id} className="grid grid-cols-[minmax(0,1fr)_7rem_4.5rem] items-center gap-3 text-[0.95rem]">
                <span className="truncate text-ink">
                  {s.section.name}
                  {s.section.odds && <span className="text-ink-2"> · {s.section.odds}</span>}
                </span>
                <ProgressBar owned={s.owned} total={s.total} label={s.section.name} thin />
                <span className="tabular text-right text-ink-2">{t.collections.sectionLine(s.owned, s.total)}</span>
              </li>
            ))}
        </ul>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-4">
        <span>
          <span className="text-ink-2">{t.collections.doubles} : </span>
          <span className="font-display tabular font-bold text-dbl-ink">{formatInt(overall.doubles)}</span>
        </span>
        {stats.packs > 0 && (
          <span className="text-ink-2">
            {t.stats.summaryPacks(stats.packs)} · {t.stats.summaryNew(formatPct(stats.pctNew))}
          </span>
        )}
        <span>
          <span className="text-ink-2">{t.collections.value} : </span>
          <span className="font-display tabular font-bold">
            {overall.value > 0 ? formatMoney(overall.value) : t.collections.noValue}
          </span>
        </span>
        <span className="ml-auto inline-flex items-center gap-1 font-semibold text-navy group-hover:underline">
          {t.collections.open}
          <Icon name="chevronRight" size={20} />
        </span>
      </div>
    </Link>
  )
}
