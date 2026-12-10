import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { repo, type Card } from '../data/repository'
import { useRepoQuery } from '../hooks/useRepo'
import { Button, ButtonLink, Card as Panel, EmptyState, PageHeader } from '../components/ui'
import { Icon } from '../components/Icon'
import { CardPicker } from '../components/CardPicker'
import { useCelebration } from '../components/Celebration'
import { sortCards, toHoldingMap } from '../lib/collection'
import { addEntry, emptySession, entryKind, removeEntry, summarizeSession, type QuickSession } from '../lib/quickEntry'
import { t } from '../i18n/fr'

const isTextInputWithValue = (el: EventTarget | null) =>
  el instanceof HTMLInputElement && el.value.length > 0

/**
 * « Ajouter mes cartes » : entrer une collection existante, carte par carte.
 * Chaque Entrée ajoute +1 tout de suite (aucun paquet n'est enregistré). Résumé à la fin de la séance.
 */
export function QuickEntry() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { celebrate } = useCelebration()
  const q = t.quick

  const base = useRepoQuery(async (r) => ({ sets: await r.listSets(), lastSetId: await r.getMeta<string>('lastSetId') }), [])
  const [setId, setSetId] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [session, setSession] = useState<QuickSession>(emptySession)
  const inputRef = useRef<HTMLInputElement>(null)
  /** Quantités au début de la séance (pour savoir quelles sections elle a complétées). */
  const startQty = useRef<Map<string, number> | null>(null)
  /** Les ajouts et annulations passent un à un, dans l'ordre (Entrée tapée vite). */
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  /** Copie synchrone de la séance : les tâches de la file la lisent sans attendre un nouveau rendu. */
  const sessionRef = useRef(session)

  useEffect(() => {
    if (!base || setId) return
    const wanted = params.get('set') ?? base.lastSetId
    const found = base.sets.find((s) => s.id === wanted) ?? base.sets[0]
    if (found) setSetId(found.id)
  }, [base, params, setId])

  const content = useRepoQuery((r) => (setId ? r.getSetContent(setId) : Promise.resolve(undefined)), [setId])
  const cards = useMemo(() => (content ? sortCards(content.cards) : []), [content])
  const cardById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards])
  const map = useMemo(() => toHoldingMap(content?.holdings ?? []), [content])
  const contentRef = useRef(content)
  useEffect(() => {
    contentRef.current = content
  }, [content])

  const enqueue = (job: () => Promise<void>) => {
    queue.current = queue.current.then(job, job)
    return queue.current
  }

  const add = (card: Card) => {
    setText('')
    setError(null)
    if (!startQty.current) startQty.current = new Map(content?.holdings.map((h) => [h.cardId, h.quantity]) ?? [])
    void enqueue(async () => {
      const quantity = await repo.quickAdd(card.id)
      sessionRef.current = addEntry(sessionRef.current, card.id, quantity)
      setSession(sessionRef.current)
      setStatus(null)
    })
  }

  const undo = useCallback((key?: number) => {
    void enqueue(async () => {
      const { session: next, removed } = removeEntry(sessionRef.current, key)
      if (!removed) return
      sessionRef.current = next
      setSession(next)
      await repo.undoQuickAdd(removed.cardId)
      const c = contentRef.current?.cards.find((x) => x.id === removed.cardId)
      setStatus(c ? q.undone(c.number, c.player) : null)
    })
    inputRef.current?.focus()
  }, [q])

  /** Fin de séance : un seul résumé (cartes ajoutées, base, sections complétées, jalons). */
  const finish = useCallback(async () => {
    await queue.current
    const s = sessionRef.current
    const id = contentRef.current?.set.id
    if (!s.entries.length || !id) return
    const start = startQty.current
    sessionRef.current = emptySession()
    setSession(emptySession())
    startQty.current = null
    const fresh = await repo.getSetContent(id)
    if (!fresh) return
    const { added, completed } = summarizeSession(s, fresh.sections, fresh.cards, (cid) => start?.get(cid) ?? 0)
    const baseSection = fresh.sections.find((x) => x.kind === 'base')
    const owned = new Set(fresh.holdings.filter((h) => h.quantity > 0).map((h) => h.cardId))
    const baseCards = baseSection ? fresh.cards.filter((c) => c.sectionId === baseSection.id) : []
    const baseLine = baseSection
      ? q.baseLine(baseSection.name, baseCards.filter((c) => owned.has(c.id)).length, baseCards.length)
      : ''
    await repo.setMeta('lastSetId', id)
    await celebrate({ completed, summary: q.summary(added, baseLine) })
  }, [celebrate, q])

  // Quitter l'écran termine la séance.
  const finishRef = useRef(finish)
  useEffect(() => {
    finishRef.current = finish
  }, [finish])
  useEffect(() => () => void finishRef.current(), [])

  // Ctrl+Z / ⌘Z : annule le dernier ajout (sauf pendant la frappe d'un numéro : on laisse le texte s'annuler).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') {
        if (isTextInputWithValue(e.target)) return
        e.preventDefault()
        undo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo])

  const changeSet = async (id: string) => {
    await finish()
    setSetId(id)
    setText('')
    setError(null)
    setStatus(null)
  }

  if (!base) return <p className="text-ink-2">{t.common.loading}</p>
  if (base.sets.length === 0)
    return (
      <>
        <PageHeader title={q.title} />
        <EmptyState
          icon="collection"
          text={t.pack.noSets}
          action={
            <ButtonLink to="/sets/nouveau" variant="cta" size="lg" icon="plus">
              {t.pack.createSet}
            </ButtonLink>
          }
        />
      </>
    )

  const last = session.entries[session.entries.length - 1]
  const lastCard = last ? cardById.get(last.cardId) : undefined

  return (
    <>
      <PageHeader title={q.title} subtitle={q.subtitle} back={setId ? `/sets/${setId}` : '/'} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <Panel>
          <label className="block max-w-xl">
            <span className="field-label">{t.pack.set}</span>
            <select className="input" value={setId} onChange={(e) => void changeSet(e.target.value)}>
              {base.sets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.year && !s.name.includes(s.year) ? ` (${s.year})` : ''}
                </option>
              ))}
            </select>
          </label>

          <div className="mt-6">
            <CardPicker
              id="quick-number"
              cards={cards}
              qtyOf={(id) => map.get(id)?.quantity ?? 0}
              text={text}
              onTextChange={(v) => {
                setText(v)
                setError(null)
              }}
              error={error}
              onPick={add}
              onUnknown={(raw) => setError(t.pack.unknown(raw))}
              inputRef={inputRef}
              label={t.pack.numberLabel}
              hint={q.numberHint}
            />
          </div>

          {/* Dernier ajout, en gros */}
          <div aria-live="polite" className="mt-5 min-h-[5.5rem]">
            {last && lastCard ? (
              <div
                className={`flex flex-wrap items-center gap-4 rounded-2xl border px-5 py-4 ${
                  entryKind(last.quantity) === 'new' ? 'border-owned/30 bg-owned-bg' : 'border-dbl/30 bg-dbl-bg'
                }`}
              >
                <span className="font-display tabular text-[1.6rem] font-bold">{lastCard.number}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[1.15rem] font-semibold">{lastCard.player}</span>
                  {lastCard.team && <span className="block truncate text-ink-2">{lastCard.team}</span>}
                </span>
                <KindChip quantity={last.quantity} />
              </div>
            ) : status ? (
              <p className="rounded-2xl border border-line px-5 py-4 text-ink-2">{status}</p>
            ) : null}
            {last && status && <p className="mt-2 text-ink-2">{status}</p>}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <span className="font-display tabular text-[1.5rem] font-bold text-navy">{q.counter(session.entries.length)}</span>
            <Button variant="secondary" icon="x" disabled={!session.entries.length} onClick={() => undo()} title={q.undoShortcut}>
              {q.undoLast}
            </Button>
            <span className="text-[0.92rem] text-ink-2">{q.undoShortcut}</span>
          </div>
          <p className="mt-3 flex items-start gap-2 text-[0.95rem] text-ink-2">
            <Icon name="info" className="mt-0.5 shrink-0" size={20} />
            {q.noStats}
          </p>

          <div className="mt-6">
            <Button
              variant="cta"
              size="lg"
              icon="check"
              onClick={async () => {
                const id = setId
                await finish()
                navigate(`/sets/${id}`)
              }}
            >
              {q.finish}
            </Button>
          </div>
        </Panel>

        <Panel>
          <h2 className="mb-3 text-xl font-bold">{q.sessionTitle}</h2>
          {session.entries.length === 0 ? (
            <p className="text-ink-2">{q.sessionEmpty}</p>
          ) : (
            <ol className="flex max-h-[60vh] flex-col divide-y divide-line overflow-auto">
              {[...session.entries].reverse().map((e) => {
                const c = cardById.get(e.cardId)
                if (!c) return null
                return (
                  <li key={e.key} className="flex min-h-14 items-center gap-3 py-2">
                    <span className="font-display tabular w-16 shrink-0 font-bold">{c.number}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{c.player}</span>
                    <KindChip quantity={e.quantity} small />
                    <button
                      type="button"
                      aria-label={q.undoRow(c.number)}
                      title={q.undoRow(c.number)}
                      onClick={() => undo(e.key)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-2 hover:bg-danger-bg hover:text-danger"
                    >
                      <Icon name="x" />
                    </button>
                  </li>
                )
              })}
            </ol>
          )}
        </Panel>
      </div>
    </>
  )
}

function KindChip({ quantity, small = false }: { quantity: number; small?: boolean }) {
  const isNew = entryKind(quantity) === 'new'
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full font-bold whitespace-nowrap text-white ${
        isNew ? 'bg-owned' : 'bg-dbl'
      } ${small ? 'px-2.5 py-0.5 text-[0.82rem]' : 'px-3.5 py-1.5 text-[1rem]'}`}
    >
      {isNew && <Icon name="sparkle" size={small ? 14 : 18} />}
      {isNew ? t.quick.added(quantity) : t.quick.double(quantity)}
    </span>
  )
}
