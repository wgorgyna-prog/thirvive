// Independent exact enumeration oracle for small problems (≤ 16 candidates). Not a substitute for the MILP.
import { evaluate } from '../cashpath.ts'
import type { CashEvent, Snapshot } from '../types.ts'
import type { Problem } from './types.ts'

export function subsets<T>(xs: T[]): T[][] {
  const out: T[][] = []
  const n = xs.length
  for (let mask = 0; mask < 1 << n; mask++) out.push(xs.filter((_x, i) => mask & (1 << i)))
  return out
}

export interface OracleResult {
  feasible: string[][]
  bestStrict: string[] | null
  bestDiagnostic: string[]
  evaluated: number
}

function validSet(s: Snapshot, p: Problem, ids: string[]): boolean {
  const ivs = ids.map((id) => s.interventions.find((i) => i.id === id)!)
  const groups = new Map<string, number>()
  for (const iv of ivs) if (iv.group) groups.set(iv.group, (groups.get(iv.group) ?? 0) + 1)
  for (const [g, n] of groups) {
    const isReq = p.requiredGroups.some((rg) => ivs.find((iv) => iv.group === g)?.requiredGroup === rg)
    if (n > 1 && !isReq) return false
    if (n > 1 && isReq) return false
  }
  for (const rg of p.requiredGroups) if (ivs.filter((iv) => iv.requiredGroup === rg).length !== 1) return false
  for (const iv of ivs) for (const dep of iv.dependsOn ?? []) if (!ids.includes(dep)) return false
  for (const cut of p.cuts ?? []) if (cut.length === ids.length && cut.every((c) => ids.includes(c))) return false
  if (p.maxDebtMinor !== undefined && ivs.reduce((a, i) => a + i.debtMinor, 0) > p.maxDebtMinor) return false
  if (p.effortCapacityHours !== undefined && ivs.reduce((a, i) => a + i.effortHours, 0) > p.effortCapacityHours + 1e-9) return false
  return true
}

export function scoreKey(s: Snapshot, p: Problem, ids: string[], stages: Problem['objective'], events?: CashEvent[]): number[] {
  const ev = evaluate(s, ids, { events, fromDay: p.fromDay })
  const ivs = ids.map((id) => s.interventions.find((i) => i.id === id)!)
  const codes = ivs.map((i) => i.code).sort()
  return stages.map((st) => {
    switch (st) {
      case 'neg':
        return ev.negShortfallMinor
      case 'gap':
        return ev.reserveGapMinor
      case 'cost':
        return ev.costMinor
      case 'count':
        return ivs.filter((i) => !i.requiredGroup).length
      case 'disruption':
        return ivs.reduce((a, i) => a + i.disruption, 0)
      case 'effort':
        return ivs.reduce((a, i) => a + i.effortHours, 0)
      case 'preference':
        return ivs.reduce((a, i) => a + i.preference, 0)
      case 'max_recovered':
        return -ivs.reduce((a, i) => a + i.recoveredMinor, 0)
      case 'max_savings':
        return -ivs.reduce((a, i) => a + i.savingsMinor, 0)
      case 'max_ending':
        return -(ev.endingMinor - evaluate(s, [], { events, fromDay: p.fromDay }).endingMinor)
      case 'tie': {
        // lexicographically smallest sorted code list wins: encode as string rank later
        return 0 * codes.length
      }
    }
  })
}

const cmp = (a: number[], b: number[]) => {
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-6) return a[i] - b[i]
  return 0
}

export function oracle(s: Snapshot, p: Problem, events?: CashEvent[]): OracleResult {
  const cands = [...p.candidates].sort((a, b) => s.interventions.find((i) => i.id === a)!.code.localeCompare(s.interventions.find((i) => i.id === b)!.code))
  if (cands.length > 16) throw new Error('Oracle limited to 16 candidates')
  const all = subsets(cands).filter((ids) => validSet(s, p, ids))
  const strictOk = (ids: string[]) => {
    const ev = evaluate(s, ids, { events, fromDay: p.fromDay })
    if (p.reserve && !ev.reserveMet) return false
    if (p.savingsTargetMinor !== undefined && ids.reduce((a, id) => a + s.interventions.find((i) => i.id === id)!.savingsMinor, 0) < p.savingsTargetMinor) return false
    return true
  }
  const feasible = all.filter(strictOk)
  const tieKey = (ids: string[]) => ids.map((id) => s.interventions.find((i) => i.id === id)!.code).sort().join('+')
  const best = (sets: string[][], stages: Problem['objective']) =>
    sets.length === 0
      ? null
      : [...sets].sort((a, b) => cmp(scoreKey(s, p, a, stages, events), scoreKey(s, p, b, stages, events)) || tieKey(a).localeCompare(tieKey(b)))[0]
  return { feasible, bestStrict: best(feasible, p.objective), bestDiagnostic: best(all, p.diagnostic) ?? [], evaluated: all.length }
}
