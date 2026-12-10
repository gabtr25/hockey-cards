import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { repo, type Card } from '../data/repository'
import { useRepoQuery } from '../hooks/useRepo'
import { Button, ButtonLink, Card as Panel, EmptyState, PageHeader } from '../components/ui'
import { Icon } from '../components/Icon'
import { NewDoubleChip } from '../components/cards'
import { useConfirm, useToast } from '../components/feedback'
import { useCelebration } from '../components/Celebration'
import { sectionsCompletedBy } from '../lib/milestones'
import { CardPicker } from '../components/CardPicker'
import { findByNumber } from '../lib/cardNumber'
import { classifyPack, sortCards, toHoldingMap } from '../lib/collection'
import { formatDate, todayIso } from '../lib/format'
import { t } from '../i18n/fr'

export function OpenPack() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const { celebrate } = useCelebration()
  const p = t.pack

  const base = useRepoQuery(
    async (r) => ({ sets: await r.listSets(), lastSetId: await r.getMeta<string>('lastSetId') }),
    [],
  )
  const [setId, setSetId] = useState<string>('')
  const [date, setDate] = useState(todayIso())
  const [text, setText] = useState('')
  const [entries, setEntries] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Set par défaut : celui de l'adresse, sinon le dernier utilisé, sinon le premier.
  useEffect(() => {
    if (!base || setId) return
    const wanted = params.get('set') ?? base.lastSetId
    const found = base.sets.find((s) => s.id === wanted) ?? base.sets[0]
    if (found) setSetId(found.id)
  }, [base, params, setId])

  const content = useRepoQuery((r) => (setId ? r.getSetContent(setId) : Promise.resolve(undefined)), [setId])
  const packs = useRepoQuery((r) => (setId ? r.listPacks(setId) : Promise.resolve([])), [setId])

  const cards = useMemo(() => (content ? sortCards(content.cards) : []), [content])
  const cardById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards])
  const map = useMemo(() => toHoldingMap(content?.holdings ?? []), [content])
  const kinds = classifyPack(entries, (id) => map.get(id)?.quantity ?? 0)


  // Avertit avant de quitter la page si un paquet est en cours.
  useEffect(() => {
    if (!entries.length) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [entries.length])

  const addCard = (card: Card) => {
    setEntries((xs) => [...xs, card.id])
    setText('')
    setError(null)
    inputRef.current?.focus()
  }

  const changeSet = (id: string) => {
    setSetId(id)
    setEntries([])
    setText('')
    setError(null)
  }

  const save = async (another: boolean) => {
    let ids = entries
    if (text.trim()) {
      const pending = findByNumber(cards, text)
      if (!pending) {
        setError(p.pendingUnknown)
        inputRef.current?.focus()
        return
      }
      ids = [...ids, pending.id]
    }
    if (!ids.length) {
      setError(p.nothingToSave)
      inputRef.current?.focus()
      return
    }
    setSaving(true)
    try {
      const completed = content
        ? sectionsCompletedBy(content.sections, content.cards, (id) => map.get(id)?.quantity ?? 0, ids)
        : []
      const { kinds: k } = await repo.savePack({ setId, date, cardIds: ids, notes: notes.trim() || undefined })
      await repo.setMeta('lastSetId', setId)
      const nNew = k.filter((x) => x === 'new').length
      toast(p.saved(nNew, k.length - nNew))
      setEntries([])
      setText('')
      setNotes('')
      setError(null)
      if (another) inputRef.current?.focus()
      else navigate(`/sets/${setId}`)
      void celebrate({ completed })
    } finally {
      setSaving(false)
    }
  }

  const deletePack = async (id: string) => {
    const ok = await confirm({ title: p.deletePackTitle, text: p.deletePackText, confirmLabel: p.deletePackConfirm, cancelLabel: p.deletePackKeep, danger: true })
    if (!ok) return
    await repo.deletePack(id)
    toast(p.packDeleted)
  }

  if (!base) return <p className="text-ink-2">{t.common.loading}</p>
  if (base.sets.length === 0)
    return (
      <>
        <PageHeader title={p.title} />
        <EmptyState
          icon="pack"
          text={p.noSets}
          action={
            <ButtonLink to="/sets/nouveau" variant="cta" size="lg" icon="plus">
              {p.createSet}
            </ButtonLink>
          }
        />
      </>
    )

  const nNew = kinds.filter((k) => k === 'new').length

  return (
    <>
      <PageHeader title={p.title} subtitle={p.subtitle} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_13rem]">
            <label>
              <span className="field-label">{p.set}</span>
              <select className="input" value={setId} onChange={(e) => changeSet(e.target.value)}>
                {base.sets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.year && !s.name.includes(s.year) ? ` (${s.year})` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="field-label">{p.date}</span>
              <input type="date" className="input" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value || todayIso())} />
            </label>
          </div>

          <div className="mt-6">
            <CardPicker
              id="pack-number"
              cards={cards}
              qtyOf={(id) => map.get(id)?.quantity ?? 0}
              text={text}
              onTextChange={(v) => {
                setText(v)
                setError(null)
              }}
              error={error}
              onPick={addCard}
              onUnknown={(raw) => setError(p.unknown(raw))}
              inputRef={inputRef}
              label={p.numberLabel}
              hint={p.numberHint}
            />
          </div>

          <div className="mt-6">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">{p.entered}</h2>
              {entries.length > 0 && (
                <span className="font-semibold text-ink-2">{p.summary(nNew, entries.length - nNew)}</span>
              )}
            </div>
            {entries.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line px-5 py-8 text-center text-ink-2">{p.emptyList}</p>
            ) : (
              <ol className="flex flex-col divide-y divide-line rounded-2xl border border-line">
                {entries.map((id, i) => {
                  const card = cardById.get(id)
                  if (!card) return null
                  return (
                    <li key={`${id}-${i}`} className="flex min-h-14 items-center gap-4 px-4 py-2">
                      <span className="tabular w-6 text-right text-ink-2">{i + 1}</span>
                      <span className="font-display tabular w-20 text-[1.15rem] font-bold">{card.number}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{card.player}</span>
                        {card.team && <span className="block truncate text-[0.9rem] text-ink-2">{card.team}</span>}
                      </span>
                      <NewDoubleChip kind={kinds[i]} />
                      <button
                        type="button"
                        aria-label={p.removeEntry(card.number)}
                        onClick={() => setEntries((xs) => xs.filter((_, j) => j !== i))}
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-2 hover:bg-danger-bg hover:text-danger"
                      >
                        <Icon name="x" />
                      </button>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>

          <label className="mt-6 block">
            <span className="field-label">
              {p.notes} <span className="font-normal text-ink-2">({t.common.optional})</span>
            </span>
            <input className="input" value={notes} placeholder={p.notesPlaceholder} onChange={(e) => setNotes(e.target.value)} />
          </label>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="cta" size="lg" icon="check" disabled={saving} onClick={() => void save(false)}>
              {p.save}
            </Button>
            <Button variant="secondary" size="lg" icon="plus" disabled={saving} onClick={() => void save(true)}>
              {p.saveAnother}
            </Button>
          </div>
        </Panel>

        <Panel>
          <h2 className="mb-3 text-xl font-bold">{p.historyTitle}</h2>
          {!packs || packs.length === 0 ? (
            <p className="text-ink-2">{p.historyEmpty}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {packs.slice(0, 8).map((pk) => (
                <li key={pk.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{formatDate(pk.date)}</span>
                    <span className="text-ink-2">{p.historyCards(pk.cardIds.length)}</span>
                  </div>
                  <p className="tabular mt-0.5 text-[0.92rem] text-ink-2">
                    {pk.cardIds.map((id) => cardById.get(id)?.number ?? '?').join(', ')}
                  </p>
                  {pk.notes && <p className="text-[0.92rem] text-ink-2 italic">{pk.notes}</p>}
                  <Button variant="ghost" icon="trash" className="mt-1 -ml-3 !text-danger" onClick={() => void deletePack(pk.id)}>
                    {p.deletePack}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}
