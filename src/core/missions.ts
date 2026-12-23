// N01 Business State Intelligence, N02 Adaptive Objective Intelligence, N03 Constraint Library,
// N07 Autonomous Counterfactual Worlds, N08 Stress testing. Missions are DATA-DRIVEN problem builders:
// the same MILP engine is configured from detected state, confirmed policy and discovered interventions.
import { evaluate, type Evaluation } from './cashpath.ts'
import { prng } from './hash.ts'
import { solveMilp, type HighsLike } from './solver/milp.ts'
import type { ObjectiveStage, Problem, SolverRun } from './solver/types.ts'
import { verifyRun, type Verification } from './solver/verify.ts'
import { applyAssumptions, buildSnapshot, type ScenarioAssumption } from './twin.ts'
import type { Business, Intervention, Lever, Snapshot } from './types.ts'

export type MissionType = 'protect' | 'recover' | 'expenses' | 'hire' | 'expand' | 'decline'
export const MISSION_TYPES: MissionType[] = ['protect', 'recover', 'expenses', 'hire', 'expand', 'decline']

export type BusinessState = 'negative_projected' | 'below_buffer' | 'missing_evidence' | 'high_overdue_ar' | 'growth_intent' | 'excess_cash' | 'stable'

export interface StateAssessment {
  states: BusinessState[]
  primary: BusinessState
  objective: MissionType
  metrics: { minMinor: number; minDay: number; firstBreachDay: number | null; firstNegativeDay: number | null; overdueMinor: number; criticalIssues: number; reserveMinor: number }
  explanation: string
  explanationAr: string
  snapshotHash: string
  policyVersion: string
}

const LIQUIDITY: Lever[] = ['accelerate', 'defer_payable', 'defer_spend', 'cancel_spend', 'reduce_recurring', 'draw_facility', 'bill_work']

