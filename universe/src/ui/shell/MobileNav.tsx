import { Building2, ClipboardList, FlaskConical, Gauge, Globe } from 'lucide-react'
import { useStore } from '../../state/store'
import { useT } from '../kit'

export function MobileNav() {
  const { t } = useT()
  const scene = useStore((s) => s.scene)
  const panel = useStore((s) => s.panel)
  const navigate = useStore((s) => s.navigate)
  const openPanel = useStore((s) => s.openPanel)
  const items = [
    { k: t('world'), icon: Globe, on: scene === 'city' && !panel, go: () => navigate('city') },
    { k: t('cashNow'), icon: Gauge, on: panel === 'cash-now', go: () => openPanel('cash-now') },
    { k: t('lab'), icon: FlaskConical, on: scene === 'lab', go: () => navigate('lab') },
    { k: 'HQ', icon: Building2, on: scene === 'hq', go: () => navigate('hq') },
    { k: t('decisions'), icon: ClipboardList, on: panel === 'actions' || panel === 'decisions' || panel === 'optimize', go: () => openPanel('optimize') },
  ]
  return (
    <nav aria-label="Primary mobile" className="relative z-40 grid h-[60px] shrink-0 grid-cols-5 border-t border-line-soft bg-[#050d20]/97 pb-[env(safe-area-inset-bottom)] md:hidden">
      {items.map((it) => (
        <button key={it.k} onClick={it.go} aria-current={it.on ? 'page' : undefined} className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] ${it.on ? 'text-cyan' : 'text-muted'}`}>
          <it.icon size={19} strokeWidth={1.8} />
          <span className="max-w-full truncate px-1">{it.k}</span>
        </button>
      ))}
    </nav>
  )
}
