// G10 traceability: every original module (1–30, 36) and N01–N10 with status, source and test evidence.
export type TraceStatus = 'Implemented' | 'Implemented (prototype equivalent)' | 'Planned (production-only)'
export interface TraceRow {
  id: string
  name: string
  status: TraceStatus
  where: string
  source: string
  tests: string
}

export const TRACE: TraceRow[] = [
  { id: '1', name: 'Private Business Workspace', status: 'Implemented (prototype equivalent)', where: 'Workspace panel, business switcher', source: 'src/state/store.ts, src/ui/panels/Workspace.tsx', tests: 'browser: create/switch/delete business; isolation is browser-local only' },
  { id: '2', name: 'Financial Digital Twin / Cash World', status: 'Implemented', where: 'Default 3D Cash World', source: 'src/core/twin.ts, src/world/*', tests: 'core.check G04/G06/T07; runtime screenshots' },
  { id: '3', name: 'Cash Now — 13 weeks', status: 'Implemented', where: 'Cash Now panel, KPIs, Time Machine', source: 'src/core/cashpath.ts, src/core/forecast.ts', tests: 'core.check G04.fixture.*' },
  { id: '4', name: 'Cash Ahead — 12 months', status: 'Implemented', where: 'Cash Ahead panel', source: 'src/core/forecast.ts monthlyForecast', tests: 'core.check M04.monthly.integrates.daily, M04.unknown.not.zero' },
  { id: '5', name: 'Strategic Outlook — 24–36 months', status: 'Implemented', where: 'Outlook panel', source: 'src/core/forecast.ts, twin.ts growth assumptions', tests: 'core.check M05.36.months' },
  { id: '6', name: 'Why / Causal Intelligence', status: 'Implemented', where: 'Inspector Q2, Evidence panel', source: 'src/core/explain.ts explainDay', tests: 'tool explain_cash_period reconciles' },
  { id: '7', name: 'Evidence Layer', status: 'Implemented', where: 'Evidence panel, Inspector Q5', source: 'src/core/types.ts Evidence, panels/Evidence.tsx', tests: 'tool get_evidence' },
  { id: '8', name: 'Data Health', status: 'Implemented', where: 'Data Health panel', source: 'src/core/twin.ts dataIssues', tests: 'tool get_data_health' },
  { id: '9', name: 'Revenue Leakage Intelligence', status: 'Implemented', where: 'Recovery panel', source: 'twin.ts discoverInterventions (bill_work)', tests: 'verify_missions delta-build recover' },
  { id: '10', name: 'Recovery Intelligence', status: 'Implemented', where: 'Recovery panel, Recovery Hub', source: 'missions.ts recover (knapsack MILP)', tests: 'ORACLE.delta-build.recover, G13.recover.reacts.to.dispute' },
  { id: '11', name: 'Cash Protection', status: 'Implemented', where: 'Protection panel', source: 'missions.ts protect, verify.ts mandatory check', tests: 'T03, G06.mandatory.not.levers' },
  { id: '12', name: 'Recovery + Protection Plan', status: 'Implemented', where: 'Protection, Decisions', source: 'governance.ts planFromMission/invalidateStale', tests: 'S17.plan.needs.refresh' },
  { id: '13', name: 'Scenario Simulator', status: 'Implemented', where: 'Scenarios panel, Simulate mode', source: 'twin.ts applyAssumptions', tests: 'T10.actual.unchanged' },
  { id: '14', name: 'Scenario Comparison', status: 'Implemented', where: 'Scenarios, Decision Lab', source: 'panels/Scenarios.tsx, world/LabScene.tsx', tests: 'tool compare_scenarios' },
  { id: '15', name: 'Optimization Engine', status: 'Implemented', where: 'THIRVIVE CORE panel', source: 'src/core/solver/milp.ts (HiGHS)', tests: 'T03–T06, ORACLE.*, verify_missions.py 16/16' },
  { id: '16', name: 'Funding Intelligence', status: 'Implemented', where: 'Funding panel', source: 'types Facility ladder, twin.ts FAC eligibility', tests: 'T06.*, T06.debt.policy.blocks' },
  { id: '17', name: 'Decision Register', status: 'Implemented', where: 'Decisions, Audit', source: 'governance.ts DecisionRecord/appendAudit', tests: 'G07.audit.chain.valid' },
  { id: '18', name: 'Actions', status: 'Implemented', where: 'Actions panel', source: 'governance.ts draftAction', tests: 'T08.exact.payload' },
  { id: '19', name: 'Action Intelligence', status: 'Implemented', where: 'Actions (payload, disclosure, prerequisites)', source: 'governance.ts', tests: 'T08, T09' },
  { id: '20', name: 'Execution', status: 'Implemented (prototype equivalent)', where: 'Actions → Execute (demo)', source: 'governance.ts execute (revalidates; no external write)', tests: 'T09.no.execution.of.revised, S17.execute.blocked' },
  { id: '21', name: 'Outcomes', status: 'Implemented', where: 'Outcomes panel', source: 'governance.ts reconcile', tests: 'T08.receipt.20000.remaining.5000' },
  { id: '22', name: 'Learning Loop', status: 'Implemented (prototype equivalent)', where: 'Decisions → Learning', source: 'governance.ts learning', tests: 'reported only; no silent solver changes' },
  { id: '23', name: 'Ask THIRVIVE', status: 'Implemented', where: 'Analyst, HQ', source: 'agents.ts routeQuestion, state/toolctx.ts', tests: 'deterministic narration labeled; LLM adapter pluggable' },
  { id: '24', name: 'Specialized AI Agents', status: 'Implemented', where: 'AI Headquarters', source: 'agents.ts AGENTS, ui/hq/*', tests: 'G08.all.tools.run.on.same.snapshot' },
  { id: '25', name: 'Connections', status: 'Implemented (prototype equivalent)', where: 'Connections (CSV/Excel working; bank/accounting simulated)', source: 'core/importer.ts', tests: 'M25.import.*' },
  { id: '26', name: 'Privacy & Data Control', status: 'Implemented (prototype equivalent)', where: 'Privacy panel', source: 'panels/Privacy.tsx', tests: 'browser-local controls; production security planned' },
  { id: '27', name: 'Economic Event Intelligence', status: 'Implemented', where: 'Evidence → identity table', source: 'twin.ts resolveSources', tests: 'T07.*' },
  { id: '28', name: 'Canonical Financial Model', status: 'Implemented', where: 'All views', source: 'core/types.ts, twin.ts buildSnapshot', tests: 'G08, S17.snapshot.hash.changes' },
  { id: '29', name: 'Business World Time Machine', status: 'Implemented', where: 'Time dock: Live / Simulate / Replay', source: 'state/derived.ts useViewState, store history', tests: 'T10.frozen.replay.same.arithmetic' },
  { id: '30', name: 'Change Intelligence', status: 'Implemented', where: 'Decisions → Change Intelligence', source: 'core/changes.ts', tests: 'S17.change.intelligence' },
  { id: '36', name: 'MCP / External AI Access', status: 'Implemented (prototype equivalent)', where: 'AI / MCP panel', source: 'core/tools.ts TOOLS', tests: 'G08.unknown.tool.denied, G08.schema.validation' },
  { id: 'N01', name: 'Business State Intelligence', status: 'Implemented', where: 'CORE, Mission card', source: 'missions.ts assessState', tests: 'N02.auto.objective.*' },
  { id: 'N02', name: 'Adaptive Objective Intelligence', status: 'Implemented', where: 'Auto mission selection', source: 'missions.ts assessState/missionSpec', tests: 'N02.auto.objective.protect/recover/hire' },
  { id: 'N03', name: 'Financial Constraint Library', status: 'Implemented', where: 'CORE → Constraints', source: 'solver/milp.ts buildLP', tests: 'T06.debt.policy.blocks, ORACLE.*' },
  { id: 'N04', name: 'Automatic Intervention Discovery', status: 'Implemented', where: 'CORE → discovered/excluded', source: 'twin.ts discoverInterventions', tests: 'T04/T05, G13.*' },
  { id: 'N05', name: 'Formal Mathematical Solver', status: 'Implemented', where: 'CORE', source: 'solver/milp.ts (HiGHS WASM)', tests: 'verify_missions.py, ORACLE.*' },
  { id: 'N06', name: 'Business Decision Graph', status: 'Implemented', where: 'Inspector chain reaction, groups/dependencies', source: 'explain.ts chainReaction, Intervention.group/dependsOn', tests: 'tool chain_reaction' },
  { id: 'N07', name: 'Autonomous Counterfactual Worlds', status: 'Implemented', where: 'CORE alternatives, Decision Lab', source: 'missions.ts alternatives (no-good cuts)', tests: 'T03.alternatives.*' },
  { id: 'N08', name: 'Stress Testing and Robust Optimization', status: 'Implemented', where: 'CORE stress, Risk Detective', source: 'missions.ts stressTest (seeded MC)', tests: 'tool stress_test' },
  { id: 'N09', name: 'Continuous Re-optimization', status: 'Implemented', where: 'Store updateBusiness, reopt log', source: 'store.ts requestMission/acceptRun/invalidateStale', tests: 'S17.stale.run.rejected, S17.reoptimized.*' },
  { id: 'N10', name: 'Verified Decision Memory', status: 'Implemented', where: 'Decisions register', source: 'governance.ts DecisionRecord + audit chain', tests: 'G07.audit.*' },
]
