// Modules 23, 24, 36 — ONE authorized tool registry shared by every AI specialist, Ask THIRVIVE and
// the MCP-style catalog. Tools read the canonical snapshot only; none can write the actual ledger.
import { evaluate } from './cashpath.ts'
import { chainReaction, explainDay } from './explain.ts'
import { cashNowWeeks } from './forecast.ts'
import { MISSION_TYPES, stressTest, type MissionResult, type MissionType } from './missions.ts'
import { dateOfDay } from './money.ts'
import { applyAssumptions, type ScenarioAssumption } from './twin.ts'
import type { Business, Snapshot } from './types.ts'

export interface ToolCtx {
  b: Business
  s: Snapshot
  mission: (t: MissionType) => MissionResult | null
}

export interface ToolResult {
  tool: string
  args: Record<string, unknown>
  ok: boolean
  summary: string
  data: unknown
  citations: string[]
  snapshotHash: string
  ms: number
}

export interface ToolDef {
  name: string
  description: string
  params: Record<string, 'number' | 'string' | 'string[]' | 'object[]'>
  run: (ctx: ToolCtx, args: Record<string, unknown>) => Omit<ToolResult, 'tool' | 'args' | 'snapshotHash' | 'ms' | 'ok'>
}

const egp = (m: number) => `EGP ${(m / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}`

