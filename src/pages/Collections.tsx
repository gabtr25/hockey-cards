import { useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { repo } from '../data/repository'
import { useRepoQuery } from '../hooks/useRepo'
import { Badge, ButtonLink, EmptyState, PageHeader } from '../components/ui'
import { Icon } from '../components/Icon'
import { ProgressBar } from '../components/cards'
import { formatOdds, isRareSection, isScarceSection, pctOf, summarizeSet, toHoldingMap, type SectionProgress, type SetSummary } from '../lib/collection'
import { daysBetween, formatDate, formatInt, formatMoney, formatPct, nbSeason } from '../lib/format'
import { packStats, type PackStats } from '../lib/stats'
import { latestFinds } from '../lib/history'
import { computeMilestones } from '../lib/milestones'
import { milestoneLabel } from '../components/milestoneLabel'
import type { Card, CardSet, Section } from '../data/repository'
import { FEATURED_PRESET_ID } from '../data/presets'
import { welcomeSetFor } from '../lib/quickEntry'
import { collectionsLayout, type SeasonGroup } from '../lib/seasons'
import { t } from '../i18n/fr'

const BACKUP_REMINDER_DAYS = 30

export function Collections() {
  const [params, setParams] = useSearchParams()
  const showArchived = params.get('archives') === '1'
  const data = useRepoQuery(
    async (r) => ({
      snap: await r.getSnapshot({ includeArchived: true }),
      openSeasons: (await r.getMeta<string[]>('openSeasons')) ?? [],
      lastBackupAt: await r.getMeta<string>('lastBackupAt'),
      packs: await r.listPacks(),
      trades: await r.listTrades(),
    }),
    [],
  )

  if (!data) return <p className="text-ink-2">{t.common.loading}</p>
  const { snap, openSeasons, lastBackupAt, packs, trades } = data
  const map = toHoldingMap(snap.holdings)
  const summarize = (s: CardSet) => summarizeSet(s, snap.sections, snap.cards, map)
  const layout = collectionsLayout(snap.sets)
  const milestones = computeMilestones({ ...snap, packs, trades })
  const toggleSeason = (season: string) =>
    void repo.setMeta(
      'openSeasons',
      openSeasons.includes(season) ? openSeasons.filter((x) => x !== season) : [...openSeasons, season],
    )
  const setArchivedView = (on: boolean) => setParams(on ? { archives: '1' } : {}, { replace: true })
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
          // La carte de bienvenue a déjà ces boutons.
          snap.sets.length > 0 &&
          !welcomeSet && (
            <>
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
            <p className="mt-1 text-ink-2">{t.welcome.hint(nbSeason(welcomeSet.name))}</p>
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
        <>
          {layout.current.length > 0 && (
            <section aria-labelledby="season-current">
              <h2 id="season-current" className="mb-3 flex items-baseline gap-3 text-[1.35rem] font-bold">
                {t.collections.currentSeason}{' '}
                {layout.season && <span className="font-display tabular text-[1.1rem] font-semibold text-ink-2">{nbSeason(layout.season)}</span>}
              </h2>
              <div className="grid gap-5 xl:grid-cols-2">
                {layout.current.map((set) => (
                  <SetCard
                    key={set.id}
                    summary={summarize(set)}
                    stats={packStats(set.id, packs, trades)}
                    pinnedOtherSeason={layout.pinnedIds.has(set.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {layout.others.length > 0 && (
            <section aria-labelledby="season-others" className="mt-8">
              <h2 id="season-others" className="mb-3 text-[1.35rem] font-bold">
                {t.collections.otherSeasons}
              </h2>
              <div className="flex flex-col gap-3">
                {layout.others.map((g) => (
                  <SeasonBlock
                    key={g.season}
                    group={g}
                    open={openSeasons.includes(g.season)}
                    onToggle={() => toggleSeason(g.season)}
                    summarize={summarize}
                  />
                ))}
              </div>
            </section>
          )}

          <p className="mt-4">
            <Link
              to="/sets/nouveau"
              className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-navy underline-offset-4 hover:underline"
            >
              <Icon name="plus" size={20} />
              {t.collections.newSet}
            </Link>
          </p>
        </>
      )}

      {snap.sets.length > 0 && (
        <div className={`mt-8 grid items-start gap-5 ${milestones.length ? 'xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : ''}`}>
          <LatestFinds
            finds={latestFinds(packs, trades, 8)}
            cards={snap.cards}
            sections={snap.sections}
            sets={snap.sets}
          />
          <Milestones milestones={milestones} />
        </div>
      )}

      {layout.archived.length > 0 &&
        (showArchived ? (
          <section aria-labelledby="sets-archived" className="card mt-8 p-5 md:p-6">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 id="sets-archived" className="text-xl font-bold">
                {t.collections.archivedTitle}
              </h2>
              <button type="button" className="font-semibold text-navy underline-offset-4 hover:underline" onClick={() => setArchivedView(false)}>
                {t.collections.hideArchived}
              </button>
            </div>
            <ul className="flex flex-col divide-y divide-line">
              {layout.archived.map((set) => (
                <SetRow key={set.id} summary={summarize(set)} canPin={false} />
              ))}
            </ul>
          </section>
        ) : (
          <p className="mt-8 text-center">
            <button type="button" className="text-[0.95rem] text-ink-2 underline underline-offset-4 hover:text-navy" onClick={() => setArchivedView(true)}>
              {t.collections.archivedLink(layout.archived.length)}
            </button>
          </p>
        ))}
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
                  {set && nbSeason(set.name)}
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

/** Bouton étoile : épingle le set avec la saison en cours (hors du lien, pour rester un vrai bouton). */
function PinButton({ set, className = '' }: { set: CardSet; className?: string }) {
  const label = set.pinned ? t.collections.unpin(set.name) : t.collections.pin(set.name)
  return (
    <button
      type="button"
      aria-pressed={!!set.pinned}
      aria-label={label}
      title={label}
      onClick={() => void repo.setSetPinned(set.id, !set.pinned)}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-gold-bg ${
        set.pinned ? 'text-gold-ink' : 'text-ink-2 hover:text-gold-ink'
      } ${className}`}
    >
      <Icon name="star" size={22} fill={set.pinned ? 'currentColor' : 'none'} />
    </button>
  )
}

function SeasonBlock({
  group,
  open,
  onToggle,
  summarize,
}: {
  group: SeasonGroup
  open: boolean
  onToggle: () => void
  summarize: (s: CardSet) => SetSummary
}) {
  const id = `season-${group.season || 'none'}`
  return (
    <div className="card overflow-hidden">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
          className="flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left hover:bg-navy-soft/60"
        >
          <Icon name={open ? 'chevronDown' : 'chevronRight'} size={20} className="shrink-0 text-ink-2" />
          <span className="font-display tabular text-[1.2rem] font-bold">{nbSeason(group.season) || t.collections.noSeason}</span>{' '}
          <span className="text-ink-2">{t.collections.seasonCount(group.sets.length)}</span>
        </button>
      </h3>
      {open && (
        <ul id={id} className="flex flex-col divide-y divide-line border-t border-line px-5">
          {group.sets.map((set) => (
            <SetRow key={set.id} summary={summarize(set)} />
          ))}
        </ul>
      )}
    </div>
  )
}

/** Ligne compacte : nom, X / Y et %, barre fine, doubles, étoile. Toute la ligne ouvre le set. */
function SetRow({ summary, canPin = true }: { summary: SetSummary; canPin?: boolean }) {
  const { set, overall } = summary
  return (
    <li className="relative -mx-2 grid min-h-14 rounded-lg px-2 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2 hover:bg-navy-soft/40 md:grid-cols-[minmax(0,1fr)_10rem_6.5rem_7rem_auto]">
      <Link
        to={`/sets/${set.id}`}
        className="min-w-0 truncate font-semibold after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-gold"
      >
        {nbSeason(set.name)}
      </Link>
      <span className="hidden md:block">
        <ProgressBar owned={overall.owned} total={overall.total} label={set.name} thin />
      </span>
      <span className="font-display tabular hidden text-right md:block">
        {t.collections.sectionLine(overall.owned, overall.total)} <span className="text-ink-2">· {formatPct(pctOf(overall))}</span>
      </span>
      <span className="tabular hidden text-right text-dbl-ink md:block">{t.collections.rowDoubles(overall.doubles)}</span>
      <span className="relative z-10 flex items-center justify-end gap-2">
        <span className="font-display tabular text-[0.95rem] text-ink-2 md:hidden">{formatPct(pctOf(overall))}</span>
        {canPin ? <PinButton set={set} /> : <span className="w-11" />}
      </span>
    </li>
  )
}

/** Sections repliées sous « Rares et autographes » : autographes, matériel et cotes de 1:100 ou plus rares. */
const isGrouped = (s: SectionProgress) => isScarceSection(s.section)

function SectionLines({ sections, id }: { sections: SectionProgress[]; id?: string }) {
  return (
    <ul id={id} className="flex flex-col gap-2.5">
      {sections.map((s) => (
        <li key={s.section.id} className="grid grid-cols-[minmax(0,1fr)_5rem_3.5rem] items-center gap-3 text-[0.95rem]">
          {/* Le nom peut être coupé, jamais la cote. */}
          <span className="flex min-w-0 text-ink">
            <span className="truncate" title={s.section.name}>
              {s.section.name}
            </span>
            {s.section.odds && <span className="shrink-0 whitespace-pre text-ink-2"> · {formatOdds(s.section.odds)}</span>}
          </span>
          <ProgressBar owned={s.owned} total={s.total} label={s.section.name} thin />
          <span className="tabular text-right whitespace-nowrap text-ink-2">{t.collections.sectionLine(s.owned, s.total)}</span>
        </li>
      ))}
    </ul>
  )
}

/** « Rares et autographes : X / Y » : une seule ligne, qu'on ouvre pour voir les sections. */
function RareGroup({ sections }: { sections: SectionProgress[] }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const owned = sections.reduce((n, s) => n + s.owned, 0)
  const total = sections.reduce((n, s) => n + s.total, 0)
  const label = t.collections.rareGroup(owned, total)
  return (
    <div className="relative z-10">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="-mx-2 grid min-h-11 w-[calc(100%+1rem)] grid-cols-[auto_minmax(2rem,1fr)_auto] items-center gap-3 rounded-lg px-2 text-left text-[0.95rem] hover:bg-navy-soft/60"
      >
        <span className="tabular font-semibold text-ink">{label}</span>
        <ProgressBar owned={owned} total={total} label={label} thin />
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={20} className="justify-self-end text-ink-2" />
      </button>
      <div id={id} hidden={!open} className="mt-1.5">
        {open && <SectionLines sections={sections} />}
      </div>
    </div>
  )
}

function SetCard({ summary, stats, pinnedOtherSeason = false }: { summary: SetSummary; stats: PackStats; pinnedOtherSeason?: boolean }) {
  const { set, overall, sections, base } = summary
  const pct = pctOf(overall)
  const listed = sections.filter((s) => s !== base && !isGrouped(s))
  const rare = sections.filter((s) => s !== base && isGrouped(s))
  return (
    // Le lien du titre couvre toute la carte; l'étoile et le groupe « rares » restent de vrais boutons au-dessus.
    <div className="card group relative flex h-full flex-col gap-5 p-6 transition-[border-color,box-shadow] hover:border-navy/50 hover:shadow-md">
      <PinButton set={set} className="absolute top-4 right-4 z-10" />
      <div className="flex items-start justify-between gap-4 pr-12">
        <div className="min-w-0">
          <h2 className="text-[1.5rem] leading-tight font-bold">
            <Link
              to={`/sets/${set.id}`}
              className="after:absolute after:inset-0 after:rounded-[16px] after:content-[''] focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-gold"
            >
              {nbSeason(set.name)}
            </Link>
          </h2>
          <p className="mt-0.5 text-ink-2">{nbSeason([set.brand, set.year].filter(Boolean).join(' · '))}</p>
          {pinnedOtherSeason && (
            <div className="mt-2">
              <Badge tone="gold">
                <Icon name="star" size={14} className="mr-1" fill="currentColor" />
                {t.collections.pinned}
              </Badge>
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

      {(listed.length > 0 || rare.length > 0) && (
        <div className="flex flex-col gap-2.5">
          {listed.length > 0 && <SectionLines sections={listed} />}
          {rare.length > 0 && <RareGroup sections={rare} />}
        </div>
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
    </div>
  )
}
