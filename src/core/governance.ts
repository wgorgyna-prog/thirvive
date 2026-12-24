import { assertSettlements } from './twin.ts'
// Modules 12, 17–22, N09, N10 — plans, exact action payloads, version-bound approvals, simulated
// execution (demo-only, never external), independent outcome reconciliation, decision memory.
import { hashOf } from './hash.ts'
import { dateOfDay } from './money.ts'
import type { MissionResult } from './missions.ts'
import type { SolverRun } from './solver/types.ts'
import type { Business, Intervention, Snapshot } from './types.ts'

export type PlanStatus = 'selected' | 'needs_refresh' | 'superseded'
export interface Plan {
  id: string
  businessId: string
  mission: string
  snapshotHash: string
  revision: number
  runId: string
  solverStatus: SolverRun['status']
  mode: SolverRun['mode']
  interventionIds: string[]
  codes: string[]
  expectedMinMinor: number
  reserveGapMinor: number
  costMinor: number
  targetMet: boolean | null
  partial: boolean
  status: PlanStatus
  createdAt: number
  rationale: string
}

export type ActionStatus = 'draft' | 'ready' | 'approved' | 'executing' | 'executed' | 'failed' | 'unknown' | 'invalidated'
export interface Action {
  id: string
  planId: string
  businessId: string
  interventionId: string
  code: string
  type: 'customer_reminder' | 'supplier_request' | 'internal_approval' | 'facility_request' | 'invoice' | 'vendor_change' | 'hiring_task' | 'expansion_task'
  recipient: string
  channel: 'email (simulated)' | 'internal task' | 'bank portal (simulated)'
  subject: string
  body: string
  disclosure: string
  amountMinor: number
  targetDate: string
  prerequisites: string[]
  snapshotHash: string
  payloadHash: string
  status: ActionStatus
  approval?: { by: string; at: number; payloadHash: string; snapshotHash: string }
  executedAt?: number
  log: { at: number; msg: string }[]
  demoOnly: true
}

export interface Outcome {
  actionId: string
  status: 'pending' | 'verified' | 'partial' | 'failed'
  expectedMinor: number
  verifiedMinor: number
  remainingMinor: number
  settlementIds: string[]
  attribution: string
}

export interface DecisionRecord {
  id: string
  at: number
  actor: string
  kind: 'plan_selected' | 'approved' | 'executed' | 'outcome' | 'invalidated' | 'reoptimized' | 'settlement' | 'data_change' | 'scenario'
  ref: string
  snapshotHash: string
  rationale: string
  expected?: string
  actual?: string
}

export interface AuditEntry {
  seq: number
  at: number
  actor: string
  action: string
  ref: string
  hash: string
  prevHash: string
}

export function appendAudit(log: AuditEntry[], actor: string, action: string, ref: string, at = Date.now()): AuditEntry[] {
  const prev = log[log.length - 1]
  const prevHash = prev?.hash ?? 'GENESIS'
  const seq = (prev?.seq ?? 0) + 1
  return [...log, { seq, at, actor, action, ref, prevHash, hash: hashOf({ seq, at, actor, action, ref, prevHash }) }]
}

export function verifyAuditChain(log: AuditEntry[]): boolean {
  return log.every((e, i) => e.prevHash === (i === 0 ? 'GENESIS' : log[i - 1].hash) && e.hash === hashOf({ seq: e.seq, at: e.at, actor: e.actor, action: e.action, ref: e.ref, prevHash: e.prevHash }))
}

export function planFromMission(r: MissionResult, b: Business, at = Date.now()): Plan {
  return {
    id: `PLAN-${r.snapshot.hash.slice(0, 6)}-${r.chosen.selectedCodes.join('') || '0'}`,
    businessId: b.id,
    mission: r.type,
    snapshotHash: r.snapshot.hash,
    revision: b.revision,
    runId: r.chosen.runId,
    solverStatus: r.chosen.status,
    mode: r.chosen.mode,
    interventionIds: r.chosen.selected,
    codes: r.chosen.selectedCodes,
    expectedMinMinor: r.plan.minMinor,
    reserveGapMinor: r.plan.reserveGapMinor,
    costMinor: r.plan.costMinor,
    targetMet: r.chosen.targetMet,
    partial: r.chosen.partial,
    status: 'selected',
    createdAt: at,
    rationale: r.chosen.proof,
  }
}

