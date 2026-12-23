import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  CardInUseError,
  DuplicateNumberError,
  PresetLockedError,
  repo,
  SetInUseError,
  type CardDraft,
  type SectionDraft,
  type SectionKind,
} from '../data/repository'
import { useRepoQuery } from '../hooks/useRepo'
import { Badge, Button, Card as Panel, PageHeader } from '../components/ui'
import { Icon } from '../components/Icon'
import { useConfirm, useToast } from '../components/feedback'
import { normalizeNumber } from '../lib/cardNumber'
import { parseCardList } from '../lib/paste'
import { formatOdds, sortCards } from '../lib/collection'
import { nbSeason } from '../lib/format'
import { t } from '../i18n/fr'

type LocalSection = SectionDraft
type LocalCard = CardDraft & { _k: string }

const KINDS: SectionKind[] = ['base', 'insert', 'autograph', 'memorabilia', 'other']
let tmp = 0
const tmpKey = () => `new-${Date.now().toString(36)}-${tmp++}`

export function SetEditor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const toast = useToast()
  const e = t.editor

  // Lecture unique (pas d'abonnement) : le formulaire garde ses propres modifications.
  const content = useRepoQuery((r) => (id ? r.getSetContent(id) : Promise.resolve(null)), [id])
  const [loaded, setLoaded] = useState(false)
  const [name, setName] = useState('')
  const [year, setYear] = useState('')
  const [brand, setBrand] = useState('')
  const [notes, setNotes] = useState('')
  const [sections, setSections] = useState<LocalSection[]>([])
  const [cards, setCards] = useState<LocalCard[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (loaded || content === undefined) return
    if (content) {
      setName(content.set.name)
      setYear(content.set.year)
      setBrand(content.set.brand)
      setNotes(content.set.notes ?? '')
      setSections(content.sections.map((s) => ({ id: s.id, key: s.id, name: s.name, kind: s.kind, odds: s.odds && formatOdds(s.odds), ...(s.note ? { note: s.note } : {}), order: s.order })))
      setCards(
        sortCards(content.cards).map((c) => ({
          id: c.id,
          _k: c.id,
          sectionKey: c.sectionId,
          number: c.number,
          player: c.player,
          team: c.team,
          details: c.details,
          order: c.order,
        })),
      )
    } else {
      setSections([{ key: tmpKey(), name: t.kinds.base, kind: 'base', order: 0 }])
    }
    setLoaded(true)
  }, [content, loaded])

  useEffect(() => {
    if (!dirty) return
    const h = (ev: BeforeUnloadEvent) => ev.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const holdingQty = useMemo(() => new Map((content?.holdings ?? []).map((h) => [h.cardId, h.quantity])), [content])
  const touch = () => setDirty(true)

  if (content === undefined || !loaded) return <p className="text-ink-2">{t.common.loading}</p>
  if (id && content === null) return <p className="text-ink-2">{t.common.notFound}</p>

  const isPreset = !!content?.set.isPreset
  const isNew = !content

  /* ---------- Sections ---------- */
  const updateSection = (key: string, patch: Partial<LocalSection>) => {
    setSections((xs) => xs.map((s) => (s.key === key ? { ...s, ...patch } : s)))
    touch()
  }
  const moveSection = (i: number, dir: -1 | 1) => {
    setSections((xs) => {
      const a = [...xs]
      const j = i + dir
      if (j < 0 || j >= a.length) return xs
      ;[a[i], a[j]] = [a[j], a[i]]
      return a
    })
    touch()
  }
  const removeSection = async (s: LocalSection) => {
    const n = cards.filter((c) => c.sectionKey === s.key).length
    if (n > 0) {
      const ok = await confirm({ title: e.removeSection(s.name), text: e.removeSectionWithCards(n), confirmLabel: t.common.remove, danger: true })
      if (!ok) return
    }
    setSections((xs) => xs.filter((x) => x.key !== s.key))
    setCards((xs) => xs.filter((c) => c.sectionKey !== s.key))
    touch()
  }

  /* ---------- Cartes ---------- */
  const updateCard = (k: string, patch: Partial<LocalCard>) => {
    setCards((xs) => xs.map((c) => (c._k === k ? { ...c, ...patch } : c)))
    touch()
  }
  const removeCard = async (c: LocalCard) => {
    const q = c.id ? (holdingQty.get(c.id) ?? 0) : 0
    if (q > 0) {
      const ok = await confirm({ title: e.removeCard(c.number), text: e.removeOwnedCard(c.number, q), confirmLabel: t.common.remove, danger: true })
      if (!ok) return
    }
    setCards((xs) => xs.filter((x) => x._k !== c._k))
    touch()
  }
  const addPasted = (sectionKey: string, pasted: ReturnType<typeof parseCardList>['cards']) => {
    setCards((xs) => {
      let order = xs.filter((c) => c.sectionKey === sectionKey).length
      return [
        ...xs,
        ...pasted.map((p) => ({
          _k: tmpKey(),
          sectionKey,
          number: p.number,
          player: p.player,
          team: p.team,
          details: p.details,
          order: order++,
        })),
      ]
    })
    touch()
    toast(e.pasteAdded(pasted.length))
  }

  /* ---------- Enregistrer ---------- */
  const validate = (): string | null => {
    if (!name.trim()) return e.nameRequired
    if (sections.some((s) => !s.name.trim())) return e.sectionNameRequired
    if (cards.some((c) => !c.number.trim() || !c.player.trim())) return e.numberRequired
    const seen = new Set<string>()
    for (const c of cards) {
      const k = normalizeNumber(c.number)
      if (seen.has(k)) return e.duplicate(c.number)
      seen.add(k)
    }
    return null
  }

  const save = async () => {
    const err = validate()
    setError(err)
    if (err) return
    setSaving(true)
    try {
      const orderIn = new Map<string, number>()
      const saved = await repo.saveSetContent({
        set: {
          id: content?.set.id,
          name: name.trim(),
          year: year.trim(),
          brand: brand.trim(),
          notes: notes.trim() || undefined,
        },
        sections: sections.map((s, i) => ({
          ...s,
          name: s.name.trim(),
          odds: formatOdds(s.odds ?? '') || undefined,
          order: i,
        })),
        cards: cards.map(({ _k, ...c }) => {
          void _k
          const o = orderIn.get(c.sectionKey) ?? 0
          orderIn.set(c.sectionKey, o + 1)
          return {
            ...c,
            number: c.number.trim(),
            player: c.player.trim(),
            team: c.team?.trim() || undefined,
            details: c.details?.trim() || undefined,
            order: o,
          }
        }),
      })
      setDirty(false)
      toast(e.saved)
      navigate(`/sets/${saved.id}`)
    } catch (ex) {
      if (ex instanceof DuplicateNumberError) setError(e.duplicate(ex.number))
      else if (ex instanceof CardInUseError) setError(e.cardInUse(ex.number))
      else if (ex instanceof PresetLockedError) setError(e.presetLocked)
      else throw ex
    } finally {
      setSaving(false)
    }
  }

  const toggleArchive = async () => {
    if (!content) return
    await repo.setSetArchived(content.set.id, !content.set.archived)
    toast(content.set.archived ? e.unarchived : e.archived)
    navigate('/')
  }

  const deleteSet = async () => {
    if (!content) return
    const ok = await confirm({ title: e.deleteConfirmTitle, text: e.deleteConfirmText, confirmLabel: t.common.delete, danger: true })
    if (!ok) return
    try {
      await repo.deleteSet(content.set.id)
      setDirty(false)
      toast(e.deleted)
      navigate('/')
    } catch (ex) {
      if (ex instanceof SetInUseError) setError(e.cannotDelete)
      else throw ex
    }
  }

  return (
    <>
      <PageHeader title={isNew ? e.newTitle : e.editTitle} subtitle={content ? nbSeason(content.set.name) : undefined} back={content ? `/sets/${content.set.id}` : '/'} />

      {isPreset && (
        <div className="card mb-5 flex items-start gap-3 border-gold/40 bg-gold-bg p-5 text-gold-ink">
          <Icon name="info" className="mt-0.5 shrink-0" />
          <p className="font-semibold">{e.presetNotice}</p>
        </div>
      )}

      <div className="flex flex-col gap-5">
        <Panel>
          <h2 className="mb-4 text-xl font-bold">{e.infoTitle}</h2>
          <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <label>
              <span className="field-label">{e.name}</span>
              <input className="input" disabled={isPreset} value={name} placeholder={e.namePlaceholder} onChange={(ev) => (setName(ev.target.value), touch())} />
            </label>
            <label>
              <span className="field-label">{e.year}</span>
              <input className="input" disabled={isPreset} value={year} placeholder={e.yearPlaceholder} onChange={(ev) => (setYear(ev.target.value), touch())} />
            </label>
            <label>
              <span className="field-label">{e.brand}</span>
              <input className="input" disabled={isPreset} value={brand} placeholder={e.brandPlaceholder} onChange={(ev) => (setBrand(ev.target.value), touch())} />
            </label>
          </div>
          <label className="mt-4 block">
            <span className="field-label">
              {e.notes} <span className="font-normal text-ink-2">({t.common.optional})</span>
            </span>
            <textarea className="input min-h-20" value={notes} placeholder={e.notesPlaceholder} onChange={(ev) => (setNotes(ev.target.value), touch())} />
          </label>
        </Panel>

        <Panel>
          <h2 className="text-xl font-bold">{e.sectionsTitle}</h2>
          <p className="mb-4 text-ink-2">{e.sectionsHint}</p>
          <ul className="flex flex-col gap-3">
            {sections.map((s, i) => (
              <li key={s.key} className="grid items-end gap-3 rounded-2xl border border-line p-3 md:grid-cols-[minmax(0,1fr)_11rem_7rem_auto]">
                <label>
                  <span className="field-label">{e.sectionName}</span>
                  <input className="input" disabled={isPreset} value={s.name} placeholder={e.sectionNamePlaceholder} onChange={(ev) => updateSection(s.key, { name: ev.target.value })} />
                </label>
                <label>
                  <span className="field-label">{e.sectionKind}</span>
                  <select className="input" disabled={isPreset} value={s.kind} onChange={(ev) => updateSection(s.key, { kind: ev.target.value as SectionKind })}>
                    {KINDS.map((k) => (
                      <option key={k} value={k}>
                        {t.kinds[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="field-label">{e.sectionOdds}</span>
                  <input className="input" disabled={isPreset} value={s.odds ?? ''} placeholder={e.sectionOddsPlaceholder} onChange={(ev) => updateSection(s.key, { odds: ev.target.value })} />
                </label>
                <div className="flex items-center gap-1">
                  <span className="mr-2 text-ink-2">{e.sectionCount(cards.filter((c) => c.sectionKey === s.key).length)}</span>
                  {!isPreset && (
                    <>
                      <IconButton icon="chevronUp" label={e.moveUp} disabled={i === 0} onClick={() => moveSection(i, -1)} />
                      <IconButton icon="chevronDown" label={e.moveDown} disabled={i === sections.length - 1} onClick={() => moveSection(i, 1)} />
                      <IconButton icon="trash" label={e.removeSection(s.name)} danger onClick={() => void removeSection(s)} />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {!isPreset && (
            <Button
              variant="secondary"
              icon="plus"
              className="mt-4"
              onClick={() => {
                setSections((xs) => [...xs, { key: tmpKey(), name: '', kind: 'insert', order: xs.length }])
                touch()
              }}
            >
              {e.addSection}
            </Button>
          )}
        </Panel>

        {!isPreset && <PastePanel sections={sections} existing={cards} onAdd={addPasted} />}

        <Panel>
          <h2 className="mb-4 text-xl font-bold">{e.cardsTitle}</h2>
          <div className="flex flex-col gap-6">
            {sections.map((s) => {
              const list = cards.filter((c) => c.sectionKey === s.key)
              return (
                <div key={s.key}>
                  <h3 className="mb-2 flex items-center gap-2 font-display text-[1.15rem] font-bold">
                    {s.name || '—'}
                    <Badge tone="neutral">{e.sectionCount(list.length)}</Badge>
                  </h3>
                  {list.length === 0 ? (
                    <p className="text-ink-2">{e.noCards}</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[40rem] border-collapse">
                        <thead>
                          <tr className="text-left text-[0.85rem] text-ink-2">
                            <th className="w-28 py-1 pr-2 font-semibold">{e.colNumber}</th>
                            <th className="py-1 pr-2 font-semibold">{e.colPlayer}</th>
                            <th className="py-1 pr-2 font-semibold">{e.colTeam}</th>
                            <th className="py-1 pr-2 font-semibold">{e.colDetails}</th>
                            {!isPreset && <th className="w-12" />}
                          </tr>
                        </thead>
                        <tbody>
                          {list.map((c) =>
                            isPreset ? (
                              <tr key={c._k} className="border-t border-line/70">
                                <td className="font-display tabular py-2 pr-2 font-bold">{c.number}</td>
                                <td className="py-2 pr-2">{c.player}</td>
                                <td className="py-2 pr-2 text-ink-2">{c.team}</td>
                                <td className="py-2 pr-2 text-ink-2">{c.details}</td>
                              </tr>
                            ) : (
                              <tr key={c._k}>
                                <td className="py-1 pr-2">
                                  <input aria-label={e.colNumber} className="input font-display tabular font-bold" value={c.number} onChange={(ev) => updateCard(c._k, { number: ev.target.value })} />
                                </td>
                                <td className="py-1 pr-2">
                                  <input aria-label={e.colPlayer} className="input" value={c.player} onChange={(ev) => updateCard(c._k, { player: ev.target.value })} />
                                </td>
                                <td className="py-1 pr-2">
                                  <input aria-label={e.colTeam} className="input" value={c.team ?? ''} onChange={(ev) => updateCard(c._k, { team: ev.target.value })} />
                                </td>
                                <td className="py-1 pr-2">
                                  <input aria-label={e.colDetails} className="input" value={c.details ?? ''} onChange={(ev) => updateCard(c._k, { details: ev.target.value })} />
                                </td>
                                <td className="py-1">
                                  <IconButton icon="trash" label={e.removeCard(c.number)} danger onClick={() => void removeCard(c)} />
                                </td>
                              </tr>
                            ),
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </Panel>

        <div className="card sticky bottom-20 z-10 flex flex-wrap items-center gap-3 p-4 md:bottom-4">
          <Button variant="cta" size="lg" icon="check" disabled={saving} onClick={() => void save()}>
            {t.common.save}
          </Button>
          <Button variant="secondary" size="lg" onClick={() => navigate(content ? `/sets/${content.set.id}` : '/')}>
            {t.common.cancel}
          </Button>
          {dirty && <span className="text-ink-2">{e.unsaved}</span>}
          {error && (
            <p role="alert" className="flex basis-full items-start gap-2 font-semibold text-danger">
              <Icon name="alert" className="mt-0.5 shrink-0" />
              {error}
            </p>
          )}
          {content && (
            <div className="ml-auto flex flex-wrap gap-2">
              <Button variant="ghost" icon="archive" title={e.archiveHint} onClick={() => void toggleArchive()}>
                {content.set.archived ? e.unarchive : e.archive}
              </Button>
              {!isPreset && (
                <Button variant="danger" icon="trash" onClick={() => void deleteSet()}>
                  {e.deleteSet}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

function IconButton({
  icon,
  label,
  onClick,
  disabled,
  danger,
}: {
  icon: 'chevronUp' | 'chevronDown' | 'trash'
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white disabled:opacity-35 ${
        danger ? 'text-danger hover:bg-danger-bg' : 'text-navy hover:bg-navy-soft'
      }`}
    >
      <Icon name={icon} size={20} />
    </button>
  )
}

function PastePanel({
  sections,
  existing,
  onAdd,
}: {
  sections: LocalSection[]
  existing: LocalCard[]
  onAdd: (sectionKey: string, cards: ReturnType<typeof parseCardList>['cards']) => void
}) {
  const e = t.editor
  const [sectionKey, setSectionKey] = useState(sections[0]?.key ?? '')
  const [text, setText] = useState('')
  useEffect(() => {
    if (!sections.some((s) => s.key === sectionKey)) setSectionKey(sections[0]?.key ?? '')
  }, [sections, sectionKey])

  const parsed = useMemo(() => parseCardList(text), [text])
  const taken = new Set(existing.map((c) => normalizeNumber(c.number)))
  const messages: string[] = parsed.errors.map((er) =>
    er.reason === 'noPlayer' ? e.pasteErrNoPlayer(er.line) : e.pasteErrNoNumber(er.line),
  )
  for (const c of parsed.cards) {
    const k = normalizeNumber(c.number)
    if (taken.has(k)) messages.push(e.pasteErrDuplicate(c.line, c.number))
    taken.add(k)
  }
  const ok = parsed.cards.length > 0 && messages.length === 0 && !!sectionKey

  return (
    <Panel>
      <h2 className="text-xl font-bold">{e.pasteTitle}</h2>
      <p className="mb-4 text-ink-2">{e.pasteHint}</p>
      {sections.length === 0 ? (
        <p className="text-ink-2">{e.noSectionYet}</p>
      ) : (
        <>
          <label className="block max-w-sm">
            <span className="field-label">{e.pasteSection}</span>
            <select className="input" value={sectionKey} onChange={(ev) => setSectionKey(ev.target.value)}>
              {sections.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.name || '—'}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-4 block">
            <span className="field-label">{e.pasteLabel}</span>
            <textarea
              className="input font-display tabular min-h-40"
              spellCheck={false}
              value={text}
              placeholder={e.pastePlaceholder}
              onChange={(ev) => setText(ev.target.value)}
            />
          </label>
          {text.trim() && (
            <div className="mt-3" aria-live="polite">
              {parsed.cards.length > 0 && <p className="font-semibold text-owned">{e.pastePreview(parsed.cards.length)}</p>}
              {messages.length > 0 && (
                <ul className="mt-1 flex flex-col gap-1 font-semibold text-danger">
                  {messages.slice(0, 8).map((m) => (
                    <li key={m} className="flex items-start gap-2">
                      <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
                      {m}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <Button
            variant="primary"
            icon="plus"
            className="mt-4"
            disabled={!ok}
            onClick={() => {
              onAdd(sectionKey, parsed.cards)
              setText('')
            }}
          >
            {e.pasteAdd(parsed.cards.length)}
          </Button>
        </>
      )}
    </Panel>
  )
}
