import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Icon } from './Icon'
import { t } from '../i18n/fr'

const HOUR = 60 * 60 * 1000

/** Écrans de saisie : on n'y propose jamais de recharger (paquet, échange ou set en cours). */
const isEntryScreen = (path: string) =>
  path === '/paquet' || path === '/ajouter' || path === '/echanges/nouveau' || path === '/sets/nouveau' || /^\/sets\/[^/]+\/modifier$/.test(path)

/**
 * Inscrit le service worker et affiche un bandeau discret quand une nouvelle version est prête.
 * La mise à jour (rechargement) ne se fait que sur clic, et jamais pendant une saisie.
 */
export function UpdateBanner() {
  const { pathname } = useLocation()
  const [later, setLater] = useState(false)
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Vérifie les mises à jour toutes les heures si l'application reste ouverte.
      if (reg) setInterval(() => void reg.update().catch(() => {}), HOUR)
    },
  })

  // « Plus tard » : on le reproposera au prochain changement d'écran.
  useEffect(() => setLater(false), [pathname])

  if (!needRefresh || later || isEntryScreen(pathname)) return null

  return (
    <div
      role="status"
      className="fixed inset-x-3 top-3 z-[60] flex flex-wrap items-center gap-3 rounded-2xl border border-navy/30 bg-white p-4 shadow-lg md:inset-x-auto md:top-auto md:right-8 md:bottom-8 md:w-[34rem]"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy-soft text-navy">
        <Icon name="sparkle" size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-bold">{t.pwa.updateTitle}</p>
        <p className="text-sm text-ink-2">{t.pwa.updateText}</p>
      </div>
      <div className="ml-auto flex shrink-0 gap-2">
        <button
          type="button"
          onClick={() => setLater(true)}
          className="min-h-11 rounded-xl px-3 font-semibold text-ink-2 hover:bg-page"
        >
          {t.pwa.updateLater}
        </button>
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className="min-h-11 rounded-xl bg-navy px-4 font-semibold text-white hover:bg-navy-2"
        >
          {t.pwa.updateButton}
        </button>
      </div>
    </div>
  )
}