/** N01 — classify by measurable pressure (not an LLM guess). Priority hierarchy protects continuity first. */
export function assessState(b: Business, s: Snapshot): StateAssessment {
  const ev = evaluate(s, [], { fromDay: Math.max(1, s.asOfDay) })
  const overdue = b.invoices.filter((i) => i.dueDay <= b.asOfDay).reduce((a, i) => a + (s.outstanding[i.id] ?? 0), 0)
  const crit = s.issues.filter((i) => i.severity !== 'watch' && i.type !== 'ambiguous').length
  const states: BusinessState[] = []
  if (ev.minMinor < 0) states.push('negative_projected')
  else if (ev.minMinor < s.policy.reserveMinor) states.push('below_buffer')
  if (crit > 0) states.push('missing_evidence')
  if (overdue > 0 || b.work.length > 0) states.push('high_overdue_ar')
  if (b.policy.growthIntent || b.hires.length || b.investments.length) states.push('growth_intent')
  if (ev.minMinor > s.policy.reserveMinor * 3) states.push('excess_cash')
  if (!states.length) states.push('stable')
  const primary = states[0]
  let objective: MissionType = 'protect'
  if (primary === 'negative_projected' || primary === 'below_buffer') objective = b.policy.revenueShock ? 'decline' : 'protect'
  else if (b.policy.revenueShock) objective = 'decline'
  else if (b.policy.growthIntent === 'hire') objective = 'hire'
  else if (b.policy.growthIntent === 'expand') objective = 'expand'
  else if (states.includes('high_overdue_ar')) objective = 'recover'
  else if (b.policy.savingsTargetMinor) objective = 'expenses'
  const fmt = (m: number) => `EGP ${(m / 100).toLocaleString('en-US')}`
  const explanation =
    primary === 'negative_projected'
      ? `Projected cash falls to ${fmt(ev.minMinor)} on day ${ev.minDay}. Priority: protect mandatory obligations, restore non-negative cash, then the ${fmt(s.policy.reserveMinor)} reserve at minimum cost.`
      : primary === 'below_buffer'
        ? `Cash stays positive but drops below the ${fmt(s.policy.reserveMinor)} reserve (low ${fmt(ev.minMinor)}, day ${ev.minDay}). Priority: close the reserve gap with the least cost and disruption.`
        : objective === 'decline'
          ? `Confirmed revenue-decline scenario in policy (${b.policy.revenueShock!.pct}% from day ${b.policy.revenueShock!.fromDay}). Priority: keep the reserve under the stressed path.`
          : objective === 'hire'
            ? 'Liquidity is above reserve and the owner confirmed a hiring intention. Priority: test affordability against the 12-month path.'
            : objective === 'expand'
              ? 'Liquidity is healthy and expansion intent is confirmed. Priority: earliest expansion start that keeps the reserve across 36 months at minimum financing cost.'
              : objective === 'recover'
                ? `Cash is above reserve; ${fmt(overdue)} is overdue and documented revenue is unbilled. Priority: recover owed revenue within team capacity.`
                : 'Cash is stable. Priority: capital efficiency within approved policy.'
  const f2 = (m: number) => `${(m / 100).toLocaleString('en-US')} ج.م`
  const explanationAr =
    primary === 'negative_projected'
      ? `ينخفض النقد المتوقع إلى ${f2(ev.minMinor)} في اليوم ${ev.minDay}. الأولوية: حماية الالتزامات الإلزامية، ثم استعادة نقد غير سالب، ثم الاحتياطي ${f2(s.policy.reserveMinor)} بأقل تكلفة.`
      : primary === 'below_buffer'
        ? `يبقى النقد موجباً لكنه أقل من الاحتياطي ${f2(s.policy.reserveMinor)} (أدنى ${f2(ev.minMinor)}، يوم ${ev.minDay}). الأولوية: سد فجوة الاحتياطي بأقل تكلفة واضطراب.`
        : objective === 'decline'
          ? 'سيناريو تراجع إيرادات مؤكد في السياسة. الأولوية: الحفاظ على الاحتياطي في المسار المجهد.'
          : objective === 'hire'
            ? 'السيولة أعلى من الاحتياطي ونية التوظيف مؤكدة. الأولوية: اختبار القدرة على التوظيف مقابل مسار ١٢ شهراً.'
            : objective === 'expand'
              ? 'السيولة جيدة ونية التوسع مؤكدة. الأولوية: أبكر بدء للتوسع مع الحفاظ على الاحتياطي لمدة ٣٦ شهراً بأقل تكلفة تمويل.'
              : objective === 'recover'
                ? `النقد أعلى من الاحتياطي؛ ${f2(overdue)} متأخرة وإيرادات موثقة غير مفوترة. الأولوية: استرداد الإيرادات ضمن طاقة الفريق.`
                : 'النقد مستقر. الأولوية: كفاءة رأس المال ضمن السياسة المعتمدة.'
  return { explanationAr, states, primary, objective, metrics: { minMinor: ev.minMinor, minDay: ev.minDay, firstBreachDay: ev.firstBreachDay, firstNegativeDay: ev.firstNegativeDay, overdueMinor: overdue, criticalIssues: crit, reserveMinor: s.policy.reserveMinor }, explanation, snapshotHash: s.hash, policyVersion: s.policy.policyVersion }
}

export interface MissionSpec {
  type: MissionType
  horizon: number
  assumptions: ScenarioAssumption[]
  applicable: boolean
  reason: string
  successCondition: string
  levers: Lever[]
  objective: ObjectiveStage[]
  diagnostic: ObjectiveStage[]
  reserve: boolean
  requiredGroups: string[]
  savingsTargetMinor?: number
  effortCapacityHours?: number
}

