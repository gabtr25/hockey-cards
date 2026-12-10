import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { repo, type Section } from '../data/repository'
import { computeMilestones, newMilestones, type Milestone } from '../lib/milestones'
import { Button } from './ui'
import { Icon } from './Icon'
import { milestoneLabel } from './milestoneLabel'
import { t } from '../i18n/fr'

interface CelebrationCtx {
  /**
   * À appeler après un paquet ou un échange : fête les sections complétées par ce paquet
   * et les nouveaux jalons (une seule fois chacun).
   */
  celebrate: (opts?: { completed?: Section[]; summary?: string }) => Promise<void>
  /** Marque en silence tous les jalons atteints comme vus (premier lancement, import, démo). */
  syncSilently: () => Promise<void>
}

const Ctx = createContext<CelebrationCtx>({ celebrate: async () => {}, syncSilently: async () => {} })
// eslint-disable-next-line react-refresh/only-export-components
export const useCelebration = () => useContext(Ctx)

async function currentMilestones() {
  const [snap, packs, trades] = await Promise.all([repo.getSnapshot({ includeArchived: true }), repo.listPacks(), repo.listTrades()])
  return computeMilestones({ ...snap, packs, trades })
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Confettis dessinés dans un canevas placé DANS la boîte de dialogue (couche supérieure du navigateur). */
async function throwConfetti(canvas: HTMLCanvasElement | null) {
  if (prefersReducedMotion() || !canvas) return
  try {
    const confetti = (await import('canvas-confetti')).default.create(canvas, { resize: true })
    const colors = ['#C8102E', '#0F2A44', '#B8860B', '#FFFFFF']
    confetti({ particleCount: 70, spread: 70, startVelocity: 35, origin: { y: 0.35 }, colors })
    setTimeout(() => confetti({ particleCount: 40, spread: 100, startVelocity: 25, origin: { y: 0.3 }, colors }), 250)
  } catch {
    /* hors ligne avant le premier chargement : pas de confettis, pas grave */
  }
}

interface Fresh {
  sections: Section[]
  milestones: Milestone[]
  /** Résumé d'une séance « Ajouter mes cartes ». */
  summary?: string
}

export function CelebrationProvider({ children }: { children: ReactNode }) {
  const [fresh, setFresh] = useState<Fresh | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const syncSilently = useCallback(async () => {
    await repo.setMeta('seenMilestones', (await currentMilestones()).map((m) => m.id))
  }, [])

  // Premier lancement : les jalons déjà atteints sont marqués comme vus, sans avalanche de fêtes.
  useEffect(() => {
    void (async () => {
      if ((await repo.getMeta('seenMilestones')) === undefined) await syncSilently()
    })()
  }, [syncSilently])

  const celebrate = useCallback(async (opts?: { completed?: Section[]; summary?: string }) => {
    const seen = (await repo.getMeta<string[]>('seenMilestones')) ?? []
    const all = await currentMilestones()
    const milestones = newMilestones(all, seen)
    // La base complétée a déjà son jalon : pas besoin de l'annoncer deux fois.
    const baseDone = new Set(milestones.flatMap((m) => (m.kind === 'baseComplete' ? [m.section.id] : [])))
    const sections = (opts?.completed ?? []).filter((s) => !baseDone.has(s.id))
    if (milestones.length) await repo.setMeta('seenMilestones', [...new Set([...seen, ...milestones.map((m) => m.id)])])
    if (sections.length || milestones.length || opts?.summary) setFresh({ sections, milestones, summary: opts?.summary })
  }, [])

  useEffect(() => {
    const d = dialogRef.current
    if (fresh && d && !d.open) {
      d.showModal()
      // Un simple résumé, sans section complétée ni jalon : pas de confettis.
      if (fresh.sections.length || fresh.milestones.length) void throwConfetti(canvasRef.current)
    }
  }, [fresh])

  const close = () => {
    dialogRef.current?.close()
    setFresh(null)
  }

  const c = t.celebrate
  return (
    <Ctx.Provider value={{ celebrate, syncSilently }}>
      {children}
      <dialog
        ref={dialogRef}
        onCancel={(e) => {
          e.preventDefault()
          close()
        }}
        aria-labelledby="celebrate-title"
        className="m-auto w-[min(92vw,520px)] rounded-[20px] border border-line bg-white p-0 text-ink backdrop:bg-ink/50"
      >
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 h-screen w-screen" />
        {fresh && (
          <div className="relative p-6 text-center md:p-8">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gold-bg text-gold-ink">
              <Icon name={fresh.sections.length || fresh.milestones.length ? 'trophy' : 'check'} size={34} />
            </div>
            <h2 id="celebrate-title" className="text-[1.9rem] font-bold text-navy">
              {c.title}
            </h2>
            {fresh.summary && <p className="font-display tabular mt-2 text-[1.3rem] font-semibold">{fresh.summary}</p>}
            <ul className="mt-4 flex flex-col gap-3">
              {fresh.sections.map((s) => (
                <li key={s.id} className="font-display text-xl font-bold">
                  {c.sectionDone(s.name)}
                </li>
              ))}
              {fresh.milestones.map((m) => (
                <li key={m.id}>
                  <span className="block text-sm font-semibold tracking-wide text-gold-ink uppercase">{c.milestone}</span>
                  <span className="font-display text-xl font-bold">{milestoneLabel(m)}</span>
                </li>
              ))}
            </ul>
            <Button variant="cta" size="lg" className="mt-7" onClick={close} autoFocus>
              {c.close}
            </Button>
          </div>
        )}
      </dialog>
    </Ctx.Provider>
  )
}