export const TOOLS: ToolDef[] = [
  {
    name: 'get_cash_now',
    description: 'Current cash, 13-week minimum and first reserve breach from the canonical snapshot.',
    params: {},
    run: ({ s }) => {
      const e = evaluate(s, [], { fromDay: Math.max(1, s.asOfDay) })
      const cur = s.asOfDay > 0 ? e.path[s.asOfDay - 1] : s.opening
      return { summary: `Cash as of day ${s.asOfDay || 0}: ${egp(cur)}. 13-week low ${egp(e.minMinor)} on ${dateOfDay(s.startDate, e.minDay)} (day ${e.minDay}). ${e.firstBreachDay ? `First reserve breach day ${e.firstBreachDay} (week ${Math.ceil(e.firstBreachDay / 7)}).` : 'Reserve holds on every modeled day.'}`, data: { current: cur, min: e.minMinor, minDay: e.minDay, firstBreachDay: e.firstBreachDay, reserve: s.policy.reserveMinor }, citations: [] }
    },
  },
  {
    name: 'get_cash_pressure',
    description: 'Weeks below reserve and their drivers.',
    params: {},
    run: ({ s }) => {
      const w = cashNowWeeks(s).filter((r) => r.belowReserve)
      return { summary: w.length ? `${w.length} of 13 weeks dip below the ${egp(s.policy.reserveMinor)} reserve, first in week ${w[0].week} (low ${egp(w[0].minDaily)} on day ${w[0].minDay}).` : 'No week falls below the reserve.', data: w, citations: [] }
    },
  },
  {
    name: 'explain_cash_period',
    description: 'Reconcile closing cash on a day: opening + inflows − outflows by driver, with top events and assumptions.',
    params: { day: 'number' },
    run: ({ s }, a) => {
      const day = Number(a.day) || evaluate(s, []).minDay
      const w = explainDay(s, [], day)
      const drivers = w.byKind.slice(0, 4).map((k) => `${k.kind} ${egp(k.amountMinor)}`).join(', ')
      return { summary: `Day ${day} closes at ${egp(w.closing)} = opening ${egp(w.opening)} ${drivers ? '+ ' + drivers : ''}. Largest events: ${w.topEvents.slice(0, 3).map((e) => `${e.id} ${egp(e.amountMinor)}`).join('; ')}. ${w.reconciles ? 'Reconciles exactly.' : 'Does not reconcile — check data.'}`, data: w, citations: w.topEvents.map((e) => e.id) }
    },
  },
  {
    name: 'list_cash_events',
    description: 'Dated cash events in a range.',
    params: { fromDay: 'number', toDay: 'number' },
    run: ({ s }, a) => {
      const f = Number(a.fromDay ?? 1)
      const t = Number(a.toDay ?? s.coverageDays)
      const ev = s.events.filter((e) => e.day >= f && e.day <= t)
      return { summary: `${ev.length} events between day ${f} and ${t}: inflows ${egp(ev.filter((e) => e.amountMinor > 0).reduce((x, e) => x + e.amountMinor, 0))}, outflows ${egp(ev.filter((e) => e.amountMinor < 0).reduce((x, e) => x + e.amountMinor, 0))}.`, data: ev, citations: ev.map((e) => e.id) }
    },
  },
  {
    name: 'get_evidence',
    description: 'Evidence and provenance for an economic event, invoice, bill or intervention.',
    params: { ref: 'string' },
    run: ({ b, s }, a) => {
      const ref = String(a.ref ?? '')
      const ids = new Set<string>()
      s.events.filter((e) => e.economicId === ref || e.id === ref).forEach((e) => e.evidenceIds.forEach((i) => ids.add(i)))
      s.interventions.filter((i) => i.id === ref || i.code === ref).forEach((i) => i.evidenceIds.forEach((x) => ids.add(x)))
      const ev = b.evidence.filter((e) => ids.has(e.id))
      return { summary: ev.length ? `${ref}: ${ev.map((e) => `${e.label} [${e.tier}, ${e.source}]`).join('; ')}.` : `${ref}: no evidence on record — treated as unconfirmed.`, data: ev, citations: [...ids] }
    },
  },
  {
    name: 'get_data_health',
    description: 'Missing, stale, conflicting, estimated or ambiguous data ranked by decision impact.',
    params: {},
    run: ({ s }) => ({ summary: s.issues.length ? `${s.issues.length} data issues; top: ${s.issues.slice(0, 3).map((i) => i.message).join(' | ')}` : 'No data-health issues detected.', data: s.issues, citations: s.issues.map((i) => i.refId) }),
  },
  {
    name: 'list_recoverable_items',
    description: 'Recovery and revenue-leakage candidates with eligibility and evidence.',
    params: {},
    run: ({ s }) => {
      const r = s.interventions.filter((i) => i.lever === 'bill_work' || i.lever === 'accelerate')
      const overdue = s.issues.filter((i) => i.id.startsWith('OVD:'))
      return { summary: `${r.filter((i) => i.eligibility === 'eligible').length} eligible recovery levers (${egp(r.filter((i) => i.eligibility === 'eligible').reduce((a, i) => a + i.recoveredMinor, 0))} documented), ${r.filter((i) => i.eligibility !== 'eligible').length} need evidence; ${overdue.length} overdue invoices with unknown timing.`, data: { levers: r, overdue }, citations: r.map((i) => i.code) }
    },
  },
  {
    name: 'preview_recovery_impact',
    description: 'Evaluate the dated cash effect of a set of interventions (conditional, no mutation).',
    params: { ids: 'string[]' },
    run: ({ s }, a) => {
      const ids = (a.ids as string[]) ?? []
      const e = evaluate(s, ids)
      const b0 = evaluate(s, [])
      return { summary: `{${e.codes.join(', ') || '∅'}}: low ${egp(e.minMinor)} (vs ${egp(b0.minMinor)}), reserve gap ${egp(e.reserveGapMinor)}, cost ${egp(e.costMinor)}. Conditional — not executed.`, data: e, citations: e.codes }
    },
  },
  {
    name: 'create_scenario',
    description: 'Private hypothetical branch: shift/remove events, delay receivables, scale revenue. Never mutates actuals.',
    params: { assumptions: 'object[]' },
    run: ({ s }, a) => {
      const as = (a.assumptions as ScenarioAssumption[]) ?? []
      const ev = applyAssumptions(s.events, as, s.coverageDays)
      const e = evaluate(s, [], { events: ev })
      return { summary: `Scenario (${as.length} assumptions): low ${egp(e.minMinor)} day ${e.minDay}; ${e.firstBreachDay ? `breach day ${e.firstBreachDay}` : 'no breach'}. Actual data unchanged.`, data: e, citations: [] }
    },
  },
  {
    name: 'compare_scenarios',
    description: 'Compare intervention sets on min cash, breach date, cost and ending cash.',
    params: { sets: 'object[]' },
    run: ({ s }, a) => {
      const sets = (a.sets as string[][]) ?? [[]]
      const rows = sets.map((ids) => evaluate(s, ids))
      return { summary: rows.map((r) => `{${r.codes.join('+') || 'none'}} low ${egp(r.minMinor)}, gap ${egp(r.reserveGapMinor)}, cost ${egp(r.costMinor)}`).join(' · '), data: rows, citations: [] }
    },
  },
  {
    name: 'optimize_plan',
    description: 'Run the formal HiGHS MILP for a mission (strict, then diagnostic if infeasible) with independent verification.',
    params: { mission: 'string' },
    run: ({ mission }, a) => {
      const t = (MISSION_TYPES.includes(a.mission as MissionType) ? a.mission : 'protect') as MissionType
      const r = mission(t)
      if (!r) return { summary: 'Solver not ready.', data: null, citations: [] }
      if (r.outcome === 'NOT_APPLICABLE') return { summary: `Mission not applicable: ${r.spec.reason}`, data: null, citations: [] }
      const st = r.strict.status
      const head = r.outcome === 'TARGET_MET' ? `Strict target feasible (${st}). Plan {${r.chosen.selectedCodes.join(', ') || 'no action needed'}}` : r.outcome === 'PARTIAL' ? `Strict target ${st} — no eligible combination meets it. Best diagnostic partial plan {${r.chosen.selectedCodes.join(', ')}}` : `Solver status ${st} — no claim`
      return { summary: `${head}: low ${egp(r.plan.minMinor)}, remaining reserve gap ${egp(r.plan.reserveGapMinor)}, cost ${egp(r.plan.costMinor)}. Independent verifier: ${r.verification.ok ? 'PASS' : 'FAIL'}. ${r.problem.excluded.length} interventions excluded (${r.problem.excluded.map((x) => x.code).join(', ') || 'none'}).`, data: { outcome: r.outcome, strict: r.strict.status, diag: r.diagnostic?.status, codes: r.chosen.selectedCodes }, citations: [r.chosen.runId] }
    },
  },
  {
    name: 'stress_test',
    description: 'Deterministic stresses and seeded Monte Carlo of a fixed plan.',
    params: { ids: 'string[]' },
    run: ({ s }, a) => {
      const r = stressTest(s, (a.ids as string[]) ?? [], Math.max(1, s.asOfDay))
      const fails = r.cases.filter((c) => !c.reserveMet)
      return { summary: `${fails.length}/${r.cases.length} stresses breach reserve (${fails.map((f) => f.label).join(', ') || 'none'}). Monte Carlo P5 low ${egp(r.monteCarlo.p5)}, breach share ${(r.monteCarlo.breachShare * 100).toFixed(0)}% under an illustrative, uncalibrated distribution.`, data: r, citations: [] }
    },
  },
  {
    name: 'chain_reaction',
    description: 'Trace exact model deltas if an event slips 14 days.',
    params: { eventId: 'string' },
    run: ({ s }, a) => {
      const c = chainReaction(s, String(a.eventId ?? ''))
      if (!c) return { summary: 'Event not found.', data: null, citations: [] }
      return { summary: `If ${c.event.label} (${egp(c.event.amountMinor)}) slips 14 days: low changes by ${egp(c.deltaMin)}, ${c.affectedDays.length} days affected, first breach ${c.breachFrom ?? '—'} → ${c.breachTo ?? '—'}; ${c.obligationsAtRisk.length} mandatory obligations newly below reserve.`, data: c, citations: [c.event.id, ...c.obligationsAtRisk.map((o) => o.id)] }
    },
  },
  {
    name: 'draft_reminder',
    description: 'Draft (never send) a customer reminder for an invoice.',
    params: { invoiceId: 'string' },
    run: ({ b, s }, a) => {
      const inv = b.invoices.find((i) => i.id === a.invoiceId) ?? b.invoices[0]
      if (!inv) return { summary: 'No invoices on record.', data: null, citations: [] }
      return { summary: `Draft reminder to ${inv.customer} for ${inv.id} (${egp(s.outstanding[inv.id] ?? 0)} outstanding). Draft only — requires approval; nothing is sent.`, data: { to: inv.customer, invoice: inv.id }, citations: [inv.id] }
    },
  },
  {
    name: 'request_supplier_change',
    description: 'Draft (never send) a supplier terms request.',
    params: { billId: 'string' },
    run: ({ b }, a) => {
      const bill = b.bills.find((x) => x.id === a.billId) ?? b.bills[0]
      if (!bill) return { summary: 'No supplier bills on record.', data: null, citations: [] }
      return { summary: `Draft request to ${bill.supplier} for ${bill.id}. ${bill.deferral?.status === 'confirmed' ? 'Agreement exists.' : 'No valid agreement — the request does not assume acceptance.'} Draft only.`, data: bill, citations: [bill.id] }
    },
  },
]

export function callTool(ctx: ToolCtx, name: string, args: Record<string, unknown> = {}): ToolResult {
  const t0 = performance.now()
  const def = TOOLS.find((t) => t.name === name)
  if (!def) return { tool: name, args, ok: false, summary: `Unknown tool ${name} — denied.`, data: null, citations: [], snapshotHash: ctx.s.hash, ms: 0 }
  for (const [k, ty] of Object.entries(def.params)) {
    if (args[k] === undefined) continue
    const v = args[k]
    const ok = ty === 'number' ? typeof v === 'number' : ty === 'string' ? typeof v === 'string' : Array.isArray(v)
    if (!ok) return { tool: name, args, ok: false, summary: `Schema validation failed for ${k}.`, data: null, citations: [], snapshotHash: ctx.s.hash, ms: 0 }
  }
  try {
    const r = def.run(ctx, args)
    return { tool: name, args, ok: true, ...r, snapshotHash: ctx.s.hash, ms: performance.now() - t0 }
  } catch (e) {
    return { tool: name, args, ok: false, summary: `Tool error: ${String(e)}`, data: null, citations: [], snapshotHash: ctx.s.hash, ms: performance.now() - t0 }
  }
}
