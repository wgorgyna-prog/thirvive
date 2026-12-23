// Benchmark only: Beam Search heuristic in the spirit of the Design 3 optimizer (beam 8, depth 4).
// Heuristic results are reported as FEASIBLE at best — never OPTIMAL or INFEASIBLE.
import { evaluate } from '../cashpath.ts'
import type { Snapshot } from '../types.ts'
import type { Problem, SolverRun } from './types.ts'

export function beamSearch(s: Snapshot, p: Problem, beam = 8, depth = 4): SolverRun {
  const t0 = performance.now()
  const score = (ids: string[]) => {
    const e = evaluate(s, ids, { fromDay: p.fromDay })
    return e.negShortfallMinor * 1e6 + e.reserveGapMinor * 1e3 + e.costMinor + ids.length
  }
  let frontier: string[][] = [[]]
  let best: string[] = []
  for (let k = 0; k < depth; k++) {
    const next: string[][] = []
    for (const f of frontier)
      for (const c of p.candidates) {
        if (f.includes(c)) continue
        const iv = s.interventions.find((i) => i.id === c)!
        if (iv.group && f.some((x) => s.interventions.find((i) => i.id === x)!.group === iv.group)) continue
        next.push([...f, c].sort())
      }
    const uniq = [...new Map(next.map((n) => [n.join('|'), n])).values()].sort((a, b) => score(a) - score(b))
    frontier = uniq.slice(0, beam)
    if (frontier[0] && score(frontier[0]) < score(best)) best = frontier[0]
    if (!frontier.length) break
  }
  const ev = evaluate(s, best, { fromDay: p.fromDay })
  return {
    runId: `BEAM-${s.hash.slice(0, 8)}`,
    engine: 'Beam Search (Design 3 benchmark heuristic)',
    snapshotHash: s.hash,
    mode: 'diagnostic',
    status: 'FEASIBLE',
    targetMet: ev.reserveMet,
    partial: !ev.reserveMet,
    selected: best,
    selectedCodes: ev.codes,
    stages: [],
    elapsedMs: performance.now() - t0,
    candidates: p.candidates,
    excluded: p.excluded,
    constraints: ['Heuristic penalty search — no proof of optimality or infeasibility'],
    proof: 'Heuristic benchmark. A FEASIBLE label means the plan was evaluated, not that it is proven best.',
  }
}
