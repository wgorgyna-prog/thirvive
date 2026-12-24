// Canonical Financial Digital Twin (Modules 2, 27, 28; N04).
// Source → canonical object → dated cash event → snapshot. Settlements are incorporated here so every
// consumer (forecast, solver, AI tools, 3D world) reads one versioned state.
import { hashOf } from './hash.ts'
import { addDays, dateOfDay, dayOfDate } from './money.ts'
import type { Business, CashEvent, DataIssue, Intervention, Snapshot, TimingOption } from './types.ts'

export function addMonthsDay(startDate: string, day: number, months: number): number {
  const iso = dateOfDay(startDate, day)
  const [y, m, d] = iso.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, lastDay))
  return dayOfDate(startDate, target.toISOString().slice(0, 10))
}

/** Occurrence days for a cadence starting at firstDay through untilDay (inclusive). */
export function occurrences(startDate: string, cadence: 'weekly' | 'monthly' | 'quarterly', firstDay: number, untilDay: number): number[] {
  const out: number[] = []
  if (cadence === 'weekly') {
    for (let d = firstDay; d <= untilDay; d += 7) out.push(d)
    return out
  }
  const step = cadence === 'monthly' ? 1 : 3
  for (let k = 0; ; k++) {
    const d = addMonthsDay(startDate, firstDay, k * step)
    if (d > untilDay) break
    out.push(d)
  }
  return out
}

const monthIndex = (startDate: string, day: number) => Number(dateOfDay(startDate, day).slice(5, 7)) - 1

export function settledAmount(b: Business, type: 'invoice' | 'bill', id: string): number {
  return b.settlements.filter((s) => s.verified && s.target.type === type && s.target.id === id).reduce((a, s) => a + s.amountMinor, 0)
}

