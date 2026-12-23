import type { Section } from '../data/db'
import { formatOdds, isRareSection, statusOf } from '../lib/collection'
import { Badge } from './ui'
import { Icon } from './Icon'
import { t } from '../i18n/fr'

/** Barre de progression (vert « possédée »). */
export function ProgressBar({ owned, total, label, thin = false }: { owned: number; total: number; label: string; thin?: boolean }) {
  const pct = total ? Math.round((owned / total) * 100) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={owned}
      aria-valuetext={`${owned} / ${total}`}
      className={`w-full overflow-hidden rounded-full bg-navy-soft ${thin ? 'h-2' : 'h-3'}`}
    >
      <div className="h-full rounded-full bg-owned transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Puce de statut : Manquante / Possédée / Double ×n. */
export function StatusChip({ quantity }: { quantity: number }) {
  const s = statusOf(quantity)
  if (s === 'missing') return <Badge tone="missing">{t.status.missing}</Badge>
  if (s === 'owned') return <Badge tone="owned">{t.status.owned}</Badge>
  return <Badge tone="double">{t.status.double(quantity - 1)}</Badge>
}

/** Puce « Nouvelle ! » (vert) ou « Double » (bleu) pour un paquet ou un échange. */
export function NewDoubleChip({ kind }: { kind: 'new' | 'double' }) {
  return kind === 'new' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-owned px-3 py-1 text-[0.85rem] font-bold whitespace-nowrap text-white">
      <Icon name="sparkle" size={16} />
      {t.status.new}
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-dbl px-3 py-1 text-[0.85rem] font-bold whitespace-nowrap text-white">
      {t.status.dbl}
    </span>
  )
}

/** Type de section, cote, badge doré si rare et remarque de la section. */
export function SectionMeta({ section }: { section: Pick<Section, 'kind' | 'odds' | 'note'> }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {section.kind !== 'base' && <Badge tone="neutral">{t.kinds[section.kind]}</Badge>}
      {section.odds && <Badge tone={isRareSection(section) ? 'gold' : 'neutral'}>{t.checklist.oddsLabel(formatOdds(section.odds))}</Badge>}
      {isRareSection(section) && (
        <Badge tone="gold">
          <Icon name="star" size={14} className="mr-1" />
          {t.status.rare}
        </Badge>
      )}
      {section.note && <span className="text-[0.9rem] text-ink-2">{section.note}</span>}
    </span>
  )
}

/** Contrôle de quantité : − / nombre / +, grosses cibles. */
export function QtyControl({
  quantity,
  onChange,
  label,
}: {
  quantity: number
  onChange: (delta: number) => void
  label: string
}) {
  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={label}>
      <button
        type="button"
        tabIndex={-1}
        onClick={() => onChange(-1)}
        disabled={quantity <= 0}
        aria-label={t.common.decrease}
        className="flex h-11 w-11 md:h-9 md:w-9 items-center justify-center rounded-xl border border-line bg-white text-navy hover:border-navy hover:bg-navy-soft disabled:cursor-not-allowed disabled:opacity-35"
      >
        <Icon name="minus" />
      </button>
      <span
        aria-live="polite"
        className={`font-display tabular w-9 text-center text-[1.3rem] font-bold ${quantity === 0 ? 'text-ink-2/60' : 'text-ink'}`}
      >
        {quantity}
      </span>
      <button
        type="button"
        tabIndex={-1}
        onClick={() => onChange(1)}
        aria-label={t.common.increase}
        className="flex h-11 w-11 md:h-9 md:w-9 items-center justify-center rounded-xl border border-line bg-white text-navy hover:border-navy hover:bg-navy-soft"
      >
        <Icon name="plus" />
      </button>
    </div>
  )
}
