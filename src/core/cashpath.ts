// Daily cash path evaluation (Module 3). End-of-day netting: all events in a day net at end of day.
import type { CashEvent, Intervention, Snapshot } from './types.ts'

export type PathMode = 'expected' | 'safety'

export function includeInPath(e: CashEvent, mode: PathMode): boolean {
  if (e.certainty === 'conditional') return false
  if (mode === 'safety' && e.amountMinor > 0 && (e.certainty === 'expected' || e.certainty === 'hypothetical')) return false
  return true
}

export function dailyDeltas(s: Snapshot, events: CashEvent[], mode: PathMode = 'expected'): number[] {
  const H = s.coverageDays
  const d = new Array(H + 1).fill(0)
  for (const e of events) if (e.day >= 1 && e.day <= H && includeInPath(e, mode)) d[e.day] += e.amountMinor
  return d
}

export function interventionDeltas(s: Snapshot, ivs: Intervention[]): number[] {
  const d = new Array(s.coverageDays + 1).fill(0)
  for (const iv of ivs) for (const e of iv.effects) if (e.day >= 1 && e.day <= s.coverageDays) d[e.day] += e.amountMinor
  return d
}

export interface Evaluation {
  ids: string[]
  codes: string[]
  path: number[] // closing cash, index 0 = day 1
  minMinor: number
  minDay: number
  firstBreachDay: number | null
  firstNegativeDay: number | null
  negShortfallMinor: number
  reserveGapMinor: number
  costMinor: number
  endingMinor: number
  reserveMet: boolean
  debtMinor: number
}

export function evaluate(s: Snapshot, ids: string[], opts: { events?: CashEvent[]; mode?: PathMode; fromDay?: number } = {}): Evaluation {
  const ivs = ids.map((id) => s.interventions.find((i) => i.id === id || i.code === id)).filter(Boolean) as Intervention[]
  const base = dailyDeltas(s, opts.events ?? s.events, opts.mode ?? 'expected')
  const add = interventionDeltas(s, ivs)
  const path: number[] = []
  let bal = s.opening
  for (let d = 1; d <= s.coverageDays; d++) path.push((bal += base[d] + add[d]))
  const from = Math.max(1, opts.fromDay ?? 1)
  let minMinor = Infinity
  let minDay = from
  let firstBreachDay: number | null = null
  let firstNegativeDay: number | null = null
  for (let d = from; d <= s.coverageDays; d++) {
    const c = path[d - 1]
    if (c < minMinor) {
      minMinor = c
      minDay = d
    }
    if (firstBreachDay === null && c < s.policy.reserveMinor) firstBreachDay = d
    if (firstNegativeDay === null && c < 0) firstNegativeDay = d
  }
  if (!isFinite(minMinor)) minMinor = s.opening
  const costMinor = ivs.reduce((a, i) => a + i.costMinor, 0)
  return {
    ids: ivs.map((i) => i.id),
    codes: ivs.map((i) => i.code),
    path,
    minMinor,
    minDay,
    firstBreachDay,
    firstNegativeDay,
    negShortfallMinor: Math.max(0, -minMinor),
    reserveGapMinor: Math.max(0, s.policy.reserveMinor - minMinor),
    costMinor,
    endingMinor: path[path.length - 1] ?? s.opening,
    reserveMet: minMinor >= s.policy.reserveMinor,
    debtMinor: ivs.reduce((a, i) => a + i.debtMinor, 0),
  }
}
