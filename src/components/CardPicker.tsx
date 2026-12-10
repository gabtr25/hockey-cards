import { useMemo, useState, type RefObject } from 'react'
import type { Card } from '../data/db'
import { Button } from './ui'
import { Icon } from './Icon'
import { findByNumber, matchesQuery } from '../lib/cardNumber'
import { t } from '../i18n/fr'

const MAX_SUGGESTIONS = 8

/**
 * Saisie d'un numéro de carte avec suggestions (numéro, joueur, équipe, autres orthographes).
 * Entrée choisit la suggestion surlignée ou le numéro exact; sinon `onUnknown`.
 * Utilisé par « Ouvrir un paquet » et « Ajouter mes cartes ».
 */
export function CardPicker({
  id,
  cards,
  qtyOf,
  text,
  onTextChange,
  error,
  onPick,
  onUnknown,
  inputRef,
  label,
  hint,
}: {
  id: string
  /** Cartes du set, triées. */
  cards: Card[]
  qtyOf: (cardId: string) => number
  text: string
  onTextChange: (v: string) => void
  error: string | null
  onPick: (card: Card) => void
  onUnknown: (raw: string) => void
  inputRef: RefObject<HTMLInputElement | null>
  label: string
  hint: string
}) {
  const p = t.pack
  const [highlight, setHighlight] = useState(-1)
  const suggestions = useMemo(
    () => (text.trim() ? cards.filter((c) => matchesQuery(c, text)).slice(0, MAX_SUGGESTIONS) : []),
    [cards, text],
  )
  const showList = text.trim().length > 0 && suggestions.length > 0

  const pick = (card: Card) => {
    setHighlight(-1)
    onPick(card)
    inputRef.current?.focus()
  }

  const submit = () => {
    if (!text.trim()) return
    const chosen = highlight >= 0 ? suggestions[highlight] : findByNumber(cards, text)
    if (chosen) pick(chosen)
    else onUnknown(text.trim())
  }

  return (
    <div>
      <label htmlFor={id} className="field-label text-[1.1rem]">
        {label}
      </label>
      <div className="flex gap-3">
        <div className="relative flex-1">
          <input
            id={id}
            ref={inputRef}
            autoFocus
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-expanded={showList}
            aria-controls={`${id}-suggestions`}
            aria-activedescendant={highlight >= 0 ? `${id}-sugg-${highlight}` : undefined}
            aria-invalid={!!error || undefined}
            aria-describedby={`${id}-hint ${id}-error`}
            className={`input font-display min-h-14 text-[1.4rem] font-semibold ${error ? 'border-danger' : ''}`}
            placeholder={p.numberPlaceholder}
            value={text}
            onChange={(e) => {
              onTextChange(e.target.value)
              setHighlight(-1)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                submit()
              } else if (e.key === 'ArrowDown' && suggestions.length) {
                e.preventDefault()
                setHighlight((h) => Math.min(h + 1, suggestions.length - 1))
              } else if (e.key === 'ArrowUp' && suggestions.length) {
                e.preventDefault()
                setHighlight((h) => Math.max(h - 1, -1))
              } else if (e.key === 'Escape') {
                onTextChange('')
              }
            }}
          />
          {showList && (
            <ul
              id={`${id}-suggestions`}
              role="listbox"
              aria-label={p.suggestions}
              className="absolute inset-x-0 top-full z-30 mt-1 max-h-[24rem] overflow-auto rounded-2xl border border-line bg-white py-1 shadow-xl"
            >
              {suggestions.map((c, i) => {
                const q = qtyOf(c.id)
                return (
                  <li
                    key={c.id}
                    id={`${id}-sugg-${i}`}
                    role="option"
                    aria-selected={i === highlight}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      pick(c)
                    }}
                    onMouseEnter={() => setHighlight(i)}
                    className={`flex min-h-12 cursor-pointer items-center gap-4 px-4 ${i === highlight ? 'bg-navy-soft' : ''}`}
                  >
                    <span className="font-display tabular w-20 shrink-0 font-bold">{c.number}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{c.player}</span>
                    <span className="hidden truncate text-ink-2 lg:block">{c.team}</span>
                    <span className={`shrink-0 text-sm font-semibold ${q ? 'text-dbl-ink' : 'text-owned'}`}>
                      {q ? t.trades.youHave(q) : t.status.missing}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <Button variant="primary" size="lg" icon="plus" onClick={submit}>
          {p.addButton}
        </Button>
      </div>
      <p id={`${id}-hint`} className="mt-1.5 text-[0.95rem] text-ink-2">
        {hint}
      </p>
      <p id={`${id}-error`} role="alert" className="font-semibold text-danger">
        {error && (
          <span className="mt-1 flex items-start gap-2">
            <Icon name="alert" className="mt-0.5 shrink-0" />
            {error}
          </span>
        )}
      </p>
    </div>
  )
}