export const payloadOf = (a: Pick<Action, 'recipient' | 'channel' | 'subject' | 'body' | 'amountMinor' | 'targetDate' | 'snapshotHash' | 'interventionId'>) => hashOf({ r: a.recipient, c: a.channel, s: a.subject, b: a.body, a: a.amountMinor, d: a.targetDate, h: a.snapshotHash, i: a.interventionId })

export function draftAction(plan: Plan, iv: Intervention, b: Business, s: Snapshot, at = Date.now()): Action {
  const egp = (m: number) => `EGP ${(m / 100).toLocaleString('en-US')}`
  const inv = b.invoices.find((x) => iv.sourceIds.includes(x.id))
  const bill = b.bills.find((x) => iv.sourceIds.includes(x.id))
  const ev = b.events.find((x) => iv.sourceIds.includes(x.id))
  const newDay = iv.effects.find((e) => (iv.lever === 'accelerate' || iv.lever === 'draw_facility' ? e.amountMinor > 0 : e.amountMinor < 0))?.day ?? iv.effects[0]?.day ?? 1
  const amount = Math.abs(iv.effects.find((e) => e.amountMinor > 0)?.amountMinor ?? iv.effects[0]?.amountMinor ?? 0)
  const date = dateOfDay(b.startDate, newDay)
  let type: Action['type'] = 'internal_approval'
  let recipient = b.owner
  let channel: Action['channel'] = 'internal task'
  let subject = iv.label
  let body = ''
  let disclosure = 'Internal only. No external disclosure.'
  switch (iv.lever) {
    case 'accelerate':
      type = 'customer_reminder'
      recipient = inv?.customer ?? 'Customer'
      channel = 'email (simulated)'
      subject = `Invoice ${inv?.id}: confirming payment on ${date}`
      body = `Dear ${inv?.customer},\n\nThank you for confirming early settlement of invoice ${inv?.id} (${egp(s.outstanding[inv?.id ?? ''] ?? amount)}) on ${date}, with the agreed early-payment arrangement.\n\nKind regards,\n${b.name}`
      disclosure = `Discloses invoice ${inv?.id}, amount and agreed date to ${inv?.customer}.`
      break
    case 'defer_payable':
      type = 'supplier_request'
      recipient = bill?.supplier ?? 'Supplier'
      channel = 'email (simulated)'
      subject = `Bill ${bill?.id}: payment rescheduled to ${dateOfDay(b.startDate, bill?.deferral?.toDay ?? newDay)}`
      body = `Dear ${bill?.supplier},\n\nAs agreed, payment of bill ${bill?.id} (${egp(s.outstanding[bill?.id ?? ''] ?? amount)}) moves to ${dateOfDay(b.startDate, bill?.deferral?.toDay ?? newDay)} with a fee of ${egp(iv.costMinor)}.\n\nKind regards,\n${b.name}`
      disclosure = `Discloses bill ${bill?.id} and the revised date to ${bill?.supplier}.`
      break
    case 'defer_spend':
    case 'cancel_spend':
      subject = `${iv.lever === 'cancel_spend' ? 'Cancel' : 'Defer'} ${ev?.label ?? 'spend'} (${egp(Math.abs(ev?.amountMinor ?? 0))})`
      body = `Internal approval to ${iv.lever === 'cancel_spend' ? 'cancel' : `defer to ${dateOfDay(b.startDate, ev?.deferral?.toDay ?? newDay)}`} ${ev?.label}.`
      break
    case 'reduce_recurring':
      type = 'vendor_change'
      subject = iv.label
      body = `Internal task: implement "${iv.label}" from ${dateOfDay(b.startDate, iv.effects[0]?.day ?? 1)}. Modeled savings ${egp(iv.savingsMinor)} over the horizon.`
      break
    case 'draw_facility':
      type = 'facility_request'
      channel = 'bank portal (simulated)'
      recipient = b.facilities.find((f) => iv.sourceIds.includes(f.id))?.lender ?? 'Lender'
      subject = `Drawdown request ${egp(iv.debtMinor)} on ${date}`
      body = `Request to draw ${egp(iv.debtMinor)} on ${date}. Repayments: ${iv.effects.filter((e) => e.amountMinor < 0).map((e) => `${egp(-e.amountMinor)} on ${dateOfDay(b.startDate, e.day)}`).slice(0, 4).join('; ')}${iv.effects.length > 5 ? '…' : ''}. Economic cost ${egp(iv.costMinor)}.`
      disclosure = 'Discloses requested amount to lender.'
      break
    case 'bill_work':
      type = 'invoice'
      recipient = b.work.find((w) => iv.sourceIds.includes(w.id))?.customer ?? 'Customer'
      channel = 'email (simulated)'
      subject = `${iv.label} — ${egp(iv.recoveredMinor)}`
      body = `Prepared invoice/request for ${egp(iv.recoveredMinor)} based on documented evidence (${iv.evidenceIds.join(', ')}). Expected cash ${date}.`
      disclosure = `Discloses amount and supporting reference to ${recipient}.`
      break
    case 'hire_start':
      type = 'hiring_task'
      subject = iv.label
      body = `Internal task: open requisition; target start ${date}.`
      break
    case 'expansion_start':
      type = 'expansion_task'
      subject = iv.label
      body = `Internal task: prepare expansion start ${date}; capex per plan.`
      break
  }
  const prerequisites = [iv.requires, ...(iv.eligibility !== 'eligible' ? [iv.reason] : [])]
  const core = { recipient, channel, subject, body, amountMinor: amount, targetDate: date, snapshotHash: plan.snapshotHash, interventionId: iv.id }
  return { id: `ACT-${plan.id.slice(5)}-${iv.code}`, planId: plan.id, businessId: b.id, code: iv.code, type, disclosure, prerequisites, payloadHash: payloadOf(core), status: 'ready', log: [{ at, msg: 'Draft prepared from selected plan' }], demoOnly: true, ...core }
}

