import { MessageSquare } from 'lucide-react'
import { Suspense, lazy, useEffect, useState } from 'react'
import { getHighs } from './state/highs'
import { parseUrl, useStore } from './state/store'
import { HQOverlay } from './ui/hq/HQOverlay'
import { LabOverlay } from './ui/lab/LabOverlay'
import { AccessibleWorld } from './ui/shell/AccessibleWorld'
import { Analyst } from './ui/shell/Analyst'
import { CameraDock } from './ui/shell/CameraDock'
import { Drawer } from './ui/shell/Drawer'
import { Inspector } from './ui/shell/Inspector'
import { Kpis } from './ui/shell/Kpis'
import { MobileNav } from './ui/shell/MobileNav'
import { Rail } from './ui/shell/Rail'
import { TimeDock } from './ui/shell/TimeDock'
import { TopBar } from './ui/shell/TopBar'
import { Tour } from './ui/shell/Tour'
import { webglAvailable } from './world/Stage'

const Stage = lazy(() => import('./world/Stage'))

function useMedia(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const f = () => setM(mq.matches)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [q])
  return m
}

function routeFromLocation() {
  const base = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '')
  const path = window.location.pathname.startsWith(base) ? window.location.pathname.slice(base.length) : window.location.pathname
  return parseUrl(path)
}

export default function App() {
  const mobile = useMedia('(max-width: 767px)')
  const lang = useStore((s) => s.lang)
  const scene = useStore((s) => s.scene)
  const view = useStore((s) => s.view)
  const selection = useStore((s) => s.selection)
  const analystOpen = useStore((s) => s.analystOpen)
  const reduced = useStore((s) => s.reducedMotion)
  const set = useStore((s) => s.set)
  const [gl] = useState(() => webglAvailable())
  const [sheet, setSheet] = useState(false)

  useEffect(() => {
    const qs = new URLSearchParams(window.location.search)
    if (qs.get('tour') === '0') set({ tourDone: true })
    const q = qs.get('quality')
    if (q === 'low' || q === 'balanced' || q === 'high') set({ quality: q })
    if (qs.get('lang') === 'ar' || qs.get('lang') === 'en') set({ lang: qs.get('lang') as 'ar' | 'en' })
    const apply = () => set({ ...routeFromLocation(), selection: null })
    apply()
    window.addEventListener('popstate', apply)

    return () => window.removeEventListener('popstate', apply)
  }, [set])
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.title = lang === 'ar' ? 'ثرايف نكست · عالم النقد' : 'THIRVIVE NEXT · Cash World'
  }, [lang])

  const show3d = gl && view === '3d'
  const city = scene === 'city'
  return (
    <div className={`fixed inset-0 flex bg-ink text-text ${reduced ? 'reduce-motion' : ''}`}>
      <div inert className="contents"><Rail /></div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div inert><TopBar mobile={mobile} /></div>
        <main className="relative min-h-0 flex-1 overflow-hidden">
          <div inert={city} className="absolute inset-0 isolate z-0">
            {show3d ? (
              <Suspense fallback={<div className="grid h-full place-items-center text-muted">Loading 3D world…</div>}>
                <Stage compact={mobile} />
              </Suspense>
            ) : city ? (
              <AccessibleWorld reason={!gl ? 'WebGL is unavailable — showing the accessible list view of the same financial model.' : undefined} />
            ) : null}
          </div>
          {city && (
            <div inert className="pointer-events-none absolute inset-0 z-10 flex flex-col p-2.5 md:p-4">
              <div className={`flex min-h-0 flex-1 gap-4`}>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Kpis compact={mobile} />
                  <div className="flex-1" />
                  <div className="mb-2 flex justify-end">
                    <CameraDock />
                  </div>
                  {!mobile && <TimeDock compact={false} />}
                </div>
                {!mobile && (selection || analystOpen) && <aside className="pointer-events-auto flex w-[340px] shrink-0 flex-col xl:w-[360px]">{selection ? <Inspector /> : <Analyst onClose={() => set({ analystOpen: false })} />}</aside>}
              </div>
              {mobile && (
                <div className="pointer-events-auto mt-2 space-y-2">
                  {selection && (
                    <div className="max-h-[52vh] overflow-hidden">
                      <Inspector />
                    </div>
                  )}
                  <TimeDock compact />
                </div>
              )}
              {!mobile && !selection && !analystOpen && (
                <button onClick={() => set({ analystOpen: true })} className="glass pointer-events-auto absolute end-4 top-[108px] flex items-center gap-2 rounded-xl px-3 py-2 text-[12.5px] text-white">
                  <MessageSquare size={15} /> Analyst
                </button>
              )}
              {mobile && !selection && (
                <button onClick={() => setSheet(true)} aria-label="Open analyst" className="pointer-events-auto absolute end-3 top-[96px] grid h-11 w-11 place-items-center rounded-full bg-blue text-white shadow-[0_0_18px_#2f7bff99]">
                  <MessageSquare size={18} />
                </button>
              )}
            </div>
          )}
          {scene === 'hq' && <div className="absolute inset-0 z-10"><HQOverlay mobile={mobile} /></div>}
          {scene === 'lab' && <div className="pointer-events-none absolute inset-0 z-10"><LabOverlay mobile={mobile} fallback={!show3d} /></div>}
          {mobile && sheet && (
            <div className="absolute inset-0 z-40 flex flex-col bg-[#020611]/70 p-2 pt-10" role="dialog" aria-label="Analyst">
              <div className="min-h-0 flex-1">
                <Analyst onClose={() => setSheet(false)} />
              </div>
            </div>
          )}
          <Drawer mobile={mobile} />
          {city && <Tour />}
        </main>
        <div inert><MobileNav /></div>
      </div>
    </div>
  )
}
