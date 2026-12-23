import { Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { evaluate } from '../../core/cashpath'
import { dateOfDay } from '../../core/money'
import { useWorld } from '../../state/derived'
import { useStore } from '../../state/store'
import { egp, shortDate } from '../format'
import { CashChart, useT } from '../kit'

export function TimeDock({ compact }: { compact: boolean }) {
  const { t, lang } = useT()
  const { s, ids, b, live, frozen } = useWorld()
  const day = useStore((st) => st.day)
  const playing = useStore((st) => st.playing)
  const mode = useStore((st) => st.mode)
  const set = useStore((st) => st.set)
  const reduced = useStore((st) => st.reducedMotion)
  const hist = useStore((st) => st.history[b.id])
  const replayIndex = useStore((st) => st.replayIndex)
  const ev = useMemo(() => evaluate(s, ids), [s, ids])
  const base = useMemo(() => (mode !== 'live' ? evaluate(live, []) : null), [mode, live])
  const H = s.coverageDays
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => {
      const d = useStore.getState().day
      if (d >= H) set({ playing: false })
      else set({ day: d + 1 })
    }, reduced ? 600 : 260)
    return () => clearInterval(id)
  }, [playing, H, set, reduced])
  const labels = Array.from({ length: H }, (_v, i) => (i % 14 === 0 ? shortDate(dateOfDay(s.startDate, i + 1), lang) : ''))
  const series = [{ values: ev.path, color: mode === 'simulate' ? '#F08B46' : '#65DDE6', label: mode === 'simulate' ? t('scenario') : t('expected') }, ...(base ? [{ values: base.path, color: '#8ea7c8', label: 'Live baseline', dashed: true, fill: false }] : [])]
  return (
    <div className={`glass pointer-events-auto rounded-xl ${compact ? 'px-3 py-2' : 'px-4 py-3'}`}>
      <div className="flex items-center gap-3">
        <button onClick={() => set({ playing: !playing, day: day >= H ? 1 : day })} aria-label={playing ? t('pause') : t('play')} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-b from-blue to-[#1d56d6] text-white shadow-[0_0_18px_#2f7bff88]">
          {playing ? <Pause size={17} /> : <Play size={17} className="ms-0.5 rtl:rotate-180" />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className="text-[13px] font-semibold text-white">{t('timeMachine')}</span>
            <span className="num text-[12px] text-cyan">
              {t('day')} {day} · {shortDate(dateOfDay(s.startDate, day), lang)} · {t('week')} {Math.ceil(day / 7)}
            </span>
            <span className="num text-[12px] text-[#cfe0f7]">{egp(ev.path[day - 1], lang)}</span>
            <span className="chip" style={{ background: mode === 'live' ? '#35CDA222' : mode === 'simulate' ? '#F08B4622' : '#9B8CFF22', color: mode === 'live' ? '#35CDA2' : mode === 'simulate' ? '#F08B46' : '#9B8CFF' }}>
              {mode === 'live' ? `${t('actual')} ≤ D${s.asOfDay} · ${t('expected')}` : mode === 'simulate' ? `${t('scenario')} — ${t('hypothetical')}` : `${t('replay')} · frozen`}
            </span>
            {frozen && hist && (
              <select aria-label="Replay version" value={replayIndex} onChange={(e) => set({ replayIndex: Number(e.target.value) })} className="field !w-auto !py-0.5 text-[11.5px]">
                {hist.map((h, i) => (
                  <option key={h.hash + i} value={i}>
                    rev {h.revision} · {h.label.slice(0, 40)}
                  </option>
                ))}
              </select>
            )}
            {!compact && (
              <button onClick={() => set({ day: Math.max(1, s.asOfDay || 1), playing: false })} className="ms-auto inline-flex items-center gap-1 text-[11.5px] text-muted hover:text-white">
                <RotateCcw size={12} /> {t('now')}
              </button>
            )}
          </div>
          <div dir="ltr">
          {!compact ? (
            <CashChart series={series} reserve={s.policy.reserveMinor} height={74} marker={day - 1} onPick={(i) => set({ day: i + 1, playing: false })} xLabels={labels} ariaLabel={`Daily cash path, ${H} days. Selected day ${day}: ${egp(ev.path[day - 1])}`} />
          ) : null}
          <input type="range" min={1} max={H} value={day} onChange={(e) => set({ day: Number(e.target.value), playing: false })} aria-label={`${t('day')} ${day}`} className={`w-full accent-[#65DDE6] ${compact ? 'mt-1' : 'mt-0.5 h-1 opacity-70'}`} />
          </div>
        </div>
      </div>
    </div>
  )
}