/** Generate canonical dated cash events for the base (no interventions). */
export function generateEvents(b: Business, horizon: number): { events: CashEvent[]; outstanding: Record<string, number> } {
  const events: CashEvent[] = []
  const outstanding: Record<string, number> = {}
  const H = Math.min(horizon, b.coverageDays)
  for (const inv of b.invoices) {
    const paid = settledAmount(b, 'invoice', inv.id)
    for (const s of b.settlements.filter((s) => s.verified && s.target.type === 'invoice' && s.target.id === inv.id)) {
      if (s.day <= H) events.push({ id: `${inv.id}#${s.id}`, economicId: inv.id, day: s.day, amountMinor: s.amountMinor, kind: 'receipt', certainty: 'actual', mandatory: false, label: `${inv.customer} receipt`, counterparty: inv.customer, source: { type: 'settlement', id: s.id }, evidenceIds: s.evidenceIds })
    }
    const rem = Math.max(0, inv.amountMinor - paid)
    outstanding[inv.id] = rem
    // Overdue receivables have unknown timing: they are recovery items, never assumed cash.
    if (rem > 0 && inv.dueDay > b.asOfDay && inv.dueDay <= H) {
      events.push({ id: paid > 0 ? `${inv.id}#remaining` : inv.id, economicId: inv.id, day: inv.dueDay, amountMinor: rem, kind: 'receivable', certainty: inv.disputed ? 'conditional' : inv.certainty, mandatory: false, label: `${inv.customer} invoice ${inv.id}`, counterparty: inv.customer, source: { type: 'invoice', id: inv.id }, evidenceIds: inv.evidenceIds })
    }
  }
  for (const bill of b.bills) {
    const paid = settledAmount(b, 'bill', bill.id)
    for (const s of b.settlements.filter((s) => s.verified && s.target.type === 'bill' && s.target.id === bill.id)) {
      if (s.day <= H) events.push({ id: `${bill.id}#${s.id}`, economicId: bill.id, day: s.day, amountMinor: -s.amountMinor, kind: 'payable', certainty: 'actual', mandatory: !!bill.mandatory, label: `${bill.supplier} payment`, counterparty: bill.supplier, source: { type: 'settlement', id: s.id }, evidenceIds: s.evidenceIds })
    }
    const rem = Math.max(0, bill.amountMinor - paid)
    outstanding[bill.id] = rem
    if (rem > 0 && bill.dueDay <= H) {
      // Unpaid past-due bills remain obligations: placed at max(due, asOf+1).
      const day = Math.max(bill.dueDay, Math.min(b.asOfDay + 1, H))
      events.push({ id: paid > 0 ? `${bill.id}#remaining` : bill.id, economicId: bill.id, day, amountMinor: -rem, kind: 'payable', certainty: 'confirmed', mandatory: !!bill.mandatory, label: `${bill.supplier} bill ${bill.id}`, counterparty: bill.supplier, source: { type: 'bill', id: bill.id }, evidenceIds: bill.evidenceIds })
    }
  }
  for (const e of b.events) {
    if (e.day <= H) events.push({ id: e.id, economicId: e.id, day: e.day, amountMinor: e.amountMinor, kind: e.kind, certainty: e.certainty, mandatory: e.mandatory || e.kind === 'payroll' || e.kind === 'tax', label: e.label, counterparty: e.counterparty, source: { type: 'event', id: e.id }, evidenceIds: e.evidenceIds })
  }
  const g = (b.policy.growthRatePct ?? 0) / 100
  const inf = (b.policy.costInflationPct ?? 0) / 100
  for (const r of b.recurring) {
    for (const d of occurrences(b.startDate, r.cadence, r.startDay, Math.min(H, r.endDay ?? H))) {
      const season = r.seasonality ? r.seasonality[monthIndex(b.startDate, d)] : 1
      const yr = Math.floor((d - 1) / 365)
      const growth = r.growth === 'revenue' ? Math.pow(1 + g, yr) : r.growth === 'cost' ? Math.pow(1 + inf, yr) : 1
      events.push({ id: `${r.id}@${d}`, economicId: `${r.id}@${d}`, day: d, amountMinor: Math.round(r.amountMinor * season * growth), kind: r.kind, certainty: yr >= 1 && r.growth ? 'expected' : r.certainty, mandatory: r.mandatory || r.kind === 'payroll' || r.kind === 'tax', label: r.label, source: { type: 'recurring', id: r.id }, evidenceIds: r.evidenceIds })
    }
  }
  for (const f of b.facilities.filter((f) => f.status === 'received')) {
    for (const rp of f.repayments) if (rp.day <= H) events.push({ id: `${f.id}#rp${rp.day}`, economicId: `${f.id}#rp${rp.day}`, day: rp.day, amountMinor: -rp.amountMinor, kind: 'financing_repayment', certainty: 'confirmed', mandatory: true, label: `${f.lender} repayment`, source: { type: 'facility', id: f.id }, evidenceIds: f.evidenceIds })
  }
  events.sort((a, b2) => a.day - b2.day || a.id.localeCompare(b2.id))
  return { events, outstanding }
}

function timingEligibility(opt: TimingOption | undefined, asOf: number, positiveName: string): { eligibility: Intervention['eligibility']; reason: string } {
  if (!opt || opt.status === 'none') return { eligibility: 'unavailable', reason: `No ${positiveName} on record — not assumed` }
  if (opt.toDay <= asOf) return { eligibility: 'unavailable', reason: 'Target date is already in the past' }
  if (opt.status === 'requested') return { eligibility: 'conditional', reason: `${positiveName} requested but not confirmed — needs evidence` }
  return { eligibility: 'eligible', reason: `${positiveName} confirmed with evidence` }
}

