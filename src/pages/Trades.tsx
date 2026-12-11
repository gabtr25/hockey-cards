import { repo, type Card, type CardSet } from '../data/repository'
import { useRepoQuery } from '../hooks/useRepo'
import { Button, ButtonLink, EmptyState, PageHeader } from '../components/ui'
import { Icon } from '../components/Icon'
import { useConfirm, useToast } from '../components/feedback'
import { formatDate, nbSeason } from '../lib/format'
import { t } from '../i18n/fr'

export function Trades() {
  const confirm = useConfirm()
  const toast = useToast()
  const data = useRepoQuery(
    async (r) => ({ trades: await r.listTrades(), snap: await r.getSnapshot({ includeArchived: true }) }),
    [],
  )
  const x = t.trades

  if (!data) return <p className="text-ink-2">{t.common.loading}</p>
  const cardById = new Map(data.snap.cards.map((c) => [c.id, c]))
  const setById = new Map(data.snap.sets.map((s) => [s.id, s]))

  const onDelete = async (id: string) => {
    const ok = await confirm({ title: x.deleteTitle, text: x.deleteText, confirmLabel: x.deleteConfirm, cancelLabel: x.deleteKeep, danger: true })
    if (!ok) return
    await repo.deleteTrade(id)
    toast(x.deleted)
  }

  return (
    <>
      <PageHeader
        title={x.title}
        subtitle={x.subtitle}
        actions={
          data.trades.length > 0 &&
          data.snap.sets.length > 0 && (
            <ButtonLink to="/echanges/nouveau" variant="cta" size="lg" icon="plus">
              {x.newTrade}
            </ButtonLink>
          )
        }
      />
      {data.trades.length === 0 ? (
        <EmptyState
          icon="trade"
          title={x.emptyTitle}
          text={x.emptyText}
          action={
            data.snap.sets.length > 0 && (
              <ButtonLink to="/echanges/nouveau" variant="cta" size="lg" icon="plus">
                {x.newTrade}
              </ButtonLink>
            )
          }
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {data.trades.map((tr) => (
            <li key={tr.id} className="card p-5 md:p-6">
              <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                <h2 className="text-[1.3rem] font-bold">{formatDate(tr.date)}</h2>
                <span className="inline-flex items-center gap-1.5 text-ink-2">
                  <Icon name="user" size={20} />
                  {tr.partner ? x.with(tr.partner) : x.noPartner}
                </span>
                <Button variant="ghost" icon="trash" className="ml-auto !text-danger" onClick={() => void onDelete(tr.id)}>
                  {x.delete}
                </Button>
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                <TradeSide title={x.gave} ids={tr.gave} cardById={cardById} setById={setById} tone="give" />
                <TradeSide title={x.got} ids={tr.got} cardById={cardById} setById={setById} tone="get" />
              </div>
              {tr.notes && <p className="mt-4 text-ink-2 italic">{tr.notes}</p>}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function TradeSide({
  title,
  ids,
  cardById,
  setById,
  tone,
}: {
  title: string
  ids: string[]
  cardById: Map<string, Card>
  setById: Map<string, CardSet>
  tone: 'give' | 'get'
}) {
  return (
    <div className="rounded-2xl border border-line bg-page/60 p-4">
      <h3 className="mb-2 flex items-center gap-2 text-[1.05rem] font-bold">
        <Icon name={tone === 'give' ? 'upload' : 'download'} size={20} className={tone === 'give' ? 'text-red' : 'text-owned'} />
        {title} <span className="font-normal text-ink-2">· {t.common.cards(ids.length)}</span>
      </h3>
      {ids.length === 0 ? (
        <p className="text-ink-2">—</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {ids.map((id, i) => {
            const c = cardById.get(id)
            return (
              <li key={`${id}-${i}`} className="flex items-baseline gap-3">
                <span className="font-display tabular w-16 shrink-0 font-bold">{c?.number ?? '?'}</span>
                <span className="min-w-0 flex-1 truncate">{c ? c.player : t.common.deletedCard}</span>
                {c && <span className="hidden truncate text-[0.9rem] text-ink-2 sm:block">{nbSeason(setById.get(c.setId)?.name ?? '')}</span>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
