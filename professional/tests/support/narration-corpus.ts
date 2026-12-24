// Collects every narration string the core emits for the fixture and the five synthetic workspaces.
// Used by the Arabic narration coverage test; data labels (event names, counterparties) are not narration.
import fs from 'node:fs'
import highsLoader from 'highs'
import { ask, boardSession } from '../../src/core/agents.ts'
import { DATASETS } from '../../src/core/datasets.ts'
import { fixtureToState } from '../../src/core/fixture.ts'
import { createWorkspace } from '../../src/core/governance.ts'
import { dataHealth, why } from '../../src/core/intel.ts'
import { evaluateMission, MISSIONS } from '../../src/core/missions.ts'
import { runCore } from '../../src/core/runner.ts'
import { createHighsSolver } from '../../src/core/solver/milp.ts'
import type { BusinessState } from '../../src/core/types.ts'

export const ASK_SAMPLES = ['Why is cash tight?', 'What is the best plan?', 'What money am I owed?', 'Can we afford to hire?', 'What if sales fall 30%?', 'Compare scenarios', 'How healthy is my data?', 'xyzzy']

export async function narrationCorpus(): Promise<Map<string, string>> {
  const solver = createHighsSolver(await highsLoader())
  const fixture = JSON.parse(fs.readFileSync('reference/Financial_Tests/protect_your_cash_fixture.json', 'utf8'))
  const states: [string, BusinessState][] = [['fixture', fixtureToState(fixture)], ...DATASETS.map((d) => [d.id, d.build()] as [string, BusinessState])]
  const out = new Map<string, string>()
  const add = (src: string, s: unknown) => {
    if (typeof s === 'string' && /[a-z]{3}/i.test(s) && !out.has(s)) out.set(s, src)
  }
  for (const m of MISSIONS) (add('mission.title', m.title), add('mission.question', m.question))
  for (const [id, state] of states) {
    const run = runCore(state, solver)
    const ws = createWorkspace(state)
    const ctx = { state, run, mode: 'safety' as const }
    add(`${id}.objective.title`, run.objective.title)
    run.objective.rationale.forEach((s) => add(`${id}.objective.rationale`, s))
    run.objective.questions.forEach((q) => (add(`${id}.objective.question`, q.question), add(`${id}.objective.question.why`, q.why)))
    run.explanation.forEach((s) => add(`${id}.explanation`, s))
    add(`${id}.primary.label`, run.primary.label)
    run.alternatives.forEach((a) => (add(`${id}.alt.label`, a.label), add(`${id}.alt.note`, a.note)))
    for (const m of MISSIONS) {
      const e = evaluateMission(m.id, ws, run)
      add(`${id}.mission.reason`, e.reason)
      add(`${id}.mission.success`, e.successCondition)
      e.progress.forEach((p) => add(`${id}.mission.progress`, p.label))
      e.milestones.forEach((p) => (add(`${id}.mission.milestone`, p.label), add(`${id}.mission.milestone.evidence`, p.evidence)))
    }
    for (const f of dataHealth(state).findings) (add(`${id}.health.title`, f.title), add(`${id}.health.detail`, f.detail), add(`${id}.health.fix`, f.fix))
    for (const day of [1, run.detection.safety.lowDay, 90]) why(state, 'safety', day).notCounted.forEach((n) => add(`${id}.why.notCounted`, n.reason))
    for (const s of boardSession(ctx)) add(`${id}.board`, s.narration)
    for (const q of ASK_SAMPLES) add(`${id}.ask`, ask(q, ctx).answer)
  }
  return out
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const c = await narrationCorpus()
  for (const [s, src] of c) console.log(`${src}\t${s}`)
}