/** N04 — discover interventions from modeled data. Nothing is invented: unknown eligibility stays conditional. */
export function discoverInterventions(b: Business, outstanding: Record<string, number>, horizon: number): Intervention[] {
  const H = Math.min(horizon, b.coverageDays)
  const out: Intervention[] = []
  const base = { costMinor: 0, disruption: 0, effortHours: 0, savingsMinor: 0, recoveredMinor: 0, debtMinor: 0, preference: 0 }
  for (const inv of b.invoices) {
    const rem = outstanding[inv.id] ?? 0
    if (rem <= 0) continue // settled invoices can never be collected twice
    if (inv.dueDay <= b.asOfDay) continue // overdue: handled by recovery work items (promises)
    const el = timingEligibility(inv.accel, b.asOfDay, 'accelerated customer timing')
    const o = inv.accel
    const effects = o && o.status !== 'none' ? [{ day: inv.dueDay, amountMinor: -rem }, { day: o.toDay, amountMinor: rem }, ...(o.costMinor ? [{ day: o.costDay, amountMinor: -o.costMinor }] : [])] : []
    out.push({ ...base, id: `ACC:${inv.id}`, code: inv.alias ?? `ACC-${inv.id}`, label: `Collect ${inv.customer} earlier`, lever: 'accelerate', sourceIds: [inv.id], effects: effects.filter((e) => e.day <= H), costMinor: o?.costMinor ?? 0, disruption: 1, effortHours: 2, recoveredMinor: 0, ...el, eligibility: inv.disputed && el.eligibility === 'eligible' ? 'conditional' : el.eligibility, requires: 'Confirmed accelerated timing from customer', evidenceIds: o?.evidenceIds ?? inv.evidenceIds, group: `INV:${inv.id}` })
  }
  for (const bill of b.bills) {
    const rem = outstanding[bill.id] ?? 0
    if (rem <= 0) continue
    const o = bill.deferral
    let el = timingEligibility(o, b.asOfDay, 'supplier deferral agreement')
    const effectiveDue = Math.max(bill.dueDay, b.asOfDay + 1)
    if (o && o.toDay <= effectiveDue) el = { eligibility:'unavailable', reason:'No future deferral window' }
    if (bill.mandatory) el = { eligibility: 'unavailable', reason: 'Mandatory obligation — never deferred automatically' }
    else if (bill.critical && el.eligibility === 'eligible') el = { eligibility: 'conditional', reason: 'Critical supplier — owner confirmation required' }
    const effects = o && o.status !== 'none' ? [{ day: effectiveDue, amountMinor: rem }, { day: o.toDay, amountMinor: -rem }, ...(o.costMinor ? [{ day: o.costDay, amountMinor: -o.costMinor }] : [])] : []
    out.push({ ...base, id: `DEF:${bill.id}`, code: bill.alias ?? `DEF-${bill.id}`, label: `Defer ${bill.supplier} payment`, lever: 'defer_payable', sourceIds: [bill.id], effects: effects.filter((e) => e.day <= H), costMinor: o?.costMinor ?? 0, disruption: 2, effortHours: 1, ...el, requires: 'Valid supplier agreement', evidenceIds: o?.evidenceIds ?? bill.evidenceIds, group: `BILL:${bill.id}` })
  }
  for (const e of b.events) {
    if (e.day <= b.asOfDay || e.amountMinor >= 0 || e.mandatory || e.kind === 'payroll' || e.kind === 'tax' || e.day > H) continue
    if (e.deferral) {
      const el = timingEligibility(e.deferral, b.asOfDay, 'approved deferral')
      const o = e.deferral
      out.push({ ...base, id: `DSP:${e.id}`, code: e.alias ?? `DSP-${e.id}`, label: `Defer ${e.label}`, lever: 'defer_spend', sourceIds: [e.id], effects: [{ day: e.day, amountMinor: -e.amountMinor }, { day: o.toDay, amountMinor: e.amountMinor }, ...(o.costMinor ? [{ day: o.costDay, amountMinor: -o.costMinor }] : [])].filter((x) => x.day <= H), costMinor: o.costMinor, disruption: 1, effortHours: 0.5, ...el, requires: 'Eligible discretionary spend and approval', evidenceIds: e.evidenceIds, group: `EV:${e.id}` })
    }
    if (e.cancellable) {
      out.push({ ...base, id: `CAN:${e.id}`, code: `CAN-${e.id}`, label: `Cancel ${e.label}`, lever: 'cancel_spend', sourceIds: [e.id], effects: [{ day: e.day, amountMinor: -e.amountMinor }], costMinor: 0, disruption: e.cancellable.disruption, effortHours: 0.5, savingsMinor: -e.amountMinor, eligibility: e.day > b.asOfDay ? 'eligible' : 'unavailable', reason: 'Discretionary spend marked cancellable in data', requires: 'Owner approval', evidenceIds: e.evidenceIds, group: `EV:${e.id}` })
    }
  }
  for (const r of b.recurring) {
    if (!r.reducible || r.amountMinor >= 0 || r.mandatory || r.kind === 'payroll' || r.kind === 'tax') continue
    const rd = r.reducible
    const effects = occurrences(b.startDate, r.cadence, r.startDay, Math.min(H, r.endDay ?? H))
      .filter((d) => d >= rd.fromDay && d > b.asOfDay)
      .map((d) => {
        const season = r.seasonality ? r.seasonality[monthIndex(b.startDate, d)] : 1
        return { day: d, amountMinor: Math.round((-r.amountMinor * season * rd.pct) / 100) }
      })
    const sav = effects.reduce((a, x) => a + x.amountMinor, 0)
    out.push({ ...base, id: `RED:${r.id}`, code: `RED-${r.id}`, label: rd.label, lever: 'reduce_recurring', sourceIds: [r.id], effects, costMinor: 0, disruption: rd.disruption, effortHours: 2, savingsMinor: sav, eligibility: rd.status === 'confirmed' ? 'eligible' : 'conditional', reason: rd.status === 'confirmed' ? 'Reduction confirmed feasible by owner policy' : 'Reduction requested — vendor/contract terms unconfirmed', requires: 'Contract allows change', evidenceIds: r.evidenceIds, group: `REC:${r.id}` })
  }
  for (const f of b.facilities.filter((f) => f.status !== 'received')) {
    let eligibility: Intervention['eligibility'] = 'eligible'
    let reason = 'Verified committed facility, debt permitted by policy'
    if (f.drawDay <= b.asOfDay) {
      eligibility = 'unavailable'
      reason = 'The draw date has passed'
    } else if (!f.enabled) {
      eligibility = 'conditional'
      reason = 'Disabled by default — owner must explicitly enable as a verified conditional facility'
    } else if (!b.policy.allowDebt) {
      eligibility = 'unavailable'
      reason = 'Business policy does not permit new debt'
    } else if (f.drawMinor > b.policy.maxDebtMinor) {
      eligibility = 'unavailable'
      reason = 'Draw exceeds policy debt limit'
    } else if (f.status !== 'committed') {
      eligibility = 'conditional'
      reason = `Facility status "${f.status}" — not committed`
    }
    const effects = [{ day: f.drawDay, amountMinor: f.drawMinor }, ...f.repayments.map((r) => ({ day: r.day, amountMinor: -r.amountMinor }))].filter((e) => e.day <= H)
    out.push({ ...base, id: `FAC:${f.id}`, code: f.alias ?? `FAC-${f.id}`, label: `Draw ${f.lender} facility`, lever: 'draw_facility', sourceIds: [f.id], effects, costMinor: f.costMinor, disruption: 1, effortHours: 3, debtMinor: f.drawMinor, eligibility, reason, requires: 'Verified facility and permitted debt', evidenceIds: f.evidenceIds, group: `FAC:${f.id}` })
  }
  for (const w of b.work) {
    if (w.actionDay > H) continue
    if (w.kind === 'overdue_promise' && w.invoiceId && (outstanding[w.invoiceId] ?? 0) <= 0) continue
    const amount = w.kind === 'overdue_promise' && w.invoiceId ? Math.min(w.amountMinor, outstanding[w.invoiceId] ?? 0) : w.amountMinor
    const ok = w.status === 'documented'
    const lbl = w.kind === 'unbilled' ? `Bill unbilled work — ${w.customer}` : w.kind === 'deposit' ? `Request contractual deposit — ${w.customer}` : w.kind === 'underbilled' ? `Correct under-billing — ${w.customer}` : `Secure promised payment — ${w.customer}`
    out.push({ ...base, id: `REV:${w.id}`, code: `REV-${w.id}`, label: lbl, lever: 'bill_work', sourceIds: [w.id, ...(w.invoiceId ? [w.invoiceId] : [])], effects: w.cashDay <= H ? [{ day: Math.max(w.cashDay, b.asOfDay + 1), amountMinor: amount }] : [], costMinor: 0, disruption: 1, effortHours: w.effortHours, recoveredMinor: amount, eligibility: ok ? 'eligible' : 'conditional', reason: ok ? 'Delivered work / contract term documented' : w.status === 'disputed' ? 'Customer dispute open — needs resolution' : 'Missing delivery evidence', requires: 'Documented entitlement', evidenceIds: w.evidenceIds, group: w.invoiceId ? `INV:${w.invoiceId}` : `WRK:${w.id}` })
  }
  for (const h of b.hires) {
    h.startOptions.forEach((s, k) => {
      if (s > H) return
      const effects: { day: number; amountMinor: number }[] = [{ day: s, amountMinor: -h.onboardingCostMinor }]
      for (const d of occurrences(b.startDate, 'monthly', s, H)) effects.push({ day: d, amountMinor: -h.monthlySalaryMinor })
      if (h.upliftStatus === 'confirmed') for (const d of occurrences(b.startDate, 'monthly', s + h.upliftLagDays, H)) effects.push({ day: d, amountMinor: h.monthlyRevenueUpliftMinor })
      out.push({ ...base, id: `HIRE:${h.id}@${s}`, code: `HIRE-${dateOfDay(b.startDate, s).slice(0, 7)}`, label: `Hire ${h.role} starting ${dateOfDay(b.startDate, s)}`, lever: 'hire_start', sourceIds: [h.id], effects, costMinor: 0, disruption: 0, effortHours: 0, eligibility: s > b.asOfDay ? 'eligible' : 'unavailable', reason: h.upliftStatus === 'confirmed' ? 'Hire plan with confirmed revenue uplift' : 'Hire plan; revenue uplift estimated and excluded from strict test', requires: 'Owner growth intention', evidenceIds: [], requiredGroup: `HIRE:${h.id}`, group: `HIRE:${h.id}`, preference: k })
    })
  }
  for (const inv of b.investments) {
    inv.startOptions.forEach((s, k) => {
      if (s > H) return
      const effects: { day: number; amountMinor: number }[] = [{ day: s, amountMinor: -inv.capexMinor }]
      for (const d of occurrences(b.startDate, 'monthly', s + 30, H)) {
        const ramp = Math.min(1, (d - s) / Math.max(1, inv.rampDays))
        effects.push({ day: d, amountMinor: Math.round(inv.monthlyRevenueMinor * ramp) - inv.monthlyCostMinor })
      }
      out.push({ ...base, id: `EXP:${inv.id}@${s}`, code: `EXP-${dateOfDay(b.startDate, s).slice(0, 7)}`, label: `${inv.label} from ${dateOfDay(b.startDate, s)}`, lever: 'expansion_start', sourceIds: [inv.id], effects, costMinor: 0, disruption: 0, effortHours: 0, eligibility: s > b.asOfDay ? 'eligible' : 'unavailable', reason: 'Expansion plan (assumption-driven ramp)', requires: 'Confirmed growth intention', evidenceIds: [], requiredGroup: `EXP:${inv.id}`, group: `EXP:${inv.id}`, preference: k })
    })
  }
  for (const option of out) {
    if (option.eligibility !== 'eligible' || !['accelerate','defer_payable','defer_spend','draw_facility'].includes(option.lever)) continue
    if (!option.evidenceIds.length || option.evidenceIds.some(id => !b.evidence.some(e => e.id===id && !e.conflict && e.rawHash && e.receivedDay<=b.asOfDay && ['verified','confirmed'].includes(e.tier)))) {
      option.eligibility='conditional'
      option.reason='Missing or conflicting timing evidence'
    }
  }
  return out
}

