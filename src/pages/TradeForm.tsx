import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { InsufficientQuantityError, repo, type Card, type Snapshot } from '../data/repository'
import { useRepoQuery } from '../hooks/useRepo'
import { Button, Card as Panel, PageHeader, Toggle } from '../components/ui'
import { Icon } from '../components/Icon'
import { NewDoubleChip } from '../components/cards'
import { useConfirm, useToast } from '../components/feedback'
import { useCelebration } from '../components/Celebration'
import { matchesQuery } from '../lib/cardNumber'
import { countIds, sortCards, toHoldingMap } from '../lib/collection'
import { nbSeason, todayIso } from '../lib/format'
import { t } from '../i18n/fr'

export function TradeForm() {
  const navigate = useNavigate()
  const confirm = useConfirm()
  const toast = useToast()
  const { celebrate } = useCelebration()
  const x = t.trades
  const data = useRepoQuery(
    async (r) => ({ snap: await r.getSnapshot(), lastSetId: await r.getMeta<string>('lastSetId') }),
    [],
  )
  const [date, setDate] = useState(todayIso())
  const [partner, setPartner] = useState('')
  const [notes, setNotes] = useState('')
  const [gave, setGave] = useState<string[]>([])
  const [got, setGot] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  if (!data) return <p className="text-ink-2">{t.common.loading}</p>
  const { snap } = data
  const map = toHoldingMap(snap.holdings)
  const qty = (id: string) => map.get(id)?.quantity ?? 0
  const cardById = new Map(snap.cards.map((c) => [c.id, c]))
  const defaultSet = snap.sets.find((s) => s.id === data.lastSetId)?.id ?? snap.sets[0]?.id ?? ''

  const gaveCounts = countIds(gave)
  const lastCopies = [...gaveCounts].filter(([id, n]) => n >= qty(id)).map(([id]) => id)

  const save = async () => {
    setError(null)
    if (!gave.length && !got.length) {
      setError(x.needCards)
      return
    }
    if (lastCopies.length) {
      const ok = await confirm({
        title: x.lastCopyTitle,
        text: x.lastCopyText(lastCopies.length),
        confirmLabel: x.lastCopyConfirm,
        danger: true,
      })
      if (!ok) return
    }
    setSaving(true)
    try {
      await repo.saveTrade({ date, partner: partner.trim() || undefined, gave, got, notes: notes.trim() || undefined })
      toast(x.saved)
      navigate('/echanges')
      void celebrate()
    } catch (e) {
      if (e instanceof InsufficientQuantityError) setError(x.insufficient)
      else throw e
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader title={x.formTitle} back="/echanges" />
      <Panel className="mb-5">
        <div className="grid gap-4 md:grid-cols-[13rem_minmax(0,1fr)]">
          <label>
            <span className="field-label">{t.common.date}</span>
            <input type="date" className="input" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value || todayIso())} />
          </label>
          <label>
            <span className="field-label">
              {x.partner} <span className="font-normal text-ink-2">({t.common.optional})</span>
            </span>
            <input className="input" value={partner} placeholder={x.partnerPlaceholder} onChange={(e) => setPartner(e.target.value)} />
          </label>
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <CardPicker
          mode="give"
          snap={snap}
          defaultSet={defaultSet}
          qty={qty}
          selected={gave}
          onAdd={(id) => setGave((xs) => [...xs, id])}
          onRemoveAt={(i) => setGave((xs) => xs.filter((_, j) => j !== i))}
          cardById={cardById}
        />
        <CardPicker
          mode="get"
          snap={snap}
          defaultSet={defaultSet}
          qty={qty}
          selected={got}
          onAdd={(id) => setGot((xs) => [...xs, id])}
          onRemoveAt={(i) => setGot((xs) => xs.filter((_, j) => j !== i))}
          cardById={cardById}
        />
      </div>

      <Panel className="mt-5">
        <label className="block">
          <span className="field-label">
            {t.common.notes} <span className="font-normal text-ink-2">({t.common.optional})</span>
          </span>
          <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {error && (
          <p role="alert" className="mt-4 flex items-start gap-2 font-semibold text-danger">
            <Icon name="alert" className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <Button variant="cta" size="lg" icon="check" disabled={saving} onClick={() => void save()}>
            {x.save}
          </Button>
          <Button variant="secondary" size="lg" onClick={() => navigate('/echanges')}>
            {t.common.cancel}
          </Button>
        </div>
      </Panel>
    </>
  )
}

function CardPicker({
  mode,
  snap,
  defaultSet,
  qty,
  selected,
  onAdd,
  onRemoveAt,
  cardById,
}: {
  mode: 'give' | 'get'
  snap: Snapshot
  defaultSet: string
  qty: (id: string) => number
  selected: string[]
  onAdd: (id: string) => void
  onRemoveAt: (i: number) => void
  cardById: Map<string, Card>
}) {
  const x = t.trades
  const [setId, setSetId] = useState(defaultSet)
  const [query, setQuery] = useState('')
  const [includeSingles, setIncludeSingles] = useState(false)
  useEffect(() => {
    if (!setId && defaultSet) setSetId(defaultSet)
  }, [defaultSet, setId])

  const counts = countIds(selected)
  const candidates = useMemo(() => {
    const inSet = snap.cards.filter((c) => c.setId === setId && matchesQuery(c, query))
    const pool =
      mode === 'give' ? inSet.filter((c) => qty(c.id) >= (includeSingles ? 1 : 2)) : inSet
    return sortCards(pool)
  }, [snap.cards, setId, query, mode, includeSingles, qty])

  /** Ordre de « Je reçois » : nouvelle si aucune copie (ni plus tôt dans la liste). */
  const seen = new Map<string, number>()
  const title = mode === 'give' ? x.gave : x.got

  return (
    <Panel>
      <h2 className="mb-4 flex items-center gap-2 text-[1.4rem] font-bold">
        <Icon name={mode === 'give' ? 'upload' : 'download'} className={mode === 'give' ? 'text-red' : 'text-owned'} />
        {title}
      </h2>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <label>
          <span className="field-label">{t.common.set}</span>
          <select className="input" value={setId} onChange={(e) => setSetId(e.target.value)}>
            {snap.sets.map((s) => (
              <option key={s.id} value={s.id}>
                {nbSeason(s.name)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="field-label">{x.pickerSearch}</span>
          <input type="search" className="input" value={query} placeholder={t.checklist.searchPlaceholder} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {mode === 'give' && (
        <div className="mt-2">
          <Toggle checked={includeSingles} onChange={setIncludeSingles} label={x.includeSingles} />
          {!includeSingles && <p className="text-[0.92rem] text-ink-2">{x.onlyDoublesHint}</p>}
        </div>
      )}

      <ul className="mt-3 max-h-[19rem] overflow-auto rounded-2xl border border-line" aria-label={title}>
        {candidates.length === 0 && (
          <li className="px-4 py-6 text-center text-ink-2">{mode === 'give' && !query ? x.noneToGive : x.noneFound}</li>
        )}
        {candidates.map((c) => {
          const q = qty(c.id)
          const used = counts.get(c.id) ?? 0
          const disabled = mode === 'give' && used >= q
          return (
            <li key={c.id} className="border-b border-line/60 last:border-b-0">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onAdd(c.id)}
                aria-label={`${x.addCard(c.number)} — ${c.player}`}
                className="flex min-h-12 w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-navy-soft disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="font-display tabular w-16 shrink-0 font-bold">{c.number}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{c.player}</span>
                <span className={`shrink-0 text-[0.9rem] font-semibold ${q === 0 ? 'text-owned' : q >= 2 ? 'text-dbl-ink' : 'text-ink-2'}`}>
                  {q === 0 ? t.status.missing : x.youHave(q)}
                </span>
                <Icon name="plus" size={20} className="shrink-0 text-navy" />
              </button>
            </li>
          )
        })}
      </ul>

      {selected.length > 0 ? (
        <h3 className="mt-5 mb-2 font-bold">{x.selected(selected.length)}</h3>
      ) : (
        <p className="mt-5 rounded-2xl border border-dashed border-line px-5 py-8 text-center text-ink-2">{x.nothingSelected}</p>
      )}
      {selected.length > 0 && (
        <ul className="flex flex-col gap-2">
          {selected.map((id, i) => {
            const c = cardById.get(id)
            if (!c) return null
            const before = qty(id) + (mode === 'get' ? (seen.get(id) ?? 0) : 0)
            seen.set(id, (seen.get(id) ?? 0) + 1)
            const usedSoFar = selected.slice(0, i + 1).filter((s) => s === id).length
            const lastCopy = mode === 'give' && usedSoFar >= qty(id)
            return (
              <li key={`${id}-${i}`} className="rounded-xl border border-line px-3 py-2">
                <div className="flex items-center gap-3">
                  <span className="font-display tabular w-16 shrink-0 font-bold">{c.number}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{c.player}</span>
                  {mode === 'get' && <NewDoubleChip kind={before === 0 ? 'new' : 'double'} />}
                  <button
                    type="button"
                    aria-label={`${t.common.remove} ${c.number}`}
                    onClick={() => onRemoveAt(i)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-2 hover:bg-danger-bg hover:text-danger"
                  >
                    <Icon name="x" />
                  </button>
                </div>
                {lastCopy && (
                  <p className="mt-1 flex items-start gap-2 rounded-lg bg-gold-bg px-3 py-1.5 text-[0.92rem] font-semibold text-gold-ink">
                    <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
                    {x.lastCopy(c.number, c.player)}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
