import { Crosshair, Map, Minus, Plus, RotateCcw } from 'lucide-react'
import { LEVEL_COLOR } from '../format'
import { useT } from '../kit'

const cmd = (d: string) => window.dispatchEvent(new CustomEvent('thirvive-camera', { detail: d }))

export function CameraDock() {
  const { t } = useT()
  return (
    <div className="pointer-events-auto flex items-center gap-2">
      <div className="glass hidden items-center gap-3 rounded-xl px-3 py-2 text-[11.5px] text-[#d6e4f7] lg:flex">
        {(['safe', 'watch', 'pressure', 'critical'] as const).map((l) => (
          <span key={l} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: LEVEL_COLOR[l] }} />
            {t(l === 'safe' ? 'healthy' : l)}
          </span>
        ))}
        <span className="flex items-center gap-1.5 border-s border-line ps-3">
          <span className="h-2.5 w-2.5 rounded-full border border-dashed border-[#9fb3cf]" /> {t('conditional')}
        </span>
      </div>
      <div className="glass flex overflow-hidden rounded-xl">
        {[
          { d: 'home', icon: Crosshair, l: 'Reset view' },
          { d: 'in', icon: Plus, l: 'Zoom in' },
          { d: 'out', icon: Minus, l: 'Zoom out' },
          { d: 'right', icon: RotateCcw, l: 'Orbit' },
          { d: 'top', icon: Map, l: 'Top view' },
        ].map((b) => (
          <button key={b.d} onClick={() => cmd(b.d)} aria-label={b.l} title={b.l} className="grid h-9 w-9 place-items-center border-e border-line/60 text-[#cfe0f7] last:border-0 hover:bg-raised/60 hover:text-white">
            <b.icon size={15} />
          </button>
        ))}
      </div>
    </div>
  )
}
