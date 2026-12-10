import { NavLink, Outlet } from 'react-router'
import { Icon, type IconName } from './Icon'
import { UpdateBanner } from './UpdateBanner'
import { t } from '../i18n/fr'

interface NavItem {
  to: string
  label: string
  short: string
  icon: IconName
}

const items: NavItem[] = [
  { to: '/', label: t.nav.collections, short: t.nav.collections, icon: 'collection' },
  { to: '/paquet', label: t.nav.pack, short: t.nav.packShort, icon: 'pack' },
  { to: '/listes', label: t.nav.lists, short: t.nav.listsShort, icon: 'list' },
  { to: '/echanges', label: t.nav.trades, short: t.nav.trades, icon: 'trade' },
  { to: '/reglages', label: t.nav.settings, short: t.nav.settings, icon: 'settings' },
]

export function Layout() {
  return (
    <div className="min-h-screen md:flex">
      {/* Barre latérale — ordinateur / tablette */}
      <aside className="sticky top-0 hidden h-screen w-[250px] shrink-0 flex-col bg-navy text-white md:flex">
        <div className="flex items-center gap-3 px-6 pt-7 pb-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white">
            <Icon name="collection" size={24} />
          </div>
          <div className="font-display text-[1.2rem] leading-tight font-bold">{t.app.name}</div>
        </div>
        <nav aria-label={t.nav.mainMenu} className="flex flex-col gap-1 px-3">
          {items.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.to === '/'}
              className={({ isActive }) =>
                `flex min-h-12 items-center gap-3 rounded-xl px-4 font-semibold transition-colors ${
                  isActive ? 'bg-white text-navy' : 'text-on-navy hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon name={it.icon} />
              {it.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto px-6 pb-6 text-sm text-on-navy">{t.app.tagline}</div>
      </aside>

      {/* Contenu */}
      <main className="min-w-0 flex-1 px-4 pt-6 pb-28 md:px-10 md:pt-10 md:pb-12">
        <div className="mx-auto max-w-[1200px]">
          <Outlet />
        </div>
      </main>

      <UpdateBanner />

      {/* Barre d'onglets — mobile */}
      <nav
        aria-label={t.nav.mainMenu}
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-white/10 bg-navy pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.to === '/'}
            className={({ isActive }) =>
              `flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-[0.78rem] font-semibold ${
                isActive ? 'text-white' : 'text-on-navy'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon name={it.icon} size={24} />
                <span className={isActive ? 'border-b-2 border-red' : 'border-b-2 border-transparent'}>{it.short}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