/** Data Health (Module 8): missing, stale, conflicting, estimated — prioritized by decision impact. */
export function dataIssues(b: Business, events: CashEvent[], outstanding: Record<string, number>): DataIssue[] {
  const ev = new Map(b.evidence.map((e) => [e.id, e]))
  const issues: DataIssue[] = []
  for (const e of events) {
    if (e.certainty === 'actual') continue
    const tiers = e.evidenceIds.map((id) => ev.get(id)?.tier ?? 'missing')
    if (tiers.length === 0 || tiers.every((t) => t === 'missing')) issues.push({ id: `MISS:${e.id}`, severity: Math.abs(e.amountMinor) > b.policy.reserveMinor / 2 ? 'pressure' : 'watch', type: 'missing', message: `No evidence for ${e.label}`, refId: e.economicId, impactMinor: Math.abs(e.amountMinor) })
    else if (tiers.every((t) => t === 'estimated')) issues.push({ id: `EST:${e.id}`, severity: 'watch', type: 'estimated', message: `${e.label} is estimated`, refId: e.economicId, impactMinor: Math.abs(e.amountMinor) })
  }
  for (const x of b.evidence) {
    if (x.conflict) issues.push({ id: `CONF:${x.id}`, severity: 'pressure', type: 'conflict', message: x.conflict, refId: x.id, impactMinor: 0 })
    else if (b.asOfDay - x.receivedDay > 30 && x.tier !== 'verified') issues.push({ id: `STALE:${x.id}`, severity: 'watch', type: 'stale', message: `${x.label} is older than 30 days`, refId: x.id, impactMinor: 0 })
  }
  for (const inv of b.invoices) {
    const rem = outstanding[inv.id] ?? 0
    if (rem > 0 && inv.dueDay <= b.asOfDay) issues.push({ id: `OVD:${inv.id}`, severity: 'pressure', type: 'missing', message: `${inv.customer} invoice ${inv.id} overdue — collection date unknown, excluded from forecast`, refId: inv.id, impactMinor: rem })
    if (inv.disputed) issues.push({ id: `DSP:${inv.id}`, severity: 'pressure', type: 'conflict', message: `${inv.customer} disputes invoice ${inv.id}`, refId: inv.id, impactMinor: rem })
  }
  for (const l of resolveSources(b)) {
    if (l.status === 'ambiguous') issues.push({ id: `AMB:${l.sourceId}`, severity: 'watch', type: 'ambiguous', message: `Source record ${l.sourceId} may duplicate ${l.candidate} — routed to review, not counted`, refId: l.sourceId, impactMinor: 0 })
    if (l.status === 'duplicate') issues.push({ id: `DUP:${l.sourceId}`, severity: 'watch', type: 'duplicate', message: `Source record ${l.sourceId} is a duplicate representation of ${l.economicId} — counted once`, refId: l.sourceId, impactMinor: 0 })
  }
  const rank = { critical: 0, pressure: 1, watch: 2 }
  return issues.sort((a, b2) => rank[a.severity] - rank[b2.severity] || b2.impactMinor - a.impactMinor)
}

