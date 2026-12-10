import { useEffect, useMemo, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import type { Card, Holding, Section, SetContent } from '../data/repository'
import { useRepoQuery } from '../hooks/useRepo'
import { Button } from '../components/ui'
import { Icon } from '../components/Icon'
import { PRINT_LAYOUTS, type PrintLayout } from '../components/PrintMenu'
import { extrasOf, pctOf, progressOf, sortByRarity, sortCards, toHoldingMap, type HoldingMap } from '../lib/collection'
import { formatDate, formatMoney, formatPct, todayIso } from '../lib/format'
import { t } from '../i18n/fr'

type Paper = 'letter' | 'a4'
const POCKETS = 9
const GRIDS_PER_SHEET = 2

/**
 * Aperçu et impression d'un set : liste de contrôle, manquantes, doubles, pages de cartable.
 * Page hors de la mise en page de l'application : rien d'autre que le document n'est imprimé.
 */
export function PrintPreview() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const content = useRepoQuery((r) => r.getSetContent(id), [id])
  const p = t.print

  const doc: PrintLayout = (PRINT_LAYOUTS as readonly string[]).includes(params.get('doc') ?? '')
    ? (params.get('doc') as PrintLayout)
    : 'checklist'
  const paper: Paper = params.get('papier') === 'a4' ? 'a4' : 'letter'
  const sectionParam = params.get('sections')

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    setParams(next, { replace: true })
  }

  const selected = useMemo(() => {
    if (!content) return []
    if (sectionParam === null) return content.sections
    const ids = new Set(sectionParam.split(',').filter(Boolean))
    return content.sections.filter((s) => ids.has(s.id))
  }, [content, sectionParam])

  useEffect(() => {
    if (content) document.title = `${content.set.name} · ${p.layouts[doc]}`
    return () => {
      document.title = t.app.name
    }
  }, [content, doc, p.layouts])

  if (content === undefined) return <p className="p-8 text-ink-2">{t.common.loading}</p>
  if (!content) return <p className="p-8 text-ink-2">{t.common.notFound}</p>

  const toggleSection = (sid: string) => {
    const cur = new Set(selected.map((s) => s.id))
    if (cur.has(sid)) cur.delete(sid)
    else cur.add(sid)
    const all = content.sections.every((s) => cur.has(s.id))
    update({ sections: all ? null : content.sections.filter((s) => cur.has(s.id)).map((s) => s.id).join(',') })
  }

  return (
    <div className="min-h-screen bg-[#e9edf1] print:bg-white">
      {/* Taille de page choisie, marges, numéros de page */}
      <style>{`@page { size: ${paper === 'a4' ? 'A4' : 'letter'}; margin: 12mm; @bottom-right { content: counter(page) " / " counter(pages); font: 10pt sans-serif; } }`}</style>

      <div className="border-b border-line bg-white px-4 py-4 shadow-sm print:hidden md:px-8">
        <div className="mx-auto flex max-w-[1100px] flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <Link to={`/sets/${id}`} className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy hover:underline">
                <Icon name="chevronLeft" size={20} />
                {p.back}
              </Link>
              <h1 className="text-[1.6rem] leading-tight font-bold">{p.previewTitle}</h1>
              <p className="text-ink-2">{p.previewHint}</p>
            </div>
            <Button variant="cta" size="lg" icon="print" disabled={selected.length === 0} onClick={() => window.print()}>
              {p.printButton}
            </Button>
          </div>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
            <label>
              <span className="field-label">{p.layout}</span>
              <select className="input w-auto" value={doc} onChange={(e) => update({ doc: e.target.value })}>
                {PRINT_LAYOUTS.map((l) => (
                  <option key={l} value={l}>
                    {p.layouts[l]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="field-label">{p.paper}</span>
              <select className="input w-auto" value={paper} onChange={(e) => update({ papier: e.target.value === 'a4' ? 'a4' : null })}>
                <option value="letter">{p.paperLetter}</option>
                <option value="a4">{p.paperA4}</option>
              </select>
            </label>
            <fieldset className="min-w-0 flex-1">
              <legend className="field-label">{p.sections}</legend>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 font-semibold has-[:checked]:border-navy has-[:checked]:bg-navy-soft">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-navy"
                    checked={selected.length === content.sections.length}
                    onChange={(e) => update({ sections: e.target.checked ? null : '' })}
                  />
                  {p.allSections}
                </label>
                {content.sections.map((s) => (
                  <label
                    key={s.id}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 has-[:checked]:border-navy has-[:checked]:bg-navy-soft"
                  >
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-navy"
                      checked={selected.some((x) => x.id === s.id)}
                      onChange={() => toggleSection(s.id)}
                    />
                    {s.name}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          {selected.length === 0 && (
            <p role="alert" className="font-semibold text-danger">
              {p.noSection}
            </p>
          )}
        </div>
      </div>

      <div className="px-4 py-8 print:p-0">
        {selected.length > 0 && <PrintDocument content={content} sections={selected} doc={doc} paper={paper} />}
      </div>
    </div>
  )
}

function PrintDocument({ content, sections, doc, paper }: { content: SetContent; sections: Section[]; doc: PrintLayout; paper: Paper }) {
  const map = toHoldingMap(content.holdings)
  const cardsOf = (s: Section) => sortCards(content.cards.filter((c) => c.sectionId === s.id))
  const header = <DocHeader content={content} sections={sections} doc={doc} map={map} />

  if (doc === 'binder') return <BinderPages header={header} content={content} sections={sections} map={map} cardsOf={cardsOf} paper={paper} />

  return (
    <article className={`print-sheet print-doc paper-${paper}`}>
      {header}
      {doc === 'checklist' && <ChecklistDoc sections={sections} cardsOf={cardsOf} map={map} />}
      {doc === 'missing' && <MissingDoc sections={sections} cardsOf={cardsOf} map={map} />}
      {doc === 'doubles' && <DoublesDoc sections={sections} cardsOf={cardsOf} map={map} />}
    </article>
  )
}

function DocHeader({ content, sections, doc, map }: { content: SetContent; sections: Section[]; doc: PrintLayout; map: HoldingMap }) {
  const p = t.print
  const ids = new Set(sections.map((s) => s.id))
  const prog = progressOf(content.cards.filter((c) => ids.has(c.sectionId)), map)
  const all = sections.length === content.sections.length
  return (
    <header className="pd-header">
      <h1>{content.set.name}</h1>
      <p className="pd-doc">{p.layouts[doc]}</p>
      <p>
        {p.sections} : {all ? p.allSections : sections.map((s) => s.name).join(', ')}
      </p>
      <p>
        {p.printedOn(formatDate(todayIso()))} · {p.progress(prog.owned, prog.total, formatPct(pctOf(prog)))}
      </p>
    </header>
  )
}

function SectionTitle({ section, extra }: { section: Section; extra?: string }) {
  return (
    <h2 className="pd-section">
      {section.name}
      {section.odds && <span> · {section.odds}</span>}
      {extra && <span> · {extra}</span>}
    </h2>
  )
}

/** Case à cocher imprimée : vide, ou ✓ si possédée. */
const Box = ({ checked }: { checked: boolean }) => (
  <span className="pd-box" aria-label={checked ? t.print.ownedMark : undefined}>
    {checked ? '✓' : ''}
  </span>
)
const Blank = () => <span className="pd-blank" />

type CardsOf = (s: Section) => Card[]

function ChecklistDoc({ sections, cardsOf, map }: { sections: Section[]; cardsOf: CardsOf; map: HoldingMap }) {
  const p = t.print
  return (
    <>
      {sections.map((s) => {
        const cards = cardsOf(s)
        const prog = progressOf(cards, map)
        return (
          <section key={s.id} className="pd-block">
            <SectionTitle section={s} extra={`${prog.owned} / ${prog.total}`} />
            <table className="pd-table pd-checklist">
              <thead>
                <tr>
                  <th>{p.colNumber}</th>
                  <th>{p.colPlayer}</th>
                  <th>{p.colTeam}</th>
                  <th>{p.colDetails}</th>
                  <th className="pd-c">✓</th>
                  <th className="pd-c">{p.colQty}</th>
                  <th>{p.colValue}</th>
                  <th>{p.colNotes}</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((c) => {
                  const h: Holding | undefined = map.get(c.id)
                  const q = h?.quantity ?? 0
                  return (
                    <tr key={c.id}>
                      <td className="pd-num">{c.number}</td>
                      <td>{c.player}</td>
                      <td>{c.team}</td>
                      <td>{c.details}</td>
                      <td className="pd-c">
                        <Box checked={q > 0} />
                      </td>
                      <td className="pd-c">{q || ''}</td>
                      <td>{h?.value !== undefined ? formatMoney(h.value) : <Blank />}</td>
                      <td>{h?.note ?? <Blank />}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
        )
      })}
    </>
  )
}

function MissingDoc({ sections, cardsOf, map }: { sections: Section[]; cardsOf: CardsOf; map: HoldingMap }) {
  const p = t.print
  const groups = sortByRarity(sections)
    .map((s) => ({ s, cards: cardsOf(s).filter((c) => (map.get(c.id)?.quantity ?? 0) === 0) }))
    .filter((g) => g.cards.length > 0)
  if (!groups.length) return <p className="pd-empty">{p.noMissing}</p>
  return (
    <>
      {groups.map(({ s, cards }) => (
        <section key={s.id} className="pd-block">
          <SectionTitle section={s} extra={p.missingCount(cards.length)} />
          <table className="pd-table pd-missing">
            <thead>
              <tr>
                <th className="pd-c">✓</th>
                <th>{p.colNumber}</th>
                <th>{p.colPlayer}</th>
                <th>{p.colTeam}</th>
                <th>{p.colDetails}</th>
              </tr>
            </thead>
            <tbody>
              {cards.map((c) => (
                <tr key={c.id}>
                  <td className="pd-c">
                    <Box checked={false} />
                  </td>
                  <td className="pd-num">{c.number}</td>
                  <td>{c.player}</td>
                  <td>{c.team}</td>
                  <td>{c.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </>
  )
}

function DoublesDoc({ sections, cardsOf, map }: { sections: Section[]; cardsOf: CardsOf; map: HoldingMap }) {
  const p = t.print
  const groups = sections
    .map((s) => ({ s, cards: cardsOf(s).filter((c) => (map.get(c.id)?.quantity ?? 0) >= 2) }))
    .filter((g) => g.cards.length > 0)
  if (!groups.length) return <p className="pd-empty">{p.noDoubles}</p>
  return (
    <>
      {groups.map(({ s, cards }) => {
        const extras = cards.reduce((n, c) => n + extrasOf(map.get(c.id)?.quantity ?? 0), 0)
        return (
          <section key={s.id} className="pd-block">
            <SectionTitle section={s} extra={p.doublesCount(cards.length, extras)} />
            <table className="pd-table pd-doubles">
              <thead>
                <tr>
                  <th>{p.colNumber}</th>
                  <th>{p.colPlayer}</th>
                  <th>{p.colTeam}</th>
                  <th className="pd-c">{p.colExtras}</th>
                  <th>{p.colValue}</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((c) => {
                  const h = map.get(c.id)
                  return (
                    <tr key={c.id}>
                      <td className="pd-num">{c.number}</td>
                      <td>{c.player}</td>
                      <td>{c.team}</td>
                      <td className="pd-c pd-strong">{extrasOf(h?.quantity ?? 0)}</td>
                      <td>{h?.value !== undefined ? formatMoney(h.value) : <Blank />}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
        )
      })}
    </>
  )
}

const chunk = <T,>(xs: T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n))

/** Pages de cartable : grilles de 9 pochettes, 2 par feuille; chaque section commence une nouvelle feuille. */
function BinderPages({
  header,
  content,
  sections,
  map,
  cardsOf,
  paper,
}: {
  header: ReactNode
  content: SetContent
  sections: Section[]
  map: HoldingMap
  cardsOf: CardsOf
  paper: Paper
}) {
  const p = t.print
  const sheets = sections.flatMap((s) => {
    const grids = chunk(cardsOf(s), POCKETS)
    return chunk(grids, GRIDS_PER_SHEET).map((pair, i) => ({ s, pair, first: i * GRIDS_PER_SHEET, pages: grids.length }))
  })
  return (
    <>
      {sheets.map(({ s, pair, first, pages }, i) => (
        <article key={`${s.id}-${first}`} className={`print-sheet print-page print-doc paper-${paper}`}>
          {i === 0 ? (
            <>
              {header}
              <p className="pd-legend">{p.binderLegend}</p>
            </>
          ) : (
            <p className="pd-running">{content.set.name}</p>
          )}
          {pair.map((grid, j) => (
            <section key={j} className="pd-binder">
              <h2 className="pd-binder-title">
                <span>{p.binderPage(s.name, first + j + 1, pages)}</span>
                <span>{p.binderRange(grid[0].number, grid[grid.length - 1].number)}</span>
              </h2>
              <ol className="pd-grid">
                {Array.from({ length: POCKETS }, (_, k) => {
                  const c = grid[k]
                  if (!c) return <li key={k} className="pd-slot pd-slot-empty" aria-hidden="true" />
                  const owned = (map.get(c.id)?.quantity ?? 0) > 0
                  return (
                    <li key={c.id} className={`pd-slot ${owned ? 'pd-slot-owned' : 'pd-slot-missing'}`}>
                      <span className="pd-slot-num">{c.number}</span>
                      <span className="pd-slot-player">{c.player}</span>
                      {owned && (
                        <span className="pd-slot-check" aria-label={p.ownedMark}>
                          ✓
                        </span>
                      )}
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
        </article>
      ))}
    </>
  )
}
