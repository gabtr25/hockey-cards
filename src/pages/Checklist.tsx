import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { repo, type Card, type Holding, type Section } from '../data/repository'
import { useRepoQuery } from '../hooks/useRepo'
import { Button, ButtonLink, PageHeader, Stat } from '../components/ui'
import { Icon } from '../components/Icon'
import { ProgressBar, QtyControl, SectionMeta, StatusChip } from '../components/cards'
import { fold, matchesQuery, normalizeNumber } from '../lib/cardNumber'
import { pctOf, progressOf, sortCards, summarizeSet, toHoldingMap } from '../lib/collection'
import { formatInt, formatMoney, formatPct, moneyInput, nbSeason, parseMoney } from '../lib/format'
import { t } from '../i18n/fr'
import { SetStats } from './SetStats'
import { PrintMenu } from '../components/PrintMenu'
import { SetSelect } from '../components/SetSelect'

type Filter = 'all' | 'missing' | 'owned' | 'doubles'
type Sort = 'number' | 'player'

/** Colonnes de la liste (xl+), partagées par l'en-tête et les lignes pour rester alignées. */
const ROW_GRID =
  'xl:grid xl:grid-cols-[5.5rem_minmax(0,1fr)_7rem_7.25rem_7.5rem_6rem_2.25rem] xl:gap-x-3 min-[90rem]:grid-cols-[5.5rem_minmax(0,1fr)_10rem_8rem_8.5rem_7.5rem_2.25rem]'

const JUMP_RESET_MS = 1400

const isTypingTarget = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)

function passes(filter: Filter, q: number) {
  if (filter === 'missing') return q === 0
  if (filter === 'owned') return q >= 1
  if (filter === 'doubles') return q >= 2
  return true
}

