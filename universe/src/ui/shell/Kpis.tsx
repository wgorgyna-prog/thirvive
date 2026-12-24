import { CalendarRange, ChartLine, Gauge, TriangleAlert } from 'lucide-react'
import { useMemo } from 'react'
import { evaluate } from '../../core/cashpath'
import { monthlyForecast } from '../../core/forecast'
import { useActive, useWorld } from '../../state/derived'
import { useStore } from '../../state/store'
import { LEVEL_COLOR, egp, levelOf } from '../format'
import { LevelChip, useT } from '../kit'

export function useHorizonKpis() {
  const b = useActive()
  return useMemo(() => {
    const m12 = monthlyForecast(b, 12)
    const known12 = m12.rows.filter((r) => r.known)
    const low12 = known12.length ? Math.min(...known12.map((r) => r.minDaily ?? Infinity)) : null
    const m36 = monthlyForecast(b, 36)
    const last = m36.rows[m36.rows.length - 1]
    return { low12: known12.length === 12 ? low12 : null, partial12: known12.length, end36: last.known ? last.closing : null, m12, m36 }
  }, [b])
}

export function Kpis({ compact }: { compact: boolean }) {
  const { t, lang } = useT()
  const { world, s, ids, label } = useWorld()
  const openPanel = useStore((s2) => s2.openPanel)
  const hk = useHorizonKpis()
  const ahead = evaluate(s, ids, { fromDay: world.day })
  const lvl = levelOf(world.cash, world.reserve)
  const breach = ahead.firstBreachDay
  const cards = [
    { icon: Gauge, title: t('cashNow'), value: egp(world.cash, lang), sub: <LevelChip level={lvl} />, color: '#fff', panel: 'cash-now' as const, tone: LEVEL_COLOR[lvl] },
    { icon: CalendarRange, title: `${t('in13w')}`, value: egp(ahead.minMinor, lang), sub: <span className="text-[11px] text-muted">{`${t('day')} ${ahead.minDay}`}</span>, color: ahead.minMinor < 0 ? '#ff8f86' : ahead.minMinor < world.reserve ? '#F0B070' : '#5ff0c0', panel: 'cash-now' as const, tone: '#2F7BFF' },
    { icon: TriangleAlert, title: t('nextPressure'), value: breach ? `${breach - world.day} ${t('days')}` : t('noBreach'), sub: <span className="text-[11px] text-muted">{breach ? `${t('firstBreach')} · ${t('day')} ${breach} · ${t('week')} ${Math.ceil(breach / 7)}` : `${t('reserve')} ${egp(world.reserve, lang, { compact: true })}`}</span>, color: breach ? '#ffb27a' : '#5ff0c0', panel: 'protection' as const, tone: breach ? '#F08B46' : '#35CDA2' },
    { icon: ChartLine, title: hk.end36 !== null ? t('months36') : t('low12m'), value: hk.end36 !== null ? egp(hk.end36, lang, { compact: true }) : hk.low12 !== null ? egp(hk.low12, lang, { compact: true }) : t('unknown'), sub: <span className="text-[11px] text-muted">{hk.end36 === null && hk.low12 === null ? `${t('notModeled')} (${hk.partial12}/12)` : hk.end36 !== null ? 'assumption-driven' : `${t('cashAhead')}`}</span>, color: hk.end36 === null && hk.low12 === null ? '#8ea7c8' : '#cfe0f7', panel: hk.end36 !== null ? ('outlook' as const) : ('cash-ahead' as const), tone: '#9B8CFF' },
  ]
  return (
    <div className={`pointer-events-auto flex gap-2.5 ${compact ? 'overflow-x-auto pb-1 [scrollbar-width:none]' : ''}`} aria-label="Key figures">
      {cards.map((c, i) => (
        <button key={i} onClick={() => openPanel(c.panel)} className={`glass group flex shrink-0 items-start gap-3 rounded-xl text-start transition hover:brightness-110 ${compact ? 'min-w-[168px] px-3 py-2' : 'min-w-0 flex-1 px-3 py-2.5'}`}>
          <span className="mt-0.5 hidden h-7 w-7 shrink-0 place-items-center rounded-lg 2xl:grid" style={{ background: c.tone + '2a', color: c.tone }}>
            <c.icon size={16} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[12px] text-[#cddcf3]">{c.title}</span>
            <span className={`num block truncate font-bold tracking-tight ${compact ? 'text-[17px]' : 'text-[19px]'}`} style={{ color: c.color }}>
              {c.value}
            </span>
            <span className="block">{c.sub}</span>
          </span>
        </button>
      ))}
      {!compact && (
        <div className="glass hidden max-w-[150px] shrink-0 flex-col justify-center rounded-xl px-3 text-[10.5px] leading-snug text-muted 2xl:flex">
          <span className="font-semibold text-white">{label}</span>
          <span className="font-mono">snap {s.hash.slice(0, 8)}</span>
        </div>
      )}
    </div>
  )
}