export interface ApprovalCheck {
  valid: boolean
  reason: string
}

/** Approval is bound to the exact payload hash AND snapshot. Any edit or material change invalidates it. */
export function validateApproval(a: Action, currentSnapshotHash: string): ApprovalCheck {
  if (!a.approval) return { valid: false, reason: 'Not approved' }
  if (payloadOf(a) !== a.approval.payloadHash) return { valid: false, reason: 'Payload changed after approval — approval void' }
  if (a.payloadHash !== a.approval.payloadHash) return { valid: false, reason: 'Revision hash mismatch — approval void' }
  if (a.approval.snapshotHash !== currentSnapshotHash) return { valid: false, reason: 'Financial snapshot changed since approval — Needs Refresh' }
  return { valid: true, reason: 'Approval matches exact payload and current snapshot' }
}

export function approve(a: Action, by: string, currentSnapshotHash: string, at = Date.now()): Action {
  if (a.snapshotHash !== currentSnapshotHash) return { ...a, status: 'invalidated', log: [...a.log, { at, msg: 'Approval refused: stale snapshot' }] }
  const ph = payloadOf(a)
  return { ...a, payloadHash: ph, status: 'approved', approval: { by, at, payloadHash: ph, snapshotHash: currentSnapshotHash }, log: [...a.log, { at, msg: `Approved by ${by} (payload ${ph.slice(0, 10)})` }] }
}

/** Edit payload: produces a new revision; prior approval no longer validates. */
export function editAction(a: Action, patch: Partial<Pick<Action, 'recipient' | 'subject' | 'body' | 'amountMinor' | 'targetDate'>>, at = Date.now()): Action {
  const next = { ...a, ...patch }
  return { ...next, payloadHash: payloadOf(next), status: a.approval ? 'ready' : a.status, log: [...a.log, { at, msg: `Payload edited (${Object.keys(patch).join(', ')})${a.approval ? ' — previous approval void' : ''}` }] }
}

