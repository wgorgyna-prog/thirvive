// N05 — Formal MILP solved with HiGHS (WebAssembly in browser, same package in Node tests).
// C(t) = B(t) + Σ_i E_i(t)·x_i, where E_i(t) is the cumulative dated net effect of intervention i
// (reversal of original event + reinsertion at new date + fees + repayments). x_i ∈ {0,1}.
// Strict:     C(t) ≥ R ∀t   then lexicographic objective stages.
// Diagnostic: n ≥ −C(t), g ≥ R − C(t), lex min (n, g, cost, count, tie) — mandatory obligations never relaxed.
import { dailyDeltas } from '../cashpath.ts'
import type { CashEvent, Intervention, Snapshot } from '../types.ts'
import type { ObjectiveStage, Problem, SolverRun, SolverStatus, StageResult } from './types.ts'

export interface HighsLike {
  solve(lp: string, opts?: Record<string, unknown>): { Status: string; ObjectiveValue: number; Columns: Record<string, { Primal: number }> }
}

export function mapStatus(raw: string): SolverStatus {
  switch (raw) {
    case 'Optimal':
      return 'OPTIMAL'
    case 'Infeasible':
      return 'INFEASIBLE'
    case 'Time limit reached':
      return 'TIME_LIMIT'
    case 'Iteration limit reached':
    case 'Unknown':
    case 'Primal infeasible or unbounded':
    case 'Bound on objective reached':
    case 'Target for objective reached':
    case 'Not Set':
    case 'Unbounded':
      return 'UNKNOWN'
    default:
      return 'ERROR'
  }
}

interface Model {
  ivs: Intervention[]
  days: number[]
  B: number[] // EGP baseline closing at each constrained day
  E: number[][] // EGP cumulative effect per iv per constrained day
  R: number
}

export function buildModel(s: Snapshot, ivs: Intervention[], fromDay: number, events?: CashEvent[]): Model {
  const H = s.coverageDays
  const base = dailyDeltas(s, events ?? s.events)
  const change = new Set<number>()
  base.forEach((v, d) => v !== 0 && change.add(d))
  ivs.forEach((i) => i.effects.forEach((e) => change.add(e.day)))
  change.add(Math.max(1, fromDay))
  const days = [...change].filter((d) => d >= Math.max(1, fromDay) && d <= H).sort((a, b) => a - b)
  const cumB: number[] = []
  let bal = s.opening
  for (let d = 1; d <= H; d++) cumB[d] = bal += base[d]
  const E = ivs.map((iv) => {
    const dd = new Array(H + 1).fill(0)
    for (const e of iv.effects) if (e.day >= 1 && e.day <= H) dd[e.day] += e.amountMinor
    const cum: number[] = []
    let c = 0
    for (let d = 1; d <= H; d++) cum[d] = c += dd[d]
    return days.map((d) => cum[d] / 100)
  })
  return { ivs, days, B: days.map((d) => cumB[d] / 100), E, R: s.policy.reserveMinor / 100 }
}

const v = (i: number) => `x${i}`
const term = (c: number, name: string) => (Math.abs(c) < 1e-9 ? '' : ` ${c >= 0 ? '+' : '-'} ${+Math.abs(c).toFixed(4)} ${name}`)

function stageExpr(m: Model, st: ObjectiveStage): { expr: string; sense: 1 | -1 } {
  const lin = (f: (iv: Intervention, k: number) => number) => m.ivs.map((iv, k) => term(f(iv, k), v(k))).join('') || ' 0 x_dummy'
  switch (st) {
    case 'neg':
      return { expr: ' n', sense: 1 }
    case 'gap':
      return { expr: ' g', sense: 1 }
    case 'cost':
      return { expr: lin((iv) => iv.costMinor / 100), sense: 1 }
    case 'count':
      return { expr: lin((iv) => (iv.requiredGroup ? 0 : 1)), sense: 1 }
    case 'disruption':
      return { expr: lin((iv) => iv.disruption), sense: 1 }
    case 'effort':
      return { expr: lin((iv) => iv.effortHours), sense: 1 }
    case 'preference':
      return { expr: lin((iv) => iv.preference), sense: 1 }
    case 'max_recovered':
      return { expr: lin((iv) => -iv.recoveredMinor / 100), sense: 1 }
    case 'max_savings':
      return { expr: lin((iv) => -iv.savingsMinor / 100), sense: 1 }
    case 'max_ending':
      return { expr: lin((_iv, k) => -(m.E[k][m.E[k].length - 1] ?? 0)), sense: 1 }
    case 'tie':
      // Stable-ID tie-break: prefer the set containing earlier-sorted codes.
      return { expr: lin((_iv, k) => -Math.pow(2, Math.max(0, Math.min(40, m.ivs.length - 1 - k)))), sense: 1 }
  }
}