export function missionSpec(b: Business, type: MissionType, opts: { shockPct?: number } = {}): MissionSpec {
  const fmt = (m: number) => `EGP ${(m / 100).toLocaleString('en-US')}`
  const R = fmt(b.policy.reserveMinor)
  switch (type) {
    case 'protect':
      return { type, horizon: 91, assumptions: [], applicable: true, reason: '', successCondition: `Cash ≥ ${R} reserve on every day of the 13-week horizon, mandatory obligations paid in full.`, levers: LIQUIDITY.filter((l) => l !== 'bill_work' || true), objective: ['cost', 'count', 'tie'], diagnostic: ['neg', 'gap', 'cost', 'count', 'tie'], reserve: true, requiredGroups: [] }
    case 'recover': {
      const cap = b.policy.effortCapacityHours
      const ok = b.work.length > 0
      return { type, horizon: 91, assumptions: [], applicable: ok, reason: ok ? (cap === undefined ? 'Team capacity unknown — solved without a capacity constraint (labeled)' : '') : 'No documented unbilled work, deposits or promises in data', successCondition: `Maximize documented owed revenue converted to cash within 13 weeks${cap !== undefined ? ` using ≤ ${cap} team hours` : ''}.`, levers: ['bill_work', 'accelerate'], objective: ['max_recovered', 'effort', 'count', 'tie'], diagnostic: ['max_recovered', 'effort', 'count', 'tie'], reserve: false, requiredGroups: [], effortCapacityHours: cap }
    }
    case 'expenses': {
      const t = b.policy.savingsTargetMinor
      const ok = b.recurring.some((r) => r.reducible) || b.events.some((e) => e.cancellable)
      return { type, horizon: Math.min(365, b.coverageDays), assumptions: [], applicable: ok && t !== undefined, reason: !ok ? 'No reducible or cancellable expenses in data' : t === undefined ? 'Savings target not confirmed — owner must set it' : '', successCondition: `Achieve ≥ ${t !== undefined ? fmt(t) : '—'} savings over 12 months with least operational disruption while keeping the ${R} reserve.`, levers: ['reduce_recurring', 'cancel_spend'], objective: ['disruption', 'count', 'tie'], diagnostic: ['neg', 'gap', 'max_savings', 'disruption', 'count', 'tie'], reserve: true, requiredGroups: [], savingsTargetMinor: t }
    }
    case 'hire': {
      const ok = b.hires.length > 0
      return { type, horizon: Math.min(365, b.coverageDays), assumptions: [], applicable: ok, reason: ok ? '' : 'No hiring plan in data', successCondition: `Earliest hire start for which cash stays ≥ ${R} on every day of the next 12 months (estimated uplift excluded).`, levers: ['hire_start', ...LIQUIDITY], objective: ['preference', 'cost', 'count', 'tie'], diagnostic: ['neg', 'gap', 'preference', 'cost', 'count', 'tie'], reserve: true, requiredGroups: b.hires.slice(0, 1).map((h) => `HIRE:${h.id}`) }
    }
    case 'expand': {
      const ok = b.investments.length > 0
      return { type, horizon: Math.min(1095, b.coverageDays), assumptions: [], applicable: ok, reason: ok ? '' : 'No expansion plan in data', successCondition: `Earliest expansion start keeping cash ≥ ${R} across the strategic horizon, within the debt limit, at minimum financing cost.`, levers: ['expansion_start', ...LIQUIDITY], objective: ['preference', 'cost', 'count', 'tie'], diagnostic: ['neg', 'gap', 'preference', 'cost', 'count', 'tie'], reserve: true, requiredGroups: b.investments.slice(0, 1).map((i) => `EXP:${i.id}`) }
    }
    case 'decline': {
      const shock = b.policy.revenueShock ?? { pct: opts.shockPct ?? 25, fromDay: Math.max(1, b.asOfDay) + 30 }
      const pct = opts.shockPct ?? shock.pct
      const ok = b.recurring.some((r) => r.amountMinor > 0) || b.invoices.length > 0
      return { type, horizon: Math.min(182, b.coverageDays), assumptions: [{ type: 'scale_kind', kind: 'revenue', pct: -pct, fromDay: shock.fromDay }], applicable: ok, reason: ok ? (b.policy.revenueShock ? '' : `No confirmed shock in policy — illustrative −${pct}% scenario (labeled)`) : 'No revenue modeled', successCondition: `Under a −${pct}% revenue decline from day ${shock.fromDay}, keep cash ≥ ${R} for 26 weeks at minimum cost.`, levers: LIQUIDITY, objective: ['cost', 'count', 'tie'], diagnostic: ['neg', 'gap', 'cost', 'count', 'tie'], reserve: true, requiredGroups: [] }
    }
  }
}

