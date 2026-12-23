// Modules 3, 4, 5 — one event engine aggregated at three horizons. Beyond modeled coverage values are
// UNKNOWN (null), never zero.
import { evaluate, includeInPath } from './cashpath.ts'
import { dateOfDay, dayOfDate } from './money.ts'
import { buildSnapshot } from './twin.ts'
import type { Business, CashEvent, EventKind, Snapshot } from './types.ts'

export interface WeekRow {
  week: number
  fromDay: number
  toDay: number
  fromDate: string
  opening: number
  inflows: number
  outflows: number
  closing: number
  minDaily: number
  minDay: number
  belowReserve: boolean
  phase: 'operational' | 'early_warning' | 'preparation'
}

export function cashNowWeeks(s: Snapshot, ids: string[] = [], events?: CashEvent[]): WeekRow[] {
  const ev = evaluate(s, ids, { events })
  const ivs = ids.map((id) => s.interventions.find((i) => i.id === id)!).filter(Boolean)
  const all = [...(events ?? s.events).filter((e) => includeInPath(e, 'expected')).map((e) => ({ day: e.day, a: e.amountMinor })), ...ivs.flatMap((i) => i.effects.map((e) => ({ day: e.day, a: e.amountMinor })))]
  const rows: WeekRow[] = []
  for (let w = 1; w <= 13; w++) {
    const fromDay = (w - 1) * 7 + 1
    const toDay = Math.min(w * 7, s.coverageDays)
    if (fromDay > s.coverageDays) break
    const inW = all.filter((x) => x.day >= fromDay && x.day <= toDay)
    let minDaily = Infinity
    let minDay = fromDay
    for (let d = fromDay; d <= toDay; d++) if (ev.path[d - 1] < minDaily) ((minDaily = ev.path[d - 1]), (minDay = d))
    rows.push({ week: w, fromDay, toDay, fromDate: dateOfDay(s.startDate, fromDay), opening: fromDay === 1 ? s.opening : ev.path[fromDay - 2], inflows: inW.filter((x) => x.a > 0).reduce((a, x) => a + x.a, 0), outflows: inW.filter((x) => x.a < 0).reduce((a, x) => a + x.a, 0), closing: ev.path[toDay - 1], minDaily, minDay, belowReserve: minDaily < s.policy.reserveMinor, phase: w <= 4 ? 'operational' : w <= 8 ? 'early_warning' : 'preparation' })
  }
  return rows
}

export interface MonthRow {
  key: string
  fromDay: number
  toDay: number
  known: boolean
  inflows: number | null
  outflows: number | null
  closing: number | null
  minDaily: number | null
  byKind: Partial<Record<EventKind, number>>
  assumptionDriven: boolean
}

function monthBounds(startDate: string, months: number) {
  const out: { key: string; fromDay: number; toDay: number }[] = []
  const [y, m] = startDate.split('-').map(Number)
  for (let k = 0; k < months; k++) {
    const a = new Date(Date.UTC(y, m - 1 + k, 1)).toISOString().slice(0, 10)
    const bEnd = new Date(Date.UTC(y, m + k, 0)).toISOString().slice(0, 10)
    out.push({ key: a.slice(0, 7), fromDay: Math.max(1, dayOfDate(startDate, a)), toDay: dayOfDate(startDate, bEnd) })
  }
  return out
}

export function monthlyForecast(b: Business, months: number, ids: string[] = []): { rows: MonthRow[]; snapshot: Snapshot } {
  const bounds = monthBounds(b.startDate, months)
  const horizon = bounds[bounds.length - 1].toDay
  const s = buildSnapshot(b, horizon)
  const ev = evaluate(s, ids)
  const ivs = ids.map((id) => s.interventions.find((i) => i.id === id)!).filter(Boolean)
  const items = [...s.events.filter((e) => includeInPath(e, 'expected')).map((e) => ({ day: e.day, a: e.amountMinor, kind: e.kind })), ...ivs.flatMap((i) => i.effects.map((e) => ({ day: e.day, a: e.amountMinor, kind: (e.amountMinor > 0 ? 'receipt' : 'operating') as EventKind })))]
  const rows = bounds.map((mb, k) => {
    const known = mb.toDay <= s.coverageDays
    if (!known) return { ...mb, known, inflows: null, outflows: null, closing: null, minDaily: null, byKind: {}, assumptionDriven: true }
    const inM = items.filter((x) => x.day >= mb.fromDay && x.day <= mb.toDay)
    const byKind: Partial<Record<EventKind, number>> = {}
    for (const x of inM) byKind[x.kind] = (byKind[x.kind] ?? 0) + x.a
    let mn = Infinity
    for (let d = mb.fromDay; d <= mb.toDay; d++) mn = Math.min(mn, ev.path[d - 1])
    return { ...mb, known, inflows: inM.filter((x) => x.a > 0).reduce((a, x) => a + x.a, 0), outflows: inM.filter((x) => x.a < 0).reduce((a, x) => a + x.a, 0), closing: ev.path[mb.toDay - 1], minDaily: mn, byKind, assumptionDriven: k >= 12 }
  })
  return { rows, snapshot: s }
}