/** Simulated execution: revalidates, never contacts anyone, never changes cash. */
export function execute(a: Action, currentSnapshotHash: string, at = Date.now()): Action {
  const chk = validateApproval(a, currentSnapshotHash)
  if (!chk.valid) return { ...a, status: a.approval ? 'invalidated' : a.status, log: [...a.log, { at, msg: `Execution blocked: ${chk.reason}` }] }
  return { ...a, status: 'executed', executedAt: at, log: [...a.log, { at, msg: 'Executed in DEMO mode (simulated — no external message sent, no cash changed)' }] }
}

/** Independent reconciliation: only verified settlements count; "sent" ≠ "paid". */
export function reconcile(a: Action, b: Business, iv: Intervention | undefined): Outcome {
  assertSettlements(b)
  const srcInv = a.businessId === b.id && a.type === 'customer_reminder' && iv && iv.id === a.interventionId && iv.lever === 'accelerate' && iv.sourceIds.length === 1
    ? b.invoices.find(i => i.id === iv.sourceIds[0]) : undefined
  if (!srcInv || a.status !== 'executed') {
    return { actionId: a.id, status: 'pending', expectedMinor: a.amountMinor, verifiedMinor: 0, remainingMinor: a.amountMinor, settlementIds: [], attribution: 'Execution alone does not establish financial impact.' }
  }
  const sets = b.settlements.filter((s) => s.verified && s.target.type === 'invoice' && s.target.id === srcInv.id)
  const got = sets.reduce((x, s) => x + s.amountMinor, 0)
  const status = got <= 0 ? 'pending' : got >= srcInv.amountMinor ? 'verified' : 'partial'
  return { actionId: a.id, status, expectedMinor: srcInv.amountMinor, verifiedMinor: got, remainingMinor: Math.max(0, srcInv.amountMinor - got), settlementIds: sets.map((s) => s.id), attribution: got > 0 ? 'Receipt matched to invoice by reference. Attribution to the reminder is qualified: the customer may have paid regardless.' : 'No verified receipt yet — sending a message is not cash.' }
}

/** N09 — material change: invalidate stale plans and approvals. */
export function invalidateStale(plans: Plan[], actions: Action[], currentHashes: Set<string>, at = Date.now()): { plans: Plan[]; actions: Action[]; changed: string[] } {
  const changed: string[] = []
  const p2 = plans.map((p) => {
    if (p.status === 'selected' && !currentHashes.has(p.snapshotHash)) {
      changed.push(p.id)
      return { ...p, status: 'needs_refresh' as PlanStatus }
    }
    return p
  })
  const a2 = actions.map((a) => {
    if ((a.status === 'approved' || a.status === 'ready') && !currentHashes.has(a.snapshotHash)) {
      changed.push(a.id)
      return { ...a, status: 'invalidated' as ActionStatus, log: [...a.log, { at, msg: 'Invalidated: financial snapshot changed (material change)' }] }
    }
    return a
  })
  return { plans: p2, actions: a2, changed }
}

/** N09 — guard against stale solver responses overwriting newer state. */
export function acceptRun(currentHash: string, run: { snapshotHash: string }): boolean {
  return run.snapshotHash === currentHash
}

/** Module 22 / N10 — learn from verified history (reported, never silently fed into the solver). */
export function learning(actions: Action[], outcomes: Outcome[]) {
  const byType = new Map<string, { n: number; expected: number; verified: number }>()
  for (const o of outcomes) {
    const a = actions.find((x) => x.id === o.actionId)
    if (!a || o.status === 'pending') continue
    const r = byType.get(a.type) ?? { n: 0, expected: 0, verified: 0 }
    r.n++
    r.expected += o.expectedMinor
    r.verified += o.verifiedMinor
    byType.set(a.type, r)
  }
  return [...byType.entries()].map(([type, r]) => ({ type, n: r.n, realization: r.expected ? r.verified / r.expected : null }))
}
