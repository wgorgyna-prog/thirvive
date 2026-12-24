import {switchTo} from '../../../../src/foundation.mjs'
import { Suspense, useEffect, useRef } from 'react'
import { useStore, type Panel } from '../../state/store'
import {lazy} from 'react'
const Governed=lazy(()=>import('../panels/Actions'))
import { CloseBtn, useT } from '../kit'
import { NAV } from './nav'
import { PANELS } from '../panels'

export function Drawer({ mobile }: { mobile: boolean }) {
  const { t } = useT()
  const panel = useStore((s) => s.panel)
  const openPanel = useStore((s) => s.openPanel)
  const lang=useStore(st=>st.lang)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (panel) ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && useStore.getState().panel && switchTo(panel==='evidence'?'professional':'universe',useStore.getState().lang,panel!=='evidence')
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel, openPanel])
  if (!panel) return null
  const item = NAV.flatMap((g) => g.items).find((i) => i.panel === panel)
  const Comp = panel==='actions'||panel==='outcomes'?Governed:PANELS[panel as Panel]
  return (
    <div className="absolute inset-0 z-40 flex justify-end" role="dialog" aria-modal="false" aria-label={item ? t(item.key) : panel}>
      <button aria-label={t('close')} tabIndex={-1} onClick={() => switchTo(panel==='evidence'?'professional':'universe',useStore.getState().lang,panel!=='evidence')} className="absolute inset-0 bg-[#020611]/55 backdrop-blur-[2px]" />
      <div ref={ref} tabIndex={-1} className={`glass-strong animate-rise relative flex h-full flex-col outline-none ${mobile ? 'w-full' : 'w-[min(860px,64vw)] rounded-s-2xl border-e-0'}`}>
        <header className="flex items-center gap-3 border-b border-line px-5 py-3.5">
          {item && <item.icon size={18} className="text-cyan" />}
          <h2 className="min-w-0 flex-1 truncate text-[17px] font-semibold text-white">{item ? t(item.key) : panel}</h2>
          {item && <span className="chip hidden bg-navy font-mono text-faint sm:inline-flex">module {item.module}</span>}
          <button className="chip text-cyan" onClick={()=>useStore.getState().set({lang:lang==='ar'?'en':'ar'})}>{lang==='ar'?'English':'العربية'}</button>
          <CloseBtn onClick={() => switchTo(panel==='evidence'?'professional':'universe',useStore.getState().lang,panel!=='evidence')} />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-5">
          <Suspense fallback={<div className="text-muted">…</div>}>{Comp ? <Comp /> : null}</Suspense>
        </div>
      </div>
    </div>
  )
}