export interface SourceLink {
  sourceId: string
  status: 'matched' | 'duplicate' | 'ambiguous' | 'unmatched'
  economicId?: string
  candidate?: string
}

/** Module 27 — identity resolution. Duplicate source representations map to ONE economic event. */
export function resolveSources(b: Business): SourceLink[] {
  const objects = [...b.invoices.map((i) => ({ id: i.id, cp: i.customer, amt: i.amountMinor, day: i.dueDay, kind: 'invoice' })), ...b.bills.map((x) => ({ id: x.id, cp: x.supplier, amt: x.amountMinor, day: x.dueDay, kind: 'bill' }))]
  const seen = new Set<string>()
  return b.sources.map((s) => {
    const byRef = s.ref ? objects.find((o) => o.id === s.ref) : undefined
    if (byRef) {
      const first = !seen.has(byRef.id)
      seen.add(byRef.id)
      return { sourceId: s.id, status: first ? 'matched' : 'duplicate', economicId: byRef.id }
    }
    const near = objects.find((o) => o.cp === s.counterparty && o.amt === s.amountMinor && Math.abs(o.day - s.day) <= 10)
    if (near) return { sourceId: s.id, status: 'ambiguous', candidate: near.id }
    return { sourceId: s.id, status: 'unmatched' }
  })
}

