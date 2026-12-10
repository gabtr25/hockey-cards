import { useId, useState, type ReactNode } from 'react'
import { Icon } from './Icon'

/** Bouton ⓘ qui affiche ou cache une explication juste en dessous. */
export function InfoToggle({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        title={label}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${open ? 'bg-navy-soft text-navy' : 'text-ink-2 hover:bg-page hover:text-navy'}`}
      >
        <Icon name="info" />
      </button>
      {open && (
        <p id={id} className="mt-2 basis-full rounded-xl bg-navy-soft px-4 py-3 text-[0.95rem] text-ink">
          {children}
        </p>
      )}
    </>
  )
}