export function Checklist() {
  const { id = '' } = useParams()
  const content = useRepoQuery((r) => r.getSetContent(id), [id])
  const allSets = useRepoQuery((r) => r.listSets({ includeArchived: true }), [])
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const tab: 'list' | 'stats' = params.get('vue') === 'stats' ? 'stats' : 'list'

  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('number')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [openNote, setOpenNote] = useState<string | null>(null)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [jump, setJump] = useState<{ q: string; found: boolean } | null>(null)
  const jumpTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const listRef = useRef<HTMLDivElement>(null)

  const map = useMemo(() => toHoldingMap(content?.holdings ?? []), [content])
  const qty = useCallback((cardId: string) => map.get(cardId)?.quantity ?? 0, [map])

  /** Sections avec leurs cartes visibles (filtre + recherche + tri). */
  const groups = useMemo(() => {
    if (!content) return []
    return content.sections.map((section) => {
      const all = content.cards.filter((c) => c.sectionId === section.id)
      let visible = all.filter((c) => passes(filter, qty(c.id)) && matchesQuery(c, query))
      visible =
        sort === 'number'
          ? sortCards(visible)
          : [...visible].sort((a, b) => fold(a.player).localeCompare(fold(b.player), 'fr-CA'))
      return { section, all, visible, progress: progressOf(all, map) }
    })
  }, [content, filter, query, sort, map, qty])

  /** Cartes affichées, dans l'ordre de l'écran (pour les flèches). */
  const visibleOrder = useMemo(
    () => groups.flatMap((g) => (collapsed.has(g.section.id) ? [] : g.visible.map((c) => c.id))),
    [groups, collapsed],
  )

  // Donne le focus à la ligne demandée une fois affichée.
  // Une seule fois par demande : une modification des données ne doit pas ramener l'écran sur cette carte.
  const focusDone = useRef<string | null>(null)
  useEffect(() => {
    if (!focusId || focusDone.current === focusId) return
    const el = listRef.current?.querySelector<HTMLElement>(`[data-card-id="${focusId}"]`)
    if (el) {
      el.focus({ preventScroll: true })
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      focusDone.current = focusId
    }
  }, [focusId, groups, collapsed])

  const adjust = useCallback((cardId: string, delta: number) => void repo.adjustQuantity(cardId, delta), [])

  /** Saute à la carte dont le numéro correspond le mieux à ce qui a été tapé. */
  const jumpTo = useCallback(
    (raw: string) => {
      if (!content) return
      const key = normalizeNumber(raw)
      const sorted = sortCards(content.cards)
      const target =
        sorted.find((c) => normalizeNumber(c.number) === key) ?? sorted.find((c) => normalizeNumber(c.number).startsWith(key))
      setJump({ q: raw, found: !!target })
      if (!target) return
      const shown = visibleOrder.includes(target.id)
      if (!shown) {
        // La carte est cachée par un filtre ou une section fermée : on la rend visible.
        if (!passes(filter, qty(target.id)) || !matchesQuery(target, query)) {
          setFilter('all')
          setQuery('')
        }
        setCollapsed((s) => {
          const n = new Set(s)
          n.delete(target.sectionId)
          return n
        })
      }
      focusDone.current = null
      setFocusId(null)
      requestAnimationFrame(() => setFocusId(target.id))
    },
    [content, visibleOrder, filter, query, qty],
  )

  // Clavier global : taper un numéro n'importe où (hors champ de saisie) pour y sauter.
  useEffect(() => {
    if (tab !== 'list') return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return
      if (document.querySelector('dialog[open]')) return
      if (e.key.length === 1 && /[0-9a-zA-Z-]/.test(e.key)) {
        e.preventDefault()
        setJump((cur) => {
          const q = (cur ? cur.q : '') + e.key.toUpperCase()
          queueMicrotask(() => jumpTo(q))
          return { q, found: true }
        })
        clearTimeout(jumpTimer.current)
        jumpTimer.current = setTimeout(() => setJump(null), JUMP_RESET_MS)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [jumpTo, tab])

  useEffect(() => () => clearTimeout(jumpTimer.current), [])

  /** Clavier sur une ligne : + / − ajustent, flèches pour se déplacer. */
  const onRowKey = (e: KeyboardEvent<HTMLLIElement>, cardId: string) => {
    if (isTypingTarget(e.target)) return
    if (e.key === '+' || e.key === '=') {
      e.preventDefault()
      e.stopPropagation()
      adjust(cardId, 1)
    } else if (e.key === '-' || e.key === '_') {
      // « - » sert aussi dans les numéros (AI-5) : seulement si aucun numéro n'est en cours de saisie.
      if (jump) return
      e.preventDefault()
      e.nativeEvent.stopImmediatePropagation()
      adjust(cardId, -1)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const i = visibleOrder.indexOf(cardId)
      const next = visibleOrder[i + (e.key === 'ArrowDown' ? 1 : -1)]
      if (next) setFocusId(next)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      setOpenNote((cur) => (cur === cardId ? null : cardId))
    }
  }

  if (content === undefined) return <p className="text-ink-2">{t.common.loading}</p>
  if (!content) return <p className="text-ink-2">{t.common.notFound}</p>

  const summary = summarizeSet(content.set, content.sections, content.cards, map)
  const { overall, base } = summary
  const counts: Record<Filter, number> = {
    all: content.cards.length,
    missing: content.cards.filter((c) => qty(c.id) === 0).length,
    owned: overall.owned,
    doubles: overall.doubleCards,
  }
  const anyVisible = groups.some((g) => g.visible.length > 0)
  const c = t.checklist

  return (
    <>
      <PageHeader
        title={nbSeason(content.set.name)}
        subtitle={nbSeason([content.set.brand, content.set.year].filter(Boolean).join(' · '))}
        back="/"
        extra={
          allSets && allSets.filter((s) => !s.archived).length > 1 ? (
            <label className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-ink-2">{t.setSwitcher.label}</span>
              <SetSelect
                sets={allSets}
                value={id}
                className="input min-h-11 w-auto max-w-full py-1.5"
                // Garde l'onglet en cours (Liste ou Statistiques).
                onChange={(next) => navigate(`/sets/${next}${tab === 'stats' ? '?vue=stats' : ''}`)}
              />
            </label>
          ) : undefined
        }
        actions={
          <>
            <ButtonLink to={`/sets/${id}/modifier`} variant="secondary" icon="edit">
              {c.editSet}
            </ButtonLink>
            <PrintMenu setId={id} />
            <ButtonLink to={`/ajouter?set=${id}`} variant="secondary" size="lg" icon="plus">
              {t.quick.action}
            </ButtonLink>
            <ButtonLink to={`/paquet?set=${id}`} variant="cta" size="lg" icon="pack">
              {c.openPack}
            </ButtonLink>
          </>
        }
      />

      <nav aria-label={t.setTabs.label} className="mb-6 flex gap-1 border-b border-line">
        {(['list', 'stats'] as const).map((v) => (
          <Link
            key={v}
            to={v === 'list' ? `/sets/${id}` : `/sets/${id}?vue=stats`}
            replace
            aria-current={tab === v ? 'page' : undefined}
            className={`-mb-px inline-flex min-h-12 items-center gap-2 border-b-3 px-5 font-semibold ${
              tab === v ? 'border-red text-navy' : 'border-transparent text-ink-2 hover:text-navy'
            }`}
          >
            <Icon name={v === 'list' ? 'list' : 'chart'} />
            {t.setTabs[v]}
          </Link>
        ))}
      </nav>

      {tab === 'stats' ? (
        <SetStats content={content} />
      ) : (
      <>
      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Stat
          label={c.progress}
          value={<span className="tabular">{formatPct(pctOf(overall))}</span>}
          hint={
            <span className="flex flex-col gap-2">
              <ProgressBar owned={overall.owned} total={overall.total} label={c.progress} />
              <span className="tabular">
                {base ? `${base.section.name} ${base.owned} / ${base.total} · ` : ''}
                {c.progressHint(overall.owned, overall.total)}
              </span>
            </span>
          }
        />
        <Stat
          label={c.doubles}
          value={<span className="tabular text-dbl-ink">{formatInt(overall.doubles)}</span>}
          hint={c.doublesHint(overall.doubleCards)}
        />
        <Stat
          label={c.value}
          value={<span className="tabular">{overall.value > 0 ? formatMoney(overall.value) : '—'}</span>}
          hint={c.valueHint}
        />
      </div>

      {/* Barre de filtres */}
      <div className="sticky top-0 z-20 -mx-4 mb-4 flex flex-wrap items-center gap-3 border-b border-line bg-page/95 px-4 py-3 backdrop-blur md:-mx-2 md:px-2 xl:flex-nowrap xl:gap-2">
        <fieldset className="xl:shrink-0">
          <legend className="sr-only">{c.filterLabel}</legend>
          <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-line bg-white p-1 xl:flex-nowrap">
            {(['all', 'missing', 'owned', 'doubles'] as Filter[]).map((f) => (
              <label
                key={f}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 font-semibold transition-colors xl:gap-1.5 xl:px-2 xl:text-[0.95rem] min-[90rem]:px-2.5 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-gold ${
                  filter === f ? 'bg-navy text-white' : 'text-ink-2 hover:bg-page'
                }`}
              >
                <input type="radio" name="filter" className="sr-only" checked={filter === f} onChange={() => setFilter(f)} />
                {c.filters[f]}
                <span className={`tabular text-[0.85rem] xl:hidden min-[90rem]:inline ${filter === f ? 'text-white/80' : 'text-ink-2/80'}`}>{counts[f]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="relative min-w-[12rem] flex-1">
          <span className="sr-only">{c.searchLabel}</span>
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-2" />
          <input
            type="search"
            className="input pl-11"
            placeholder={c.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>

        <label className="ml-auto flex items-center gap-2 xl:shrink-0">
          <span className="font-semibold whitespace-nowrap text-ink-2 xl:sr-only min-[100rem]:not-sr-only">{c.sortLabel}</span>
          <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="number">{c.sortNumber}</option>
            <option value="player">{c.sortPlayer}</option>
          </select>
        </label>

        <Button
          variant="ghost"
          className="whitespace-nowrap xl:shrink-0 xl:px-2"
          icon={collapsed.size ? 'chevronDown' : 'chevronUp'}
          onClick={() => setCollapsed(collapsed.size ? new Set() : new Set(content.sections.map((s) => s.id)))}
        >
          {collapsed.size ? c.expandAll : c.collapseAll}
        </Button>
      </div>

      <p className="mb-4 flex items-center gap-2 text-[0.95rem] text-ink-2">
        <Icon name="keyboard" className="shrink-0" />
        {c.keyboardHint}
      </p>

      <div ref={listRef} className="flex flex-col gap-4">
        {!anyVisible && (
          <div className="card flex flex-col items-center gap-4 p-10 text-center">
            <p className="text-ink-2">{c.noResults}</p>
            <Button
              variant="secondary"
              onClick={() => {
                setFilter('all')
                setQuery('')
              }}
            >
              {c.clearFilters}
            </Button>
          </div>
        )}
        {groups.map(({ section, visible, progress }) =>
          visible.length === 0 ? null : (
            <SectionGroup
              key={section.id}
              section={section}
              owned={progress.owned}
              total={progress.total}
              collapsed={collapsed.has(section.id)}
              onToggle={() =>
                setCollapsed((s) => {
                  const n = new Set(s)
                  if (n.has(section.id)) n.delete(section.id)
                  else n.add(section.id)
                  return n
                })
              }
            >
              {visible.map((card) => (
                <CardRow
                  key={card.id}
                  card={card}
                  holding={map.get(card.id)}
                  noteOpen={openNote === card.id}
                  onToggleNote={() => setOpenNote((cur) => (cur === card.id ? null : card.id))}
                  onAdjust={(d) => adjust(card.id, d)}
                  onKeyDown={(e) => onRowKey(e, card.id)}
                />
              ))}
            </SectionGroup>
          ),
        )}
      </div>

      {jump && (
        <div
          role="status"
          className={`fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-2xl px-5 py-3 font-semibold text-white shadow-lg md:bottom-8 ${
            jump.found ? 'bg-navy' : 'bg-danger'
          }`}
        >
          {jump.found ? c.jumpTo(jump.q) : c.jumpNotFound(jump.q)}
        </div>
      )}
      </>
      )}
    </>
  )
}

function SectionGroup({
  section,
  owned,
  total,
  collapsed,
  onToggle,
  children,
}: {
  section: Section
  owned: number
  total: number
  collapsed: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const panelId = `section-${section.id}`
  return (
    <section className="card overflow-hidden">
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-controls={panelId}
          className="flex min-h-16 w-full flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-left hover:bg-page/70"
        >
          <Icon name={collapsed ? 'chevronRight' : 'chevronDown'} className="shrink-0 text-navy" />
          <span className="text-[1.25rem] font-bold">{section.name}</span>
          <SectionMeta section={section} />
          <span className="ml-auto flex items-center gap-3">
            <span className="hidden w-40 sm:block">
              <ProgressBar owned={owned} total={total} label={section.name} thin />
            </span>
            <span className="font-display tabular text-[1.1rem] font-semibold">
              {owned} / {total}
            </span>
          </span>
        </button>
      </h2>
      {!collapsed && (
        <div id={panelId}>
          <div className={`hidden items-center border-y border-l-3 border-y-line border-l-transparent bg-page/60 px-5 py-2 text-[0.85rem] font-semibold text-ink-2 ${ROW_GRID}`}>
            <span>{t.checklist.colNumber}</span>
            <span>{t.checklist.colPlayer}</span>
            <span>{t.checklist.colTeam}</span>
            <span>{t.checklist.colStatus}</span>
            <span className="text-center">{t.checklist.colQty}</span>
            <span>{t.checklist.colValue}</span>
            <span className="sr-only">{t.checklist.noteLabel}</span>
          </div>
          <ul>{children}</ul>
        </div>
      )}
    </section>
  )
}

function CardRow({
  card,
  holding,
  noteOpen,
  onToggleNote,
  onAdjust,
  onKeyDown,
}: {
  card: Card
  holding: Holding | undefined
  noteOpen: boolean
  onToggleNote: () => void
  onAdjust: (delta: number) => void
  onKeyDown: (e: KeyboardEvent<HTMLLIElement>) => void
}) {
  const q = holding?.quantity ?? 0
  const c = t.checklist
  return (
    <li
      data-card-id={card.id}
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label={`${card.number} ${card.player}. ${c.qtyLabel(card.number, q)}`}
      className={`group border-b border-l-3 border-b-line/70 px-5 py-1.5 last:border-b-0 ${
        q >= 2 ? 'border-l-dbl' : q === 1 ? 'border-l-owned' : 'border-l-transparent'
      } focus:outline-none focus-visible:bg-gold-bg/50 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-gold`}
    >
      <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${ROW_GRID}`}>
        <span className={`font-display tabular w-20 whitespace-nowrap text-[1.15rem] font-bold xl:w-auto ${q ? 'text-ink' : 'text-ink-2'}`}>
          {card.number}
        </span>
        <span className="min-w-[10rem] flex-1 xl:min-w-0 xl:flex-none xl:leading-tight">
          <span className={`block truncate font-semibold ${q ? 'text-ink' : 'text-ink-2'}`}>{card.player}</span>
          {card.team && <span className="block truncate text-[0.9rem] text-ink-2 xl:hidden">{card.team}</span>}
          {(card.details || holding?.note) && (
            <span className="block truncate text-[0.9rem] text-ink-2">
              {card.details}
              {card.details && holding?.note ? ' · ' : ''}
              {holding?.note && <span className="italic">{holding.note}</span>}
            </span>
          )}
        </span>
        <span className="hidden truncate text-ink-2 xl:block">{card.team}</span>
        <span>
          <StatusChip quantity={q} />
        </span>
        <span className="xl:justify-self-center">
          <QtyControl quantity={q} onChange={onAdjust} label={c.qtyLabel(card.number, q)} />
        </span>
        <ValueInput cardId={card.id} number={card.number} value={holding?.value} />
        <button
          type="button"
          onClick={onToggleNote}
          aria-expanded={noteOpen}
          aria-label={holding?.note ? c.noteEdit(card.number) : c.noteAdd(card.number)}
          title={holding?.note ? c.noteEdit(card.number) : c.noteAdd(card.number)}
          className={`flex h-11 w-11 items-center justify-center rounded-xl border md:h-9 md:w-9 ${
            holding?.note ? 'border-navy/30 bg-navy-soft text-navy' : 'border-transparent text-ink-2 hover:bg-page'
          }`}
        >
          <Icon name="note" />
        </button>
      </div>
      {noteOpen && <NoteEditor cardId={card.id} note={holding?.note} onDone={onToggleNote} />}
    </li>
  )
}

function ValueInput({ cardId, number, value }: { cardId: string; number: string; value: number | undefined }) {
  const [text, setText] = useState(moneyInput(value))
  const [error, setError] = useState(false)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    if (!editing) setText(moneyInput(value))
  }, [value, editing])

  const commit = () => {
    setEditing(false)
    const v = parseMoney(text)
    if (v === null) {
      setError(true)
      return
    }
    setError(false)
    if (v !== value) void repo.setValue(cardId, v)
    setText(moneyInput(v))
  }

  return (
    <span className="relative inline-block w-28 xl:w-full">
      <input
        type="text"
        inputMode="decimal"
        aria-label={t.checklist.valueLabel(number)}
        aria-invalid={error || undefined}
        title={error ? t.checklist.valueInvalid : undefined}
        placeholder="—"
        value={text}
        onFocus={() => setEditing(true)}
        onChange={(e) => {
          setText(e.target.value)
          setError(false)
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
          if (e.key === 'Escape') {
            setText(moneyInput(value))
            setError(false)
            setEditing(false)
            ;(e.target as HTMLInputElement).blur()
          }
        }}
        className={`input tabular pr-7 text-right md:min-h-9 md:py-1 ${
          error
            ? 'border-danger bg-danger-bg'
            : 'border-transparent bg-transparent group-hover:border-line focus:border-navy focus:bg-white'
        }`}
      />
      {(text !== '' || editing) && (
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2">$</span>
      )}
    </span>
  )
}

function NoteEditor({ cardId, note, onDone }: { cardId: string; note: string | undefined; onDone: () => void }) {
  const [text, setText] = useState(note ?? '')
  const save = async () => {
    await repo.setNote(cardId, text)
    onDone()
  }
  return (
    <div className="mt-3 mb-1 flex flex-wrap items-end gap-3 xl:ml-[6.25rem]">
      <label className="min-w-[16rem] flex-1">
        <span className="field-label">{t.checklist.noteLabel}</span>
        <input
          className="input"
          autoFocus
          value={text}
          placeholder={t.checklist.notePlaceholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void save()
            if (e.key === 'Escape') onDone()
          }}
        />
      </label>
      <Button variant="secondary" onClick={onDone}>
        {t.common.cancel}
      </Button>
      <Button variant="primary" icon="check" onClick={() => void save()}>
        {t.checklist.noteSave}
      </Button>
    </div>
  )
}