export interface ScenarioAssumption {
  type: 'shift_event' | 'scale_kind' | 'add_event' | 'delay_receivables' | 'remove_event'
  economicId?: string
  toDay?: number
  kind?: 'revenue' | 'receivable' | 'inflows'
  pct?: number
  fromDay?: number
  day?: number
  amountMinor?: number
  label?: string
  days?: number
}

/** Apply hypothetical assumptions to a COPY of events. Actual events are immutable. */
export function applyAssumptions(events: CashEvent[], as: ScenarioAssumption[], horizon: number): CashEvent[] {
  let out = events.map((e) => ({ ...e }))
  for (const a of as) {
    if (a.type === 'shift_event') out = out.map((e) => (e.economicId === a.economicId && e.certainty !== 'actual' ? { ...e, day: Math.min(horizon, a.toDay ?? e.day), certainty: 'hypothetical' } : e))
    if (a.type === 'remove_event') out = out.filter((e) => e.economicId !== a.economicId || e.certainty === 'actual')
    if (a.type === 'delay_receivables') out = out.map((e) => (e.amountMinor > 0 && e.certainty !== 'actual' && (e.kind === 'receivable' || e.kind === 'revenue') ? { ...e, day: e.day + (a.days ?? 0) } : e)).filter((e) => e.day <= horizon)
    if (a.type === 'scale_kind') out = out.map((e) => (e.amountMinor > 0 && e.certainty !== 'actual' && e.day >= (a.fromDay ?? 0) && (a.kind === 'inflows' || e.kind === a.kind || (a.kind === 'revenue' && e.kind === 'receivable')) ? { ...e, amountMinor: Math.round((e.amountMinor * (100 + (a.pct ?? 0))) / 100) } : e))
    if (a.type === 'add_event' && a.day && a.amountMinor) out.push({ id: `HYP:${a.label ?? 'event'}@${a.day}`, economicId: `HYP:${a.label}@${a.day}`, day: a.day, amountMinor: a.amountMinor, kind: a.amountMinor > 0 ? 'receipt' : 'operating', certainty: 'hypothetical', mandatory: false, label: a.label ?? 'Hypothetical event', source: { type: 'event', id: 'scenario' }, evidenceIds: [] })
  }
  return out.sort((a, b) => a.day - b.day || a.id.localeCompare(b.id))
}

