import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from './ui'
import { Icon } from './Icon'
import { t } from '../i18n/fr'

export const PRINT_LAYOUTS = ['checklist', 'missing', 'doubles', 'binder'] as const
export type PrintLayout = (typeof PRINT_LAYOUTS)[number]

/** Menu « Imprimer » d'un set : choisit le document, ouvre l'aperçu. */
export function PrintMenu({ setId }: { setId: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <Button variant="secondary" size="lg" icon="print" aria-expanded={open} aria-controls="print-menu" onClick={() => setOpen((o) => !o)}>
        {t.print.menu}
        <Icon name="chevronDown" size={20} />
      </Button>
      {open && (
        <ul
          id="print-menu"
          aria-label={t.print.menuLabel}
          className="absolute right-0 z-40 mt-2 w-[min(90vw,24rem)] rounded-2xl border border-line bg-white p-2 shadow-xl"
        >
          {PRINT_LAYOUTS.map((l) => (
            <li key={l}>
              <Link
                to={`/sets/${setId}/imprimer?doc=${l}`}
                className="flex flex-col rounded-xl px-4 py-3 hover:bg-navy-soft focus-visible:bg-navy-soft"
              >
                <span className="font-semibold text-navy">{t.print.layouts[l]}</span>
                <span className="text-[0.92rem] text-ink-2">{t.print.layoutHints[l]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
