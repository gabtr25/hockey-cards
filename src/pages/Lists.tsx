import { useSearchParams } from 'react-router'
import { repo, type Card, type Section } from '../data/repository'
import { FEATURED_PRESET_ID } from '../data/presets'
import { useRepoQuery } from '../hooks/useRepo'
import { Badge, Button, EmptyState, PageHeader, Segmented } from '../components/ui'
import { SectionMeta } from '../components/cards'
import { Collapsible } from '../components/Collapsible'
import { SetSelect } from '../components/SetSelect'
import { ALL_SETS, resolveListSet, toggleCollapsed, type ListsTab, type ListsTabView, type ListsView } from '../lib/listsView'
import {
  DEFAULT_MISSING_SCOPE,
  groupBy,
  hasRareOdds,
  inMissingScope,
  MISSING_SCOPES,
  parseMissingScope,
  sortByCommonness,
  sortCards,
  toHoldingMap,
  type MissingScope,
} from '../lib/collection'
import { nbSeason } from '../lib/format'
import { t } from '../i18n/fr'

type Tab = ListsTab

export function Lists() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('onglet') === 'manquantes' ? 'manquantes' : 'doubles'
  // Les doubles sont toujours toutes montrées.
  const scope: MissingScope = tab === 'manquantes' ? parseMissingScope(params.get('portee')) : 'tout'
  const data = useRepoQuery(
    async (r) => ({ snap: await r.getSnapshot(), view: (await r.getMeta<ListsView>('listsView')) ?? {} }),
    [],
  )
  const l = t.lists

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }

  const setScope = (s: MissingScope) => update({ portee: s === DEFAULT_MISSING_SCOPE ? '' : s })

  if (!data) return <p className="text-ink-2">{t.common.loading}</p>
  const { snap, view } = data
  const tabView: ListsTabView = view[tab] ?? {}
  const saveTabView = (next: ListsTabView) => void repo.setMeta('listsView', { ...view, [tab]: next })
  // Set choisi : dernier choix de cet onglet, sinon le set vedette ou la saison la plus récente.
  const setFilter = resolveListSet(snap.sets, tabView.set, FEATURED_PRESET_ID)
  const collapsed = new Set(tabView.collapsed ?? [])
  const toggle = (id: string) => saveTabView(toggleCollapsed(tabView, id))

  const map = toHoldingMap(snap.holdings)
  const qty = (id: string) => map.get(id)?.quantity ?? 0
  const sets = snap.sets.filter((s) => !setFilter || s.id === setFilter)
  const cardsBySection = groupBy(snap.cards, (c) => c.sectionId)

  /** Pour chaque set : sections (dans l'ordre voulu) avec leurs cartes retenues. */
  const groups = sets
    .map((set) => {
      const secs = snap.sections.filter((s) => s.setId === set.id)
      const ordered = tab === 'manquantes' ? sortByCommonness(secs) : [...secs].sort((a, b) => a.order - b.order)
      const sections = ordered
        .map((section) => ({
          section,
          cards: sortCards(
            (cardsBySection.get(section.id) ?? []).filter((c) => (tab === 'doubles' ? qty(c.id) >= 2 : qty(c.id) === 0)),
          ),
        }))
        .filter((g) => g.cards.length > 0)
      const hidden = sections.filter((g) => !inMissingScope(g.section, scope))
      const hiddenRare = hidden.filter((g) => hasRareOdds(g.section)).reduce((n, g) => n + g.cards.length, 0)
      return { set, sections: sections.filter((g) => inMissingScope(g.section, scope)), hiddenRare }
    })
    // Un set dont il ne manque que des rares reste affiché, avec sa ligne « non affichées ».
    .filter((g) => g.sections.length > 0 || g.hiddenRare > 0)

  const allCards = groups.flatMap((g) => g.sections.flatMap((s) => s.cards))
  const hiddenRare = groups.reduce((n, g) => n + g.hiddenRare, 0)
  // Rien à montrer dans cette portée, mais il manque des cartes ailleurs : ne pas dire « sets complets ».
  const missingElsewhere =
    tab === 'manquantes' &&
    scope !== 'tout' &&
    snap.cards.some((c) => qty(c.id) === 0 && sets.some((s) => s.id === c.setId))
  const extras = allCards.reduce((sum, c) => sum + Math.max(0, qty(c.id) - 1), 0)
  // Tout ouvrir / tout fermer : « fermer » replie les sections, les sets restent ouverts (comptes visibles).
  const shownIds = groups.flatMap((g) => [g.set.id, ...g.sections.map((s) => s.section.id)])
  const anyCollapsed = shownIds.some((id) => collapsed.has(id))
  const toggleAll = () =>
    saveTabView({
      ...tabView,
      collapsed: anyCollapsed
        ? [...collapsed].filter((id) => !shownIds.includes(id))
        : [...new Set([...collapsed, ...groups.flatMap((g) => g.sections.map((s) => s.section.id))])],
    })

  return (
    <>
      <PageHeader
        title={l.title}
        subtitle={l.subtitle}
        actions={
          <Button variant="secondary" size="lg" icon="print" className="no-print" onClick={() => window.print()}>
            {t.common.print}
          </Button>
        }
      />

      <div className="no-print mb-5 flex flex-wrap items-end justify-between gap-4">
        <div role="tablist" aria-label={l.title} className="inline-flex gap-1 rounded-2xl border border-line bg-white p-1">
          {(['doubles', 'manquantes'] as Tab[]).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => update({ onglet: k === 'doubles' ? '' : k })}
              className={`min-h-12 rounded-xl px-5 text-[1.05rem] font-semibold transition-colors ${
                tab === k ? 'bg-navy text-white' : 'text-ink-2 hover:bg-page'
              }`}
            >
              {k === 'doubles' ? l.tabDoubles : l.tabMissing}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-4">
          {tab === 'manquantes' && (
            <Segmented
              label={l.scopeLabel}
              name="portee"
              value={scope}
              options={MISSING_SCOPES.map((s) => ({ value: s, label: l.scopes[s] }))}
              onChange={setScope}
            />
          )}
          {snap.sets.length > 1 && (
            <label className="flex items-center gap-2">
              <span className="font-semibold text-ink-2">{l.filterSet}</span>
              <SetSelect
                sets={snap.sets}
                value={setFilter}
                className="input w-auto max-w-[20rem]"
                allLabel={l.allSets}
                onChange={(id) => saveTabView({ ...tabView, set: id || ALL_SETS })}
              />
            </label>
          )}
          {groups.length > 0 && (
            <Button variant="ghost" className="whitespace-nowrap" icon={anyCollapsed ? 'chevronDown' : 'chevronUp'} onClick={toggleAll}>
              {anyCollapsed ? t.checklist.expandAll : t.checklist.collapseAll}
            </Button>
          )}
        </div>
      </div>

      <h2 className="mb-1 text-[1.4rem] font-bold">
        {tab === 'doubles' ? (
          l.tabDoubles
        ) : (
          <>
            <span className="print:hidden">{l.tabMissing}</span>
            <span className="hidden print:inline">{l.scopeTitles[scope]}</span>
          </>
        )}
      </h2>
      <p className="mb-5 font-semibold text-ink-2">
        {tab === 'doubles' ? l.doublesCount(allCards.length, extras) : l.missingCount(allCards.length)}
        {hiddenRare > 0 && ` · ${l.rareHidden(hiddenRare)}`}
        {tab === 'manquantes' && allCards.length > 0 && <span className="font-normal"> · {l.missingOrder}</span>}
      </p>

      {groups.length === 0 ? (
        <EmptyState icon={tab === 'doubles' || missingElsewhere ? 'list' : 'check'} text={tab === 'doubles' ? l.emptyDoubles : missingElsewhere ? l.emptyScope(l.scopes[scope]) : l.emptyMissing} />
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map(({ set, sections, hiddenRare: rare }) => (
            <Collapsible
              key={set.id}
              variant="navy"
              heading="h3"
              printCollapsed
              panelId={`liste-${set.id}`}
              collapsed={collapsed.has(set.id)}
              onToggle={() => toggle(set.id)}
              title={
                <>
                  {nbSeason(set.name)}
                  {set.year && !set.name.includes(set.year) && <span className="font-normal text-on-navy"> · {nbSeason(set.year)}</span>}
                </>
              }
              aside={<span className="font-semibold text-on-navy">{t.common.cards(sections.reduce((n, g) => n + g.cards.length, 0))}</span>}
            >
              {sections.map(({ section, cards }) => (
                <SectionBlock
                  key={section.id}
                  section={section}
                  cards={cards}
                  qty={qty}
                  tab={tab}
                  collapsed={collapsed.has(section.id)}
                  onToggle={() => toggle(section.id)}
                />
              ))}
              {rare > 0 && (
                <p className="flex flex-wrap items-center gap-x-3 px-5 py-2 text-ink-2">
                  {l.rareHiddenRow(rare)}
                  <button
                    type="button"
                    className="no-print min-h-11 font-semibold text-navy underline-offset-4 hover:underline"
                    onClick={() => setScope('tout')}
                  >
                    {l.rareShow}
                  </button>
                </p>
              )}
            </Collapsible>
          ))}
        </div>
      )}
    </>
  )
}

