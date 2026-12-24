// Export canonical models + application solver results for the independent Python verifier.
import highsLoader from 'highs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dailyDeltas } from '../src/core/cashpath.ts'
import { DATASETS } from '../src/core/datasets.ts'
import { MISSION_TYPES, runMission } from '../src/core/missions.ts'

const highs = await (highsLoader as unknown as () => Promise<never>)()
const out: unknown[] = []
for (const f of DATASETS)
  for (const t of MISSION_TYPES) {
    const b = f()
    const r = runMission(highs, b, t, { withStress: false })
    if (r.outcome === 'NOT_APPLICABLE') continue
    const s = r.snapshot
    out.push({
      business: b.id,
      mission: t,
      snapshot_hash: s.hash,
      opening_minor: s.opening,
      reserve_minor: s.policy.reserveMinor,
      days: s.coverageDays,
      from_day: r.problem.fromDay,
      base_deltas_minor: dailyDeltas(s, s.events),
      candidates: r.problem.candidates.map((id) => {
        const i = s.interventions.find((x) => x.id === id)!
        return { id, code: i.code, effects: i.effects, cost: i.costMinor, disruption: i.disruption, effort: i.effortHours, savings: i.savingsMinor, recovered: i.recoveredMinor, debt: i.debtMinor, group: i.group ?? null, required_group: i.requiredGroup ?? null, preference: i.preference }
      }),
      reserve: r.problem.reserve,
      required_groups: r.problem.requiredGroups,
      max_debt_minor: r.problem.maxDebtMinor ?? null,
      savings_target_minor: r.problem.savingsTargetMinor ?? null,
      effort_capacity: r.problem.effortCapacityHours ?? null,
      objective: r.problem.objective,
      diagnostic: r.problem.diagnostic,
      app: { strict_status: r.strict.status, mode: r.chosen.mode, selected: r.chosen.selectedCodes, min_minor: r.plan.minMinor, gap_minor: r.plan.reserveGapMinor, cost_minor: r.plan.costMinor, outcome: r.outcome },
    })
  }
mkdirSync(new URL('../reference/missions/', import.meta.url), { recursive: true })
writeFileSync(new URL('../reference/missions/canonical_models.json', import.meta.url), JSON.stringify(out, null, 1))
console.log(`exported ${out.length} mission models`)