function buildLP(m: Model, p: Problem, mode: 'strict' | 'diagnostic', obj: string, fixes: string[]): { lp: string; constraints: string[] } {
  const rows: string[] = []
  const human: string[] = []
  m.days.forEach((d, k) => {
    const lhs = m.ivs.map((_iv, i) => term(m.E[i][k], v(i))).join('')
    if (mode === 'strict' && p.reserve) rows.push(` r${d}:${lhs || ' 0 x_dummy'} >= ${+(m.R - m.B[k]).toFixed(4)}`)
    else if (mode === 'diagnostic') {
      rows.push(` n${d}: n${lhs} >= ${+(-m.B[k]).toFixed(4)}`)
      rows.push(` g${d}: g${lhs} >= ${+(m.R - m.B[k]).toFixed(4)}`)
    }
  })
  if (mode === 'strict' && p.reserve) human.push(`C(t) ≥ reserve ${m.R.toLocaleString('en-US')} EGP on ${m.days.length} event days (D${m.days[0] ?? '-'}–D${m.days.at(-1) ?? '-'})`)
  if (mode === 'diagnostic') human.push(`Slacks n ≥ −C(t), g ≥ R − C(t) on ${m.days.length} event days; obligations fixed`)
  const groups = new Map<string, number[]>()
  m.ivs.forEach((iv, i) => iv.group && groups.set(iv.group, [...(groups.get(iv.group) ?? []), i]))
  for (const [g, idx] of groups) {
    if (idx.length < 2) continue
    const req = m.ivs[idx[0]].requiredGroup && p.requiredGroups.includes(m.ivs[idx[0]].requiredGroup!)
    if (!req) {
      rows.push(` grp_${rows.length}: ${idx.map((i) => v(i)).join(' + ')} <= 1`)
      human.push(`At most one of ${idx.map((i) => m.ivs[i].code).join(', ')} (${g})`)
    }
  }
  for (const rg of p.requiredGroups) {
    const idx = m.ivs.map((iv, i) => (iv.requiredGroup === rg ? i : -1)).filter((i) => i >= 0)
    rows.push(` req_${rows.length}: ${idx.length ? idx.map((i) => v(i)).join(' + ') : '0 x_dummy'} = 1`)
    human.push(`Exactly one option of ${rg} (decision under test)`)
  }
  m.ivs.forEach((iv, i) =>
    (iv.dependsOn ?? []).forEach((dep) => {
      const j = m.ivs.findIndex((x) => x.id === dep)
      if (j >= 0) {
        rows.push(` dep_${i}_${j}: ${v(i)} - ${v(j)} <= 0`)
        human.push(`${iv.code} requires ${m.ivs[j].code}`)
      } else {
        rows.push(` depx_${i}: ${v(i)} <= 0`)
        human.push(`${iv.code} excluded: prerequisite unavailable`)
      }
    }),
  )
  if (p.maxDebtMinor !== undefined && m.ivs.some((iv) => iv.debtMinor > 0)) {
    rows.push(` debt: ${m.ivs.map((iv, i) => term(iv.debtMinor / 100, v(i))).join('') || ' 0 x_dummy'} <= ${p.maxDebtMinor / 100}`)
    human.push(`New debt ≤ policy limit ${(p.maxDebtMinor / 100).toLocaleString('en-US')} EGP`)
  }
  if (p.savingsTargetMinor !== undefined && mode === 'strict') {
    rows.push(` sav: ${m.ivs.map((iv, i) => term(iv.savingsMinor / 100, v(i))).join('') || ' 0 x_dummy'} >= ${p.savingsTargetMinor / 100}`)
    human.push(`Savings ≥ confirmed target ${(p.savingsTargetMinor / 100).toLocaleString('en-US')} EGP`)
  }
  if (p.effortCapacityHours !== undefined) {
    rows.push(` eff: ${m.ivs.map((iv, i) => term(iv.effortHours, v(i))).join('') || ' 0 x_dummy'} <= ${p.effortCapacityHours}`)
    human.push(`Team effort ≤ ${p.effortCapacityHours} hours`)
  }
  for (const cut of p.cuts ?? []) {
    const inS = m.ivs.map((iv, i) => (cut.includes(iv.id) ? i : -1)).filter((i) => i >= 0)
    const outS = m.ivs.map((iv, i) => (cut.includes(iv.id) ? -1 : i)).filter((i) => i >= 0)
    const expr = [...inS.map((i) => ` + ${v(i)}`), ...outS.map((i) => ` - ${v(i)}`)].join('') || ' 0 x_dummy'
    rows.push(` cut_${rows.length}:${expr} <= ${inS.length - 1}`)
    human.push(`Distinct from {${cut.map((id) => m.ivs.find((x) => x.id === id)?.code ?? id).join(', ') || '∅'}}`)
  }
  rows.push(...fixes)
  const bounds = ['Bounds', ' x_dummy = 0', ...(mode === 'diagnostic' ? [' n >= 0', ' g >= 0'] : [])]
  const bins = ['Binary', ' ' + (m.ivs.map((_iv, i) => v(i)).join(' ') || 'x_dummy')]
  return { lp: ['Minimize', ` obj:${obj}`, 'Subject To', ...(rows.length ? rows : [' c0: 0 x_dummy >= 0']), ...bounds, ...bins, 'End'].join('\n'), constraints: human }
}