export interface Alternative {
  id: string
  title: string
  kind: 'baseline' | 'recommended' | 'distinct' | 'stress' | 'without_top' | 'financing' | 'lower_cost'
  ids: string[]
  codes: string[]
  eval: Evaluation
  note: string
  status?: string
  events?: Snapshot['events']
}

export interface MissionResult {
  type: MissionType
  spec: MissionSpec
  snapshot: Snapshot
  problem: Problem
  strict: SolverRun
  diagnostic: SolverRun | null
  chosen: SolverRun
  verification: Verification
  baseline: Evaluation
  plan: Evaluation
  outcome: 'TARGET_MET' | 'PARTIAL' | 'INFEASIBLE' | 'UNKNOWN' | 'ERROR' | 'NOT_APPLICABLE'
  alternatives: Alternative[]
  savingsMinor: number
  recoveredMinor: number
  stress?: StressReport
}

export function buildProblem(s: Snapshot, spec: MissionSpec, b: Business, extra: Partial<Problem> = {}): Problem {
  const pool = s.interventions.filter((i) => spec.levers.includes(i.lever))
  const candidates = pool.filter((i) => i.eligibility === 'eligible').map((i) => i.id)
  const excluded = pool.filter((i) => i.eligibility !== 'eligible').map((i) => ({ id: i.id, code: i.code, reason: i.reason }))
  return { fromDay: Math.max(1, s.asOfDay), candidates, excluded, reserve: spec.reserve, objective: spec.objective, diagnostic: spec.diagnostic, maxDebtMinor: b.policy.allowDebt ? b.policy.maxDebtMinor : 0, savingsTargetMinor: spec.savingsTargetMinor, effortCapacityHours: spec.effortCapacityHours, requiredGroups: spec.requiredGroups, ...extra }
}

const sum = (s: Snapshot, ids: string[], k: 'savingsMinor' | 'recoveredMinor') => ids.reduce((a, id) => a + (s.interventions.find((i) => i.id === id)?.[k] ?? 0), 0)

export function runMission(highs: HighsLike, b: Business, type: MissionType, opts: { shockPct?: number; injectStatus?: string; withStress?: boolean } = {}): MissionResult {
  const spec = missionSpec(b, type, opts)
  const s = buildSnapshot(b, spec.horizon, spec.assumptions)
  const problem = buildProblem(s, spec, b, { injectStatus: opts.injectStatus })
  const baseline = evaluate(s, [], { fromDay: problem.fromDay })
  if (!spec.applicable && !spec.reason.includes('labeled') && !spec.reason.includes('unknown')) {
    const na: SolverRun = { runId: 'NA', engine: 'none', snapshotHash: s.hash, mode: 'strict', status: 'UNKNOWN', targetMet: null, partial: false, selected: [], selectedCodes: [], stages: [], elapsedMs: 0, candidates: [], excluded: problem.excluded, constraints: [], proof: spec.reason }
    return { type, spec, snapshot: s, problem, strict: na, diagnostic: null, chosen: na, verification: verifyRun(s, na), baseline, plan: baseline, outcome: 'NOT_APPLICABLE', alternatives: [], savingsMinor: 0, recoveredMinor: 0 }
  }
  const strict = solveMilp(highs, s, problem, 'strict')
  let diagnostic: SolverRun | null = null
  if (strict.status === 'INFEASIBLE') diagnostic = solveMilp(highs, s, problem, 'diagnostic')
  const chosen = strict.status === 'OPTIMAL' ? strict : (diagnostic ?? strict)
  if (chosen.mode === 'diagnostic' && chosen.status === 'OPTIMAL') {
    const e = evaluate(s, chosen.selected, { fromDay: problem.fromDay })
    const savOk = problem.savingsTargetMinor === undefined || sum(s, chosen.selected, 'savingsMinor') >= problem.savingsTargetMinor
    chosen.targetMet = (!problem.reserve || e.reserveMet) && savOk
    chosen.partial = !chosen.targetMet
  }
  const plan = evaluate(s, chosen.selected, { fromDay: problem.fromDay })
  const verification = verifyRun(s, chosen)
  const outcome: MissionResult['outcome'] =
    strict.status === 'OPTIMAL' ? 'TARGET_MET' : strict.status === 'INFEASIBLE' ? (diagnostic?.status === 'OPTIMAL' ? (diagnostic.targetMet ? 'TARGET_MET' : 'PARTIAL') : 'INFEASIBLE') : strict.status === 'ERROR' ? 'ERROR' : 'UNKNOWN'
  const res: MissionResult = { type, spec, snapshot: s, problem, strict, diagnostic, chosen, verification, baseline, plan, outcome, alternatives: [], savingsMinor: sum(s, chosen.selected, 'savingsMinor'), recoveredMinor: sum(s, chosen.selected, 'recoveredMinor') }
  if (!opts.injectStatus) res.alternatives = alternatives(highs, b, res)
  if (opts.withStress !== false && !opts.injectStatus) res.stress = stressTest(s, chosen.selected, problem.fromDay)
  return res
}

