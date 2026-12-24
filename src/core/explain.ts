// Module 6 (Why / causal intelligence — accounting attribution, not causal proof) and Financial Chain Reaction.
import { evaluate } from './cashpath.ts'
import type { CashEvent, EventKind, Snapshot } from './types.ts'

export interface WhyReport {
  day: number
  closing: number
  opening: number
  byKind: { kind: EventKind; amountMinor: number }[]
  topEvents: CashEvent[]
  reconciles: boolean
  assumptions: string[]
}

export function explainDay(s: Snapshot, ids: string[], day: number, events?: CashEvent[]): WhyReport {
  const ev = evaluate(s, ids, { events })
  const list = (events ?? s.events).filter((e) => e.day <= day && e.certainty !== 'conditional')
  const ivs = ids.map((id) => s.interventions.find((i) => i.id === id)!).filter(Boolean)
  const byKindMap = new Map<EventKind, number>()
  for (const e of list) byKindMap.set(e.kind, (byKindMap.get(e.kind) ?? 0) + e.amountMinor)
  const ivSum = ivs.reduce((a, i) => a + i.effects.filter((e) => e.day <= day).reduce((x, e) => x + e.amountMinor, 0), 0)
  const byKind = [...byKindMap.entries()].map(([kind, amountMinor]) => ({ kind, amountMinor })).sort((a, b) => a.amountMinor - b.amountMinor)
  const closing = ev.path[day - 1] ?? s.opening
  const total = s.opening + byKind.reduce((a, k) => a + k.amountMinor, 0) + ivSum
  const assumptions = ['All events in a day net at end of day (no intra-day timing).', 'Conditional items are excluded until evidence confirms them.']
  if (list.some((e) => e.certainty === 'expected')) assumptions.push('Includes expected (not yet contracted) inflows.')
  if (list.some((e) => e.certainty === 'hypothetical')) assumptions.push('Includes hypothetical scenario changes.')
  if (ivs.length) assumptions.push(`Includes conditional interventions: ${ivs.map((i) => i.code).join(', ')} (not executed).`)
  return { day, closing, opening: s.opening, byKind, topEvents: [...list].sort((a, b) => Math.abs(b.amountMinor) - Math.abs(a.amountMinor)).slice(0, 6), reconciles: total === closing, assumptions }
}

export interface ChainReaction {
  event: CashEvent
  scenario: string
  deltaMin: number
  affectedDays: { day: number; delta: number }[]
  obligationsAtRisk: CashEvent[]
  linkedInterventions: string[]
  breachFrom: number | null
  breachTo: number | null
}

/** Select an event → trace exact model deltas if it slips 14 days (or is removed beyond horizon). */
export function chainReaction(s: Snapshot, eventId: string, ids: string[] = [], slipDays = 14): ChainReaction | null {
  const e = s.events.find((x) => x.id === eventId || x.economicId === eventId)
  if (!e) return null
  const moved = s.events.map((x) => (x.id === e.id ? { ...x, day: x.day + slipDays } : x)).filter((x) => x.day <= s.coverageDays)
  const a = evaluate(s, ids)
  const b = evaluate(s, ids, { events: moved })
  const affectedDays: { day: number; delta: number }[] = []
  a.path.forEach((v, i) => b.path[i] !== v && affectedDays.push({ day: i + 1, delta: b.path[i] - v }))
  const R = s.policy.reserveMinor
  const obligationsAtRisk = s.events.filter((o) => o.mandatory && o.amountMinor < 0 && b.path[o.day - 1] < R && a.path[o.day - 1] >= R)
  return { event: e, scenario: `${e.label} slips ${slipDays} days`, deltaMin: b.minMinor - a.minMinor, affectedDays, obligationsAtRisk, linkedInterventions: s.interventions.filter((i) => i.sourceIds.includes(e.economicId)).map((i) => i.code), breachFrom: a.firstBreachDay, breachTo: b.firstBreachDay }
}
