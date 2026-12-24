// Writes reproducible solver outputs to submission/solver_results.json
import highsLoader from 'highs'
import { writeFileSync, mkdirSync } from 'node:fs'
import { DATASETS, nileInk } from '../src/core/datasets.ts'
import { MISSION_TYPES, runMission } from '../src/core/missions.ts'
import { M } from '../src/core/money.ts'

const highs = await (highsLoader as unknown as () => Promise<never>)()
const summarize = (label: string, r: ReturnType<typeof runMission>) => ({
  label,
  business: r.snapshot.businessId,
  mission: r.type,
  snapshot: r.snapshot.hash,
  outcome: r.outcome,
  strict: { status: r.strict.status, stages: r.strict.stages, ms: +r.strict.elapsedMs.toFixed(2) },
  diagnostic: r.diagnostic ? { status: r.diagnostic.status, stages: r.diagnostic.stages, ms: +r.diagnostic.elapsedMs.toFixed(2) } : null,
  selected: r.chosen.selectedCodes,
  targetMet: r.chosen.targetMet,
  partial: r.chosen.partial,
  baseline: { minEGP: r.baseline.minMinor / 100, minDay: r.baseline.minDay, firstBreachDay: r.baseline.firstBreachDay },
  plan: { minEGP: r.plan.minMinor / 100, minDay: r.plan.minDay, reserveGapEGP: r.plan.reserveGapMinor / 100, costEGP: r.plan.costMinor / 100, endingEGP: r.plan.endingMinor / 100 },
  savingsEGP: r.savingsMinor / 100,
  recoveredEGP: r.recoveredMinor / 100,
  candidates: r.problem.candidates.map((id) => r.snapshot.interventions.find((i) => i.id === id)!.code),
  excluded: r.problem.excluded,
  constraints: r.chosen.constraints,
  verification: r.verification.checks,
  alternatives: r.alternatives.map((a) => ({ title: a.title, codes: a.codes, minEGP: a.eval.minMinor / 100, gapEGP: a.eval.reserveGapMinor / 100, costEGP: a.eval.costMinor / 100 })),
  stress: r.stress,
  proof: r.chosen.proof,
})
const out: unknown[] = []
out.push(summarize('TV-PYC-91-v1 default (A,B,C eligible; F disabled)', runMission(highs, nileInk(), 'protect')))
const a = nileInk(); a.invoices[0].accel!.status = 'none'
out.push(summarize('A unavailable', runMission(highs, a, 'protect')))
const bb = nileInk(); bb.bills[0].deferral!.status = 'none'
out.push(summarize('B unavailable', runMission(highs, bb, 'protect')))
const f = nileInk(); f.facilities[0].enabled = true
out.push(summarize('F explicitly enabled (conditional scenario)', runMission(highs, f, 'protect')))
const s17 = nileInk(); s17.revision = 2; s17.settlements = [{ id: 'SET-A-20K', target: { type: 'invoice', id: 'AR-A-49' }, day: 40, amountMinor: M(20000), evidenceIds: [], verified: true }]
out.push(summarize('Section 17: after verified EGP 20,000 receipt on day 40', runMission(highs, s17, 'protect')))
out.push(summarize('T11 injected time limit', runMission(highs, nileInk(), 'protect', { injectStatus: 'Time limit reached' })))
for (const ds of DATASETS) for (const t of MISSION_TYPES) {
  const r = runMission(highs, ds(), t)
  if (r.outcome !== 'NOT_APPLICABLE') out.push(summarize(`${ds().name} · ${t}`, r))
}
mkdirSync(new URL('../submission/', import.meta.url), { recursive: true })
writeFileSync(new URL('../submission/solver_results.json', import.meta.url), JSON.stringify(out, null, 1))
console.log(`wrote ${out.length} solver results`)
