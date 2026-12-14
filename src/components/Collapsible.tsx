import type { ReactNode } from 'react'
import { Icon } from './Icon'

/**
 * Bloc repliable : en-tête cliquable (chevron, titre, détails, compte à droite) et contenu.
 * Partagé par la liste d'un set (sections) et « Doubles et manquantes » (sets et sections).
 * - card : carte blanche (section de la liste d'un set);
 * - navy : carte à en-tête bleu marine (set dans « Doubles et manquantes »);
 * - nested : bloc dans une carte, en-tête gris pâle (section dans « Doubles et manquantes »).
 */
export function Collapsible({
  panelId,
  collapsed,
  onToggle,
  title,
  meta,
  aside,
  children,
  variant = 'card',
  heading: Heading = 'h2',
  printCollapsed = false,
}: {
  panelId: string
  collapsed: boolean
  onToggle: () => void
  title: ReactNode
  meta?: ReactNode
  aside?: ReactNode
  children: ReactNode
  variant?: 'card' | 'navy' | 'nested'
  heading?: 'h2' | 'h3' | 'h4'
  /** Imprimer le contenu même replié (listes à imprimer). */
  printCollapsed?: boolean
}) {
  const header = {
    card: 'min-h-16 px-5 py-3 hover:bg-page/70',
    navy: 'min-h-14 bg-navy px-5 py-3 text-white hover:bg-navy/90',
    nested: 'min-h-12 bg-page/70 px-5 py-2.5 hover:bg-page',
  }[variant]
  const titleClass = {
    card: 'text-[1.25rem] font-bold',
    navy: 'text-[1.25rem] font-bold',
    nested: 'font-display text-[1.1rem] font-bold',
  }[variant]
  const Wrapper = variant === 'nested' ? 'div' : 'section'
  const wrapperClass = variant === 'nested' ? 'border-b border-line last:border-b-0' : 'card overflow-hidden'
  return (
    <Wrapper className={wrapperClass}>
      <Heading>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-controls={panelId}
          className={`flex w-full flex-wrap items-center gap-x-4 gap-y-2 text-left ${header} ${
            variant === 'nested' ? 'gap-x-3' : ''
          }`}
        >
          <Icon
            name={collapsed ? 'chevronRight' : 'chevronDown'}
            className={`no-print shrink-0 ${variant === 'navy' ? 'text-white' : 'text-navy'}`}
          />
          <span className={titleClass}>{title}</span>
          {meta}
          {aside && <span className="ml-auto flex items-center gap-3">{aside}</span>}
        </button>
      </Heading>
      {!collapsed ? (
        <div id={panelId}>{children}</div>
      ) : (
        printCollapsed && (
          <div id={panelId} className="hidden print:block">
            {children}
          </div>
        )
      )}
    </Wrapper>
  )
}