function lex(highs: HighsLike, m: Model, p: Problem, mode: 'strict' | 'diagnostic') {
  const stages = mode === 'strict' ? p.objective : p.diagnostic
  const fixes: string[] = []
  const results: StageResult[] = []
  let last: ReturnType<HighsLike['solve']> | null = null
  let lp = ''
  let constraints: string[] = []
  for (const st of stages) {
    const { expr } = stageExpr(m, st)
    const built = buildLP(m, p, mode, expr, fixes)
    lp = built.lp
    constraints = built.constraints
    const res = p.injectStatus ? { Status: p.injectStatus, ObjectiveValue: NaN, Columns: {} } : highs.solve(lp, { output_flag: false, mip_rel_gap: 0, mip_abs_gap: 0, time_limit: p.timeLimitSec ?? 10 })
    const status = mapStatus(res.Status)
    results.push({ name: st, status, raw: res.Status, objective: status === 'OPTIMAL' ? res.ObjectiveValue : null })
    if (status !== 'OPTIMAL') return { results, last: null as typeof last, lp, status, constraints }
    last = res
    const tol = Math.max(1e-6, Math.abs(res.ObjectiveValue) * 1e-9)
    fixes.push(` fix${fixes.length}:${expr} <= ${+(res.ObjectiveValue + tol).toFixed(6)}`)
  }
  return { results, last, lp, status: 'OPTIMAL' as SolverStatus, constraints }
}

export function solveMilp(highs: HighsLike, s: Snapshot, p: Problem, mode: 'strict' | 'diagnostic', events?: CashEvent[]): SolverRun {
  const t0 = performance.now()
  const ivs = p.candidates.map((id) => s.interventions.find((i) => i.id === id)!).filter(Boolean)
  ivs.sort((a, b) => a.code.localeCompare(b.code))
  const m = buildModel(s, ivs, p.fromDay, events)
  let out: ReturnType<typeof lex>
  const runId = `HIGHS-${mode === 'strict' ? 'S' : 'D'}-${s.hash.slice(0, 8)}-${ivs.map((i) => i.code).join('') || '0'}`
  try {
    out = lex(highs, m, p, mode)
  } catch (e) {
    return { runId, engine: 'HiGHS MILP (WebAssembly)', snapshotHash: s.hash, mode, status: 'ERROR', targetMet: null, partial: false, selected: [], selectedCodes: [], stages: [{ name: 'solve', status: 'ERROR', raw: String(e), objective: null }], elapsedMs: performance.now() - t0, candidates: ivs.map((i) => i.id), excluded: p.excluded, constraints: [], proof: 'Solver error — no optimality or infeasibility claim.' }
  }
  const sel = out.last ? ivs.filter((_iv, i) => (out.last!.Columns[v(i)]?.Primal ?? 0) > 0.5) : []
  const status = out.status
  let targetMet: boolean | null = null
  if (mode === 'strict') targetMet = status === 'OPTIMAL' ? true : status === 'INFEASIBLE' ? false : null
  else if (status === 'OPTIMAL') targetMet = (out.results.find((r) => r.name === 'gap')?.objective ?? 0) <= 1e-6 && (out.results.find((r) => r.name === 'neg')?.objective ?? 0) <= 1e-6
  const proof =
    status === 'OPTIMAL'
      ? `HiGHS reported Optimal for each lexicographic stage (${out.results.map((r) => r.name).join(' → ')}) with mip_rel_gap = 0, within solver tolerances, for this modeled objective and constraint set only.`
      : status === 'INFEASIBLE'
        ? `HiGHS established that the strict constraints are infeasible over {${ivs.map((i) => i.code).join(', ') || '∅'}} on ${m.days.length} constrained days. Scope: modeled interventions and dates only.`
        : `Inconclusive solver status (${out.results.at(-1)?.raw}). No optimality or infeasibility claim is made.`
  return { runId, engine: 'HiGHS MILP (WebAssembly)', snapshotHash: s.hash, mode, status, targetMet, partial: mode === 'diagnostic' && status === 'OPTIMAL' && targetMet === false, selected: sel.map((i) => i.id), selectedCodes: sel.map((i) => i.code), stages: out.results, elapsedMs: performance.now() - t0, candidates: ivs.map((i) => i.id), excluded: p.excluded, constraints: out.constraints, proof, model: out.lp, injected: !!p.injectStatus, gap: status === 'OPTIMAL' ? 0 : null }
}
