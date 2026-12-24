import { X } from 'lucide-react'
import { useId, useMemo, type ReactNode } from 'react'
import type { SolverStatus } from '../core/solver/types'
import { useStore } from '../state/store'
import { LEVEL_COLOR, egp, type Level } from './format'
import { tr, type Key } from './i18n'

export function useT() {
  const lang = useStore((s) => s.lang)
  return { t: (k: Key) => tr(lang, k), lang }
}

export function Card({ children, className = '', title, action, pad = true }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; pad?: boolean }) {
  return (
    <section className={`rounded-xl border border-line bg-surface/70 ${pad ? 'p-4' : ''} ${className}`}>
      {(title || action) && (
        <header className={`mb-3 flex items-center justify-between gap-3 ${pad ? '' : 'px-4 pt-4'}`}>
          <h3 className="text-[13px] font-semibold text-white">{title}</h3>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

export function Stat({ label, value, sub, color, big }: { label: ReactNode; value: ReactNode; sub?: ReactNode; color?: string; big?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="label truncate">{label}</div>
      <div className={`num truncate font-bold ${big ? 'text-2xl' : 'text-[17px]'}`} style={{ color }}>
        {value}
      </div>
      {sub && <div className="truncate text-[11px] text-muted">{sub}</div>}
    </div>
  )
}

export function LevelChip({ level }: { level: Level }) {
  const { t } = useT()
  const c = LEVEL_COLOR[level]
  return (
    <span className="chip" style={{ background: c + '22', color: c, boxShadow: `inset 0 0 0 1px ${c}55` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
      {t(level as Key)}
    </span>
  )
}

const STATUS_COLOR: Record<SolverStatus, string> = { OPTIMAL: '#35CDA2', FEASIBLE: '#65DDE6', INFEASIBLE: '#EF6969', UNKNOWN: '#9fb0c8', TIME_LIMIT: '#E8B75A', ERROR: '#EF6969' }
export function StatusChip({ status, mode }: { status: SolverStatus; mode?: 'strict' | 'diagnostic' }) {
  const { t } = useT()
  const c = STATUS_COLOR[status]
  return (
    <span className="chip font-mono" style={{ background: c + '1f', color: c, boxShadow: `inset 0 0 0 1px ${c}55` }}>
      {mode ? `${t(mode)} · ` : ''}
      {t(`st_${status}` as Key)}
    </span>
  )
}

export function Pill({ children, color = '#8ea7c8', dashed }: { children: ReactNode; color?: string; dashed?: boolean }) {
  return (
    <span className="chip" style={{ color, boxShadow: `inset 0 0 0 1px ${color}66`, background: color + '14', borderStyle: dashed ? 'dashed' : undefined, outline: dashed ? `1px dashed ${color}88` : undefined }}>
      {children}
    </span>
  )
}

export const CERT_COLOR: Record<string, string> = { actual: '#65DDE6', confirmed: '#35CDA2', expected: '#E8B75A', conditional: '#9B8CFF', hypothetical: '#F08B46' }

export function CertChip({ c }: { c: string }) {
  const { t } = useT()
  return (
    <Pill color={CERT_COLOR[c] ?? '#8ea7c8'} dashed={c === 'conditional' || c === 'hypothetical'}>
      {t(c as Key) ?? c}
    </Pill>
  )
}

export function IconBtn({ label, onClick, children, active, className = '' }: { label: string; onClick?: () => void; children: ReactNode; active?: boolean; className?: string }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className={`grid h-9 w-9 place-items-center rounded-lg border transition ${active ? 'border-blue bg-blue/20 text-white' : 'border-line bg-navy/70 text-[#cfe0f7] hover:border-[#2b5490] hover:bg-raised/60'} ${className}`}>
      {children}
    </button>
  )
}

export function CloseBtn({ onClick }: { onClick: () => void }) {
  const { t } = useT()
  return (
    <IconBtn label={t('close')} onClick={onClick}>
      <X size={16} />
    </IconBtn>
  )
}

export function Note({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' | 'bad' | 'good' }) {
  const c = { info: '#65DDE6', warn: '#E8B75A', bad: '#EF6969', good: '#35CDA2' }[tone]
  return (
    <div className="rounded-lg px-3 py-2 text-[12px] leading-relaxed" style={{ background: c + '12', boxShadow: `inset 3px 0 0 ${c}`, color: '#d6e6fa' }}>
      {children}
    </div>
  )
}

export interface Series {
  values: (number | null)[]
  color: string
  label: string
  dashed?: boolean
  fill?: boolean
}

/** Accessible SVG cash chart. Null values = unknown (hatched, never drawn as zero). */
export function CashChart({ series, reserve, height = 180, marker, onPick, xLabels, ariaLabel }: { series: Series[]; reserve?: number; height?: number; marker?: number; onPick?: (i: number) => void; xLabels?: string[]; ariaLabel: string }) {
  const id = useId().replace(/:/g, '')
  const W = 600
  const H = height
  const n = Math.max(...series.map((s) => s.values.length))
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  const lo = Math.min(0, reserve ?? 0, ...all)
  const hi = Math.max(reserve ?? 0, ...all, 1)
  const pad = (hi - lo) * 0.08
  const y = (v: number) => H - 18 - ((v - lo + pad) / (hi - lo + 2 * pad)) * (H - 26)
  const x = (i: number) => (n <= 1 ? 0 : (i / (n - 1)) * W)
  const firstUnknown = series[0]?.values.findIndex((v) => v === null) ?? -1
  const paths = useMemo(
    () =>
      series.map((s) => {
        let d = ''
        s.values.forEach((v, i) => {
          if (v === null) return
          d += `${d && s.values[i - 1] !== null ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
        })
        return d
      }),
    [series, lo, hi], // eslint-disable-line react-hooks/exhaustive-deps
  )
  return (
    <svg direction="ltr" viewBox={`0 0 ${W} ${H}`} className="w-full touch-none select-none" style={{ height }} role="img" aria-label={ariaLabel} preserveAspectRatio="none" onPointerDown={(e) => onPick && pick(e, onPick, n)} onPointerMove={(e) => e.buttons === 1 && onPick && pick(e, onPick, n)}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={series[0]?.color} stopOpacity="0.35" />
          <stop offset="1" stopColor={series[0]?.color} stopOpacity="0" />
        </linearGradient>
        <pattern id={`h${id}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#2a4670" strokeWidth="2" />
        </pattern>
      </defs>
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1="0" x2={W} y1={8 + (H - 26) * f} y2={8 + (H - 26) * f} stroke="#17345e" strokeWidth="1" strokeDasharray="2 4" />
      ))}
      {lo < 0 && <rect x="0" y={y(0)} width={W} height={Math.max(0, H - 18 - y(0))} fill="#EF6969" opacity="0.07" />}
      <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="#5d7699" strokeWidth="1" />
      {reserve !== undefined && (
        <>
          <line x1="0" x2={W} y1={y(reserve)} y2={y(reserve)} stroke="#E8B75A" strokeWidth="1.5" strokeDasharray="6 4" />
          <text x={W - 4} y={y(reserve) - 4} textAnchor="end" fontSize="10" fill="#E8B75A">
            reserve {egp(reserve, 'en', { compact: true })}
          </text>
        </>
      )}
      {firstUnknown > 0 && <rect x={x(firstUnknown)} y="0" width={W - x(firstUnknown)} height={H - 18} fill={`url(#h${id})`} opacity="0.7" />}
      {series[0]?.fill !== false && paths[0] && <path d={`${paths[0]}L${x(series[0].values.filter((v) => v !== null).length - 1)},${H - 18}L0,${H - 18}Z`} fill={`url(#g${id})`} />}
      {series.map((s, i) => (
        <path key={i} d={paths[i]} fill="none" stroke={s.color} strokeWidth={i === 0 ? 2.2 : 1.8} strokeDasharray={s.dashed ? '5 4' : undefined} vectorEffect="non-scaling-stroke" />
      ))}
      {marker !== undefined && marker >= 0 && marker < n && (
        <g>
          <line x1={x(marker)} x2={x(marker)} y1="0" y2={H - 18} stroke="#65DDE6" strokeWidth="1.5" />
          {series[0]?.values[marker] != null && <circle cx={x(marker)} cy={y(series[0].values[marker]!)} r="4" fill="#65DDE6" />}
        </g>
      )}
      {xLabels?.map((l, i) =>
        l ? (
          <text key={i} x={x(i)} y={H - 4} fontSize="10" fill="#5d7699" textAnchor={i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle'}>
            {l}
          </text>
        ) : null,
      )}
    </svg>
  )
}

function pick(e: React.PointerEvent<SVGSVGElement>, onPick: (i: number) => void, n: number) {
  const r = e.currentTarget.getBoundingClientRect()
  const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
  onPick(Math.round(f * (n - 1)))
}

export function Bars({ rows, height = 160, ariaLabel }: { rows: { label: string; in: number | null; out: number | null; net?: number | null }[]; height?: number; ariaLabel: string }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.in ?? 0, -(r.out ?? 0)]))
  return (
    <div role="img" aria-label={ariaLabel} className="flex items-end gap-1" style={{ height }}>
      {rows.map((r, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          {r.in === null ? (
            <div className="w-full flex-1 rounded-sm" style={{ background: 'repeating-linear-gradient(45deg,#17345e 0 3px,transparent 3px 7px)' }} title="Unknown — not modeled" />
          ) : (
            <div className="flex w-full flex-1 flex-col justify-center gap-px">
              <div className="flex flex-1 items-end gap-px">
                <div className="w-full rounded-t-sm bg-safe/80" style={{ height: `${((r.in ?? 0) / max) * 100}%` }} />
              </div>
              <div className="flex flex-1 items-start">
                <div className="w-full rounded-b-sm bg-pressure/75" style={{ height: `${(-(r.out ?? 0) / max) * 100}%` }} />
              </div>
            </div>
          )}
          <div className="w-full truncate text-center text-[9.5px] text-faint">{r.label}</div>
        </div>
      ))}
    </div>
  )
}

export function Section({ title, children, hint }: { title: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h4 className="label">{title}</h4>
        {hint && <span className="text-[11px] text-faint">{hint}</span>}
      </div>
      {children}
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: ReactNode }[] }) {
  return (
    <div role="tablist" className="inline-flex rounded-lg border border-line bg-navy/70 p-0.5">
      {items.map((it) => (
        <button key={it.id} role="tab" aria-selected={value === it.id} onClick={() => onChange(it.id)} className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition ${value === it.id ? 'bg-gradient-to-b from-blue to-[#1d56d6] text-white shadow' : 'text-[#bcd0ea] hover:text-white'}`}>
          {it.label}
        </button>
      ))}
    </div>
  )
}
