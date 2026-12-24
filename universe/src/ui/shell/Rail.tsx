import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useActive } from '../../state/derived'
import { useStore } from '../../state/store'
import { useT } from '../kit'
import { Logo } from './Logo'
import { NAV, type NavItem } from './nav'

export function isActive(it: NavItem, scene: string, panel: string | null) {
  if (it.panel) return panel === it.panel
  return it.scene === scene && !panel
}

export function go(it: NavItem) {
  const st = useStore.getState()
  if (it.panel) st.openPanel(st.panel === it.panel ? null : it.panel)
  else if (it.scene) st.navigate(it.scene, null)
}

export function Rail() {
  const { t } = useT()
  const collapsed = useStore((s) => s.railCollapsed)
  const scene = useStore((s) => s.scene)
  const panel = useStore((s) => s.panel)
  const set = useStore((s) => s.set)
  const b = useActive()
  return (
    <nav aria-label="Primary" className={`relative z-30 hidden h-full shrink-0 flex-col border-e border-line-soft bg-gradient-to-b from-[#071027] to-[#040a19] transition-[width] duration-200 md:flex ${collapsed ? 'w-[64px]' : 'w-[228px]'}`}>
      <div className={`flex h-[60px] items-center gap-2.5 ${collapsed ? 'justify-center' : 'px-5'}`}>
        <Logo size={28} />
        {!collapsed && (
          <div className="leading-tight">
            <div className="text-[19px] font-semibold tracking-tight text-white">Thirvive</div>
            <div className="text-[10.5px] text-muted">{t('appTag')}</div>
          </div>
        )}
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto px-2.5 pb-3">
        {NAV.map((g) => (
          <div key={g.group}>
            {!collapsed && <div className="label mb-1 px-2.5 pt-2">{t(g.group)}</div>}
            {collapsed && <div className="mx-auto my-2 h-px w-6 bg-line" />}
            <ul className="space-y-0.5">
              {g.items.map((it) => {
                const on = isActive(it, scene, panel)
                const Icon = it.icon
                return (
                  <li key={it.key}>
                    <button onClick={() => go(it)} aria-current={on ? 'page' : undefined} title={collapsed ? t(it.key) : undefined} className={`flex w-full items-center gap-3 rounded-lg py-[7px] text-[13px] transition ${collapsed ? 'justify-center' : 'px-2.5'} ${on ? 'bg-gradient-to-r from-[#1f63f2] to-[#1b4cc2] text-white shadow-[0_0_18px_#2f7bff55]' : 'text-[#c9d8f2] hover:bg-[#0e1c40]'}`}>
                      <Icon size={17} strokeWidth={1.7} className="shrink-0" />
                      {!collapsed && <span className="truncate">{t(it.key)}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
      {!collapsed && (
        <div className="mx-3 mb-2 rounded-xl border border-line px-3 py-2.5 text-[10.5px] text-muted">
          <div className="flex items-center gap-2 font-semibold text-white">
            <span className="h-2 w-2 rounded-full bg-safe shadow-[0_0_8px_#35CDA2]" />
            {t('privateLocal')}
          </div>
          <div className="mt-0.5">
            {t('synthetic')} · rev {b.revision}
          </div>
        </div>
      )}
      <button onClick={() => set({ railCollapsed: !collapsed })} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'} className="mx-auto mb-3 grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-raised/50 hover:text-white">
        {collapsed ? <ChevronRight size={16} className="rtl:rotate-180" /> : <ChevronLeft size={16} className="rtl:rotate-180" />}
      </button>
    </nav>
  )
}