/** Build the canonical versioned snapshot. Hash covers events, settlements, eligibility, policy, assumptions. */
export function buildSnapshot(b: Business, horizon = 91, assumptions: ScenarioAssumption[] = []): Snapshot {
  assertSettlements(b)
  const H = horizon
  const { events: raw, outstanding } = generateEvents(b, H)
  const events = assumptions.length ? applyAssumptions(raw, assumptions, Math.min(H, b.coverageDays)) : raw
  const interventions = discoverInterventions(b, outstanding, H)
  const issues = dataIssues(b, events, outstanding)
  const hash = hashOf({
    b: b.id, startDate: b.startDate, revision: b.revision, evidence: b.evidence, sources: b.sources,
    opening: b.openingCashMinor,
    asOf: b.asOfDay,
    H,
    cov: b.coverageDays,
    policy: b.policy,
    events: events.map((e) => [e.id, e.day, e.amountMinor, e.certainty, e.mandatory]),
    settlements: b.settlements.map((s) => [s.id, s.target.id, s.day, s.amountMinor, s.verified]),
    iv: interventions.map((i) => [i.id, i.eligibility, i.costMinor, i.effects]),
    assumptions,
  })
  return { businessId: b.id, revision: b.revision, hash, opening: b.openingCashMinor, asOfDay: b.asOfDay, horizonDays: H, coverageDays: Math.min(H, b.coverageDays), policy: b.policy, events, interventions, outstanding, issues, startDate: b.startDate }
}

export const isoDay = (s: Snapshot, day: number) => addDays(s.startDate, day - 1)


/** Fail closed on malformed receipts, including data restored from earlier clients. */
export function assertSettlements(b: Business) {
  const seen = new Set<string>()
  const totals = new Map<string, number>()
  for (const s of b.settlements) {
    const id = s.id.normalize('NFKC').toUpperCase().replace(/[\s_.-]/gu, '')
    if (!id || seen.has(id)) throw Error('duplicate-settlement')
    seen.add(id)
    if (!s.verified) continue
    const target = (s.target.type === 'invoice' ? b.invoices : b.bills).find(x => x.id === s.target.id)
    const key = s.target.type + ':' + s.target.id
    const sum = (totals.get(key) ?? 0) + s.amountMinor
    if (!target || !Number.isSafeInteger(s.amountMinor) || s.amountMinor <= 0 || sum > target.amountMinor ||
        !Number.isInteger(s.day) || s.day < 1 || s.day > b.asOfDay) throw Error('invalid-settlement')
    totals.set(key, sum)
    const bank = s.evidenceIds.filter(ref => b.evidence.some(e => e.id === ref && e.source === 'bank' && e.tier === 'verified' && e.receivedDay <= b.asOfDay))
    if (!bank.length || bank.includes('EV-BANK-SYN')) throw Error('unverified-settlement')
    for (const ref of bank) {
      if (seen.has('bank:' + ref)) throw Error('duplicate-evidence')
      seen.add('bank:' + ref)
    }
  }
}
