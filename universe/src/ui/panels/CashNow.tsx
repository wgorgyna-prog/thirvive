import { useMemo, useState } from 'react'
import { evaluate } from '../../core/cashpath'
import { cashNowWeeks } from '../../core/forecast'
import { dateOfDay } from '../../core/money'
import { useWorld } from '../../state/derived'
import { useStore } from '../../state/store'
import { egp, shortDate } from '../format'
import { Card, CashChart, Note, Stat, Tabs, useT, CERT_COLOR } from '../kit'

export default function CashNow() {
  const { t, lang } = useT()
  const { s, ids, label } = useWorld()
  const set = useStore((st) => st.set)
  const [path, setPath] = useState<'expected' | 'safety'>('expected')
  const ev = useMemo(() => evaluate(s, ids, { mode: path }), [s, ids, path])
  const exp = useMemo(() => evaluate(s, ids), [s, ids])
  const safe = useMemo(() => evaluate(s, ids, { mode: 'safety' }), [s, ids])
  const weeks = useMemo(() => cashNowWeeks(s, ids), [s, ids])
  const mix = useMemo(() => {
    const m: Record<string, number> = {}
    for (const e of s.events) m[e.certainty] = (m[e.certainty] ?? 0) + Math.abs(e.amountMinor)
    const tot = Object.values(m).reduce((a, x) => a + x, 0) || 1
    return Object.entries(m).map(([k, v]) => ({ k, share: v / tot, v }))
  }, [s])
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] text-muted">13 weeks · daily calculation · end-of-day netting · {label}</p>
        <Tabs value={path} onChange={setPath} items={[{ id: 'expected', label: t('expected') }, { id: 'safety', label: 'Safety path' }]} />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={t('opening')} value={egp(s.opening, lang)} />
        <Stat label={t('in13w')} value={egp(ev.minMinor, lang)} sub={`${t('day')} ${ev.minDay} · ${t('week')} ${Math.ceil(ev.minDay / 7)}`} color={ev.minMinor < 0 ? '#ff8f86' : undefined} />
        <Stat label={t('firstBreach')} value={ev.firstBreachDay ? `${t('day')} ${ev.firstBreachDay}` : t('noBreach')} sub={ev.firstBreachDay ? shortDate(dateOfDay(s.startDate, ev.firstBreachDay), lang) : ''} />
        <Stat label={t('remainingGap')} value={egp(ev.reserveGapMinor, lang)} color={ev.reserveGapMinor ? '#F0B070' : '#5ff0c0'} />
      </div>
      <Card title="Daily cash — Expected vs Safety path">
        <CashChart
          series={[
            { values: exp.path, color: '#65DDE6', label: 'Expected' },
            { values: safe.path, color: '#E8B75A', label: 'Safety', dashed: true, fill: false },
          ]}
          reserve={s.policy.reserveMinor}
          height={200}
          onPick={(i) => set({ day: i + 1 })}
          xLabels={exp.path.map((_v, i) => (i % 14 === 0 ? shortDate(dateOfDay(s.startDate, i + 1), lang) : ''))}
          ariaLabel={`Expected path low ${egp(exp.minMinor)}; safety path low ${egp(safe.minMinor)}`}
        />
        <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted">
          <span>
            <span className="text-cyan">━</span> Expected (actual + confirmed + expected)
          </span>
          <span>
            <span className="text-watch">┅</span> Safety (expected/hypothetical inflows excluded)
          </span>
          <span>Weeks 1–4 operational · 5–8 early warning · 9–13 preparation</span>
        </div>
      </Card>
      <Card title="Evidence tiers in the horizon" pad>
        <div className="flex h-3 overflow-hidden rounded-full">
          {mix.map((m) => (
            <div key={m.k} style={{ width: `${m.share * 100}%`, background: CERT_COLOR[m.k] }} title={`${m.k} ${(m.share * 100).toFixed(0)}%`} />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-3 text-[11.5px]">
          {mix.map((m) => (
            <span key={m.k} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: CERT_COLOR[m.k] }} />
              {t(m.k as never)} {(m.share * 100).toFixed(0)}%
            </span>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-faint">Evidence grades describe provenance; they are not statistical probabilities.</p>
      </Card>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="tbl">
          <caption className="sr-only">13-week cash table</caption>
          <thead>
            <tr>
              <th>{t('week')}</th>
              <th>From</th>
              <th className="text-end">{t('opening')}</th>
              <th className="text-end">{t('inflows')}</th>
              <th className="text-end">{t('outflows')}</th>
              <th className="text-end">{t('closing')}</th>
              <th className="text-end">{t('minCash')}</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.week} className={w.belowReserve ? 'bg-pressure/5' : ''}>
                <td>
                  W{w.week} <span className="text-[10px] text-faint">{w.phase.replace('_', ' ')}</span>
                </td>
                <td className="text-muted">{shortDate(w.fromDate, lang)}</td>
                <td className="num text-end">{egp(w.opening, lang)}</td>
                <td className="num text-end text-safe">{egp(w.inflows, lang)}</td>
                <td className="num text-end text-pressure">{egp(w.outflows, lang)}</td>
                <td className="num text-end">{egp(w.closing, lang)}</td>
                <td className="num text-end" style={{ color: w.minDaily < 0 ? '#ff8f86' : w.belowReserve ? '#F0B070' : undefined }}>
                  {egp(w.minDaily, lang)} <span className="text-[10px] text-faint">D{w.minDay}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {s.coverageDays < 91 && <Note tone="warn">Data covers {s.coverageDays} days only — later days are unknown, not zero.</Note>}
    </div>
  )
}
