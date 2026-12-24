// Independent evaluator: recomputes dated cash from scratch (own loop, not the solver's matrices) and
// checks hard constraints, conflicts, costs and stated objective values before display or approval.
import type { Snapshot } from '../types.ts'
import type { SolverRun } from './types.ts'

export interface Verification {
  ok: boolean
  checks: { name: string; ok: boolean; detail: string }[]
  minMinor: number
  costMinor: number
}

export function verifyRun(s: Snapshot, run: SolverRun): Verification {
  const checks: Verification['checks'] = []
  const ivs = run.selected.map((id) => s.interventions.find((i) => i.id === id))
  checks.push({ name: 'snapshot identity', ok: run.snapshotHash === s.hash, detail: run.snapshotHash === s.hash ? 'Run computed on current snapshot' : 'STALE — snapshot changed since this run' })
  checks.push({ name: 'selected interventions exist & eligible', ok: ivs.every((i) => i && i.eligibility === 'eligible'), detail: run.selectedCodes.join(', ') || 'none' })
  const groups = new Map<string, number>()
  ivs.forEach((i) => i?.group && groups.set(i.group, (groups.get(i.group) ?? 0) + 1))
  checks.push({ name: 'no conflicting / duplicate shifts', ok: [...groups.values()].every((n) => n <= 1), detail: `${groups.size} groups` })
  // recompute path independently
  const H = s.coverageDays
  const bal = new Array(H + 1).fill(0)
  for (const e of s.events) if (e.certainty !== 'conditional' && e.day <= H) bal[e.day] += e.amountMinor
  for (const i of ivs) if (i) for (const e of i.effects) if (e.day <= H) bal[e.day] += e.amountMinor
  let c = s.opening
  let min = Infinity
  for (let d = 1; d <= H; d++) {
    c += bal[d]
    if (d >= Math.max(1, s.asOfDay) && c < min) min = c
  }
  if (!isFinite(min)) min = c
  const cost = ivs.reduce((a, i) => a + (i?.costMinor ?? 0), 0)
  const mandatoryKept = s.events.filter((e) => e.mandatory).every((e) => !ivs.some((i) => i?.sourceIds.includes(e.economicId)))
  checks.push({ name: 'mandatory obligations fixed', ok: mandatoryKept, detail: mandatoryKept ? 'No mandatory event moved' : 'Mandatory event moved' })
  if (run.mode === 'strict' && run.status === 'OPTIMAL') checks.push({ name: 'reserve constraint holds', ok: min >= s.policy.reserveMinor, detail: `min ${min / 100}` })
  if (run.mode === 'diagnostic' && run.status === 'OPTIMAL') {
    const n = run.stages.find((x) => x.name === 'neg')?.objective
    const g = run.stages.find((x) => x.name === 'gap')?.objective
    if (n != null) checks.push({ name: 'negative shortfall matches', ok: Math.abs(n * 100 - Math.max(0, -min)) < 1, detail: `${n} EGP` })
    if (g != null) checks.push({ name: 'reserve gap matches', ok: Math.abs(g * 100 - Math.max(0, s.policy.reserveMinor - min)) < 1, detail: `${g} EGP` })
  }
  return { ok: checks.every((x) => x.ok), checks, minMinor: min, costMinor: cost }
}