function SectionBlock({
  section,
  cards,
  qty,
  tab,
  collapsed,
  onToggle,
}: {
  section: Section
  cards: Card[]
  qty: (id: string) => number
  tab: Tab
  collapsed: boolean
  onToggle: () => void
}) {
  return (
    <Collapsible
      variant="nested"
      heading="h4"
      printCollapsed
      panelId={`liste-${section.id}`}
      collapsed={collapsed}
      onToggle={onToggle}
      title={section.name}
      meta={<SectionMeta section={section} />}
      aside={<span className="text-ink-2">{t.common.cards(cards.length)}</span>}
    >
      <ul className="grid grid-cols-1 md:grid-cols-2">
        {cards.map((c) => (
          <li key={c.id} className="flex min-h-12 items-center gap-4 border-b border-line/60 px-5 py-2 last:border-b-0 md:odd:border-r md:[&:nth-child(odd):nth-last-child(2)]:border-b-0">
            <span className="font-display tabular min-w-16 shrink-0 whitespace-nowrap text-[1.1rem] font-bold">{c.number}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{c.player}</span>
              {(c.team || c.details) && (
                <span className="block truncate text-[0.9rem] text-ink-2">{[c.team, c.details].filter(Boolean).join(' · ')}</span>
              )}
            </span>
            {tab === 'doubles' && qty(c.id) - 1 >= 2 && <Badge tone="double">{t.lists.extras(qty(c.id) - 1)}</Badge>}
          </li>
        ))}
      </ul>
    </Collapsible>
  )
}