/** N07 — autonomous counterfactual worlds. Each alternative is genuinely solved/evaluated, never fabricated. */
export function alternatives(highs: HighsLike, b: Business, r: MissionResult): Alternative[] {
  const s = r.snapshot
  const from = r.problem.fromDay
  const out: Alternative[] = [
    { id: 'baseline', title: 'If nothing changes', kind: 'baseline', ids: [], codes: [], eval: r.baseline, note: 'Current canonical path, no interventions.' },
    { id: 'recommended', title: r.outcome === 'TARGET_MET' ? 'Recommended plan' : 'Best diagnostic partial plan', kind: 'recommended', ids: r.chosen.selected, codes: r.chosen.selectedCodes, eval: r.plan, note: r.chosen.proof, status: r.chosen.status },
  ]
  if (r.chosen.status === 'OPTIMAL') {
    const mode = r.chosen.mode
    const d = solveMilp(highs, s, { ...r.problem, cuts: [r.chosen.selected] }, mode)
    if (d.status === 'OPTIMAL') out.push({ id: 'distinct', title: mode === 'strict' ? 'Next-best distinct feasible plan' : 'Next-best distinct diagnostic plan', kind: 'distinct', ids: d.selected, codes: d.selectedCodes, eval: evaluate(s, d.selected, { fromDay: from }), note: 'Solved with a no-good cut excluding the recommended selection.', status: d.status })
    else out.push({ id: 'distinct', title: 'No distinct alternative', kind: 'distinct', ids: [], codes: [], eval: r.baseline, note: `Solver status ${d.status}: no other selection satisfies the same constraints.`, status: d.status })
    // What happens if the largest contributor fails?
    const contrib = r.chosen.selected
      .map((id) => ({ id, delta: evaluate(s, r.chosen.selected, { fromDay: from }).minMinor - evaluate(s, r.chosen.selected.filter((x) => x !== id), { fromDay: from }).minMinor }))
      .sort((a, b2) => b2.delta - a.delta)[0]
    if (contrib && !s.interventions.find((i) => i.id === contrib.id)?.requiredGroup) {
      const ids = r.chosen.selected.filter((x) => x !== contrib.id)
      const iv = s.interventions.find((i) => i.id === contrib.id)!
      out.push({ id: 'without_top', title: `If ${iv.code} fails`, kind: 'without_top', ids, codes: ids.map((x) => s.interventions.find((i) => i.id === x)!.code), eval: evaluate(s, ids, { fromDay: from }), note: `Assumption failure: ${iv.label} does not happen. Remaining plan held fixed.` })
    }
  }
  const fac = s.interventions.filter((i) => i.lever === 'draw_facility' && i.eligibility === 'conditional' && i.reason.startsWith('Disabled'))
  if (fac.length && r.outcome !== 'TARGET_MET') {
    const ids = [...r.chosen.selected, ...fac.map((f) => f.id)]
    out.push({ id: 'financing', title: 'If optional financing were enabled', kind: 'financing', ids, codes: ids.map((x) => s.interventions.find((i) => i.id === x)!.code), eval: evaluate(s, ids, { fromDay: from }), note: 'Separately labeled conditional scenario — facility disabled by default; repayment and cost included. Not executed.' })
  }
  const stressEvents = applyAssumptions(s.events, [{ type: 'delay_receivables', days: 14 }], s.coverageDays)
  out.push({ id: 'stress', title: 'Stress: receivables 14 days late', kind: 'stress', ids: r.chosen.selected, codes: r.chosen.selectedCodes, eval: evaluate(s, r.chosen.selected, { events: stressEvents, fromDay: from }), note: 'Same plan, all expected customer inflows delayed 14 days.', events: stressEvents })
  return out
}

export interface StressReport {
  cases: { id: string; label: string; minMinor: number; reserveMet: boolean; firstBreachDay: number | null }[]
  monteCarlo: { samples: number; seed: number; p5: number; p50: number; p95: number; breachShare: number; note: string }
}

/** N08 — deterministic stresses + seeded Monte Carlo of a FIXED plan. Distribution is illustrative, not calibrated. */
export function stressTest(s: Snapshot, ids: string[], fromDay: number, seed = 91): StressReport {
  const cases: StressReport['cases'] = []
  const add = (id: string, label: string, as: ScenarioAssumption[]) => {
    const ev = evaluate(s, ids, { events: applyAssumptions(s.events, as, s.coverageDays), fromDay })
    cases.push({ id, label, minMinor: ev.minMinor, reserveMet: ev.reserveMet, firstBreachDay: ev.firstBreachDay })
  }
  add('base', 'Expected path', [])
  add('late7', 'Customer receipts 7 days late', [{ type: 'delay_receivables', days: 7 }])
  add('late14', 'Customer receipts 14 days late', [{ type: 'delay_receivables', days: 14 }])
  add('rev20', 'Inflows −20%', [{ type: 'scale_kind', kind: 'inflows', pct: -20, fromDay }])
  const safety = evaluate(s, ids, { mode: 'safety', fromDay })
  cases.push({ id: 'safety', label: 'Safety path (only confirmed inflows)', minMinor: safety.minMinor, reserveMet: safety.reserveMet, firstBreachDay: safety.firstBreachDay })
  const rnd = prng(seed)
  const N = 400
  const mins: number[] = []
  let breaches = 0
  for (let k = 0; k < N; k++) {
    const ev = s.events.map((e) => {
      if (e.amountMinor > 0 && e.certainty !== 'actual' && (e.kind === 'receivable' || e.kind === 'revenue' || e.kind === 'receipt')) {
        const u = rnd()
        const delay = u < 0.6 ? 0 : u < 0.85 ? 7 : u < 0.95 ? 14 : 30
        return { ...e, day: e.day + delay }
      }
      return e
    })
    const r = evaluate(s, ids, { events: ev.filter((e) => e.day <= s.coverageDays), fromDay })
    mins.push(r.minMinor)
    if (!r.reserveMet) breaches++
  }
  mins.sort((a, b) => a - b)
  const q = (p: number) => mins[Math.min(N - 1, Math.floor(p * N))]
  return { cases, monteCarlo: { samples: N, seed, p5: q(0.05), p50: q(0.5), p95: q(0.95), breachShare: breaches / N, note: 'Illustrative timing distribution (60% on time, 25% +7d, 10% +14d, 5% +30d). Not calibrated to this business — evidence grades are not probabilities.' } }
}

export function interventionByCode(s: Snapshot, code: string): Intervention | undefined {
  return s.interventions.find((i) => i.code === code)
}
