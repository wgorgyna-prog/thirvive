// THIRVIVE CORE regression suite. Run: pnpm test:core
import highsLoader from 'highs'
import { readFileSync } from 'node:fs'
import { evaluate } from '../src/core/cashpath.ts'
import { diffSnapshots } from '../src/core/changes.ts'
import { DATASETS, nileInk } from '../src/core/datasets.ts'
import { monthlyForecast } from '../src/core/forecast.ts'
import { acceptRun, appendAudit, approve, draftAction, editAction, execute, invalidateStale, planFromMission, reconcile, validateApproval, verifyAuditChain } from '../src/core/governance.ts'
import { applyImport, parseCSV, validateRows } from '../src/core/importer.ts'
import { MISSION_TYPES, assessState, buildProblem, missionSpec, runMission } from '../src/core/missions.ts'
import { M } from '../src/core/money.ts'
import { beamSearch } from '../src/core/solver/beam.ts'
import { solveMilp } from '../src/core/solver/milp.ts'
import { oracle, scoreKey } from '../src/core/solver/oracle.ts'
import { callTool, TOOLS } from '../src/core/tools.ts'
import { applyAssumptions, buildSnapshot, resolveSources } from '../src/core/twin.ts'
import type { Business } from '../src/core/types.ts'

const highs = await (highsLoader as unknown as () => Promise<Parameters<typeof solveMilp>[0]>)()
let pass = 0
let fail = 0
const results: { id: string; ok: boolean; detail: string }[] = []
function check(id: string, ok: boolean, detail = '') {
  results.push({ id, ok, detail })
  if (ok) pass++
  else {
    fail++
    console.log(`FAIL ${id} ${detail}`)
  }
}
const E = (m: number) => m / 100
const ids = (s: ReturnType<typeof buildSnapshot>, codes: string[]) => codes.map((c) => s.interventions.find((i) => i.code === c)!.id)

// ── G04 fixture: all eight original combinations + ABCF against expected_results.csv ──
{
  const b = nileInk()
  const s = buildSnapshot(b, 91)
  const csv = readFileSync(new URL('../reference/Financial_Tests/expected_results.csv', import.meta.url), 'utf8')
  const rows = parseCSV(csv)
  const h = rows[0]
  for (const r of rows.slice(1)) {
    const o = Object.fromEntries(h.map((k, i) => [k, r[i]]))
    const codes = o.selected === 'none' ? [] : o.selected.split('+')
    const bb = codes.includes('F') ? { ...b, facilities: b.facilities.map((f) => ({ ...f, enabled: true })) } : b
    const ss = buildSnapshot(bb, 91)
    const ev = evaluate(ss, ids(ss, codes))
    const ok = E(ev.minMinor) === Number(o.minimum_egp) && E(ev.endingMinor) === Number(o.ending_egp) && E(ev.reserveGapMinor) === Number(o.reserve_gap_egp) && E(ev.costMinor) === Number(o.economic_cost_egp) && E(ev.negShortfallMinor) === Number(o.negative_shortfall_egp) && String(ev.firstBreachDay ?? '') === o.first_breach_day && String(ev.minDay) === o.first_low_day && String(ev.reserveMet ? 'True' : 'False') === o.reserve_feasible
    check(`G04.fixture.${o.selected}`, ok, `min ${E(ev.minMinor)} end ${E(ev.endingMinor)} gap ${E(ev.reserveGapMinor)} cost ${E(ev.costMinor)} breach ${ev.firstBreachDay}`)
  }
  check('G04.opening', E(s.opening) === 240000)
  check('G04.day40.week6', evaluate(s, []).firstBreachDay === 40 && Math.ceil(40 / 7) === 6)
  check('G04.pre40.above.reserve', evaluate(s, []).path.slice(0, 39).every((v) => v >= M(30000)))
}

// ── T03/G05 solver honesty: strict INFEASIBLE, diagnostic ABC partial ──
{
  const r = runMission(highs, nileInk(), 'protect')
  check('T03.strict.infeasible', r.strict.status === 'INFEASIBLE' && r.strict.targetMet === false)
  check('T03.diag.ABC', r.diagnostic?.status === 'OPTIMAL' && r.chosen.selectedCodes.join('+') === 'A+B+C')
  check('T03.min20000.gap10000.cost1100', E(r.plan.minMinor) === 20000 && E(r.plan.reserveGapMinor) === 10000 && E(r.plan.costMinor) === 1100)
  check('T03.no.success', r.outcome === 'PARTIAL' && r.chosen.partial && r.chosen.targetMet === false)
  check('T03.F.excluded.by.default', r.problem.excluded.some((x) => x.code === 'F') && !r.problem.candidates.some((c) => c.includes('FAC:')))
  check('T03.verifier.pass', r.verification.ok, JSON.stringify(r.verification.checks.filter((c) => !c.ok)))
  const o = oracle(r.snapshot, r.problem)
  check('T03.oracle.matches.milp', o.bestStrict === null && o.bestDiagnostic.map((id) => r.snapshot.interventions.find((i) => i.id === id)!.code).join('+') === 'A+B+C')
  const beam = beamSearch(r.snapshot, r.problem)
  check('T03.beam.benchmark.never.optimal', beam.status === 'FEASIBLE' && beam.selectedCodes.sort().join('+') === 'A+B+C')
  check('T03.alternatives.financing.labeled', r.alternatives.some((a) => a.kind === 'financing' && E(a.eval.minMinor) === 35000))
  check('T03.alternatives.distinct', r.alternatives.some((a) => a.kind === 'distinct' && a.codes.join('+') === 'A+B'))
}

// ── T04 / T05 availability ──
{
  const b = nileInk()
  b.invoices[0].accel!.status = 'none'
  const r = runMission(highs, b, 'protect')
  check('T04.A.unavailable.BC', r.chosen.selectedCodes.join('+') === 'B+C' && E(r.plan.minMinor) === -5000 && E(r.plan.reserveGapMinor) === 35000)
  check('T04.no.invented.collection', r.problem.excluded.some((x) => x.code === 'A'))
  const b2 = nileInk()
  b2.bills[0].deferral!.status = 'none'
  const r2 = runMission(highs, b2, 'protect')
  check('T05.B.unavailable.AC', r2.chosen.selectedCodes.join('+') === 'A+C' && E(r2.plan.minMinor) === 2000 && E(r2.plan.reserveGapMinor) === 28000)
  const b3 = nileInk()
  b3.bills[0].deferral!.status = 'requested'
  const r3 = runMission(highs, b3, 'protect')
  check('T05b.B.requested.is.conditional', r3.problem.excluded.find((x) => x.code === 'B')?.reason.includes('requested') === true)
}

// ── T06 optional facility F ──
{
  const b = nileInk()
  b.facilities[0].enabled = true
  const r = runMission(highs, b, 'protect')
  check('T06.ABCF.strict.optimal', r.strict.status === 'OPTIMAL' && r.chosen.selectedCodes.join('+') === 'A+B+C+F')
  check('T06.min35000.gap0.cost2100', E(r.plan.minMinor) === 35000 && E(r.plan.reserveGapMinor) === 0 && E(r.plan.costMinor) === 2100)
  check('T06.repayment.D75', r.plan.path[74] === r.plan.path[73] - M(16000))
  check('T06.no.actual.mutation', buildSnapshot(nileInk(), 91).events.every((e) => e.kind !== 'financing_draw'))
  const f = r.snapshot.interventions.find((i) => i.code === 'F')!
  check('T06.fee.included', f.effects.reduce((a, e) => a + e.amountMinor, 0) === -M(1000))
  const nb = nileInk()
  nb.facilities[0].enabled = true
  nb.policy.allowDebt = false
  check('T06.debt.policy.blocks', buildSnapshot(nb, 91).interventions.find((i) => i.code === 'F')!.eligibility === 'unavailable')
}

// ── G06 date moves reverse original entry; fees remain ──
{
  const s = buildSnapshot(nileInk(), 91)
  const A = s.interventions.find((i) => i.code === 'A')!
  check('G06.A.reversal.reinsertion', A.effects.some((e) => e.day === 49 && e.amountMinor === -M(25000)) && A.effects.some((e) => e.day === 40 && e.amountMinor === M(25000)))
  check('G06.A.net.only.fee', A.effects.reduce((a, e) => a + e.amountMinor, 0) === -M(500))
  const B = s.interventions.find((i) => i.code === 'B')!
  check('G06.B.net.only.fee', B.effects.reduce((a, e) => a + e.amountMinor, 0) === -M(600))
  check('G06.mandatory.not.levers', !s.interventions.some((i) => ['PAYROLL-40', 'TAX-40', 'BASE-07'].some((m) => i.sourceIds.includes(m))))
}

// ── T07 economic event dedup ──
{
  const b = nileInk()
  const links = resolveSources(b)
  check('T07.matched.once', links.find((l) => l.sourceId === 'SRC-ACC-1')?.status === 'matched')
  check('T07.duplicate.ref', links.find((l) => l.sourceId === 'SRC-CRM-7')?.status === 'duplicate')
  check('T07.ambiguous.review', links.find((l) => l.sourceId === 'SRC-CSV-3')?.status === 'ambiguous')
  const s = buildSnapshot(b, 91)
  check('T07.one.economic.event', s.events.filter((e) => e.economicId === 'AR-A-49').length === 1)
  const noSrc = buildSnapshot({ ...b, sources: [] }, 91)
  check('T07.same.cash.path', evaluate(s, []).path.join() === evaluate(noSrc, []).path.join())
}

// ── Section 17: post-settlement consistency, stale solver guard, partial settlement, duplicates ──
{
  const b = nileInk()
  const s0 = buildSnapshot(b, 91)
  const r0 = runMission(highs, b, 'protect')
  const stale = solveMilp(highs, s0, { ...buildProblem(s0, missionSpec(b, 'protect'), b), candidates: ids(s0, ['B', 'C']) }, 'diagnostic')
  const b1: Business = { ...b, revision: b.revision + 1, settlements: [{ id: 'SET-A-20K', target: { type: 'invoice', id: 'AR-A-49' }, day: 40, amountMinor: M(20000), evidenceIds: ['EV-SYN'], verified: true }] }
  const s1 = buildSnapshot(b1, 91)
  check('S17.snapshot.hash.changes', s1.hash !== s0.hash)
  const bc = evaluate(s1, ids(s1, ['B', 'C']))
  check('S17.BC.min.15000.after.settlement', E(bc.minMinor) === 15000, `got ${E(bc.minMinor)}`)
  check('S17.stale.BC.was.-5000', E(evaluate(s0, ids(s0, ['B', 'C'])).minMinor) === -5000)
  check('S17.stale.run.rejected', !acceptRun(s1.hash, stale) && !acceptRun(s1.hash, r0.chosen))
  check('S17.outstanding.5000', s1.outstanding['AR-A-49'] === M(5000))
  check('S17.actual.receipt.event', s1.events.some((e) => e.certainty === 'actual' && e.day === 40 && e.amountMinor === M(20000)))
  check('S17.remaining.only.5000', s1.events.filter((e) => e.economicId === 'AR-A-49' && e.certainty !== 'actual').reduce((a, e) => a + e.amountMinor, 0) === M(5000))
  const A1 = s1.interventions.find((i) => i.code === 'A')!
  check('S17.A.moves.only.remaining', A1.effects.some((e) => e.day === 40 && e.amountMinor === M(5000)) && !A1.effects.some((e) => e.amountMinor === M(25000)))
  const r1 = runMission(highs, b1, 'protect')
  const vr = r1.verification
  check('S17.reoptimized.on.new.snapshot', r1.chosen.snapshotHash === s1.hash && vr.ok)
  check('S17.reoptimized.result', r1.chosen.selectedCodes.join('+') === 'A+B+C' && E(r1.plan.minMinor) === 20000, `${r1.chosen.selectedCodes} ${E(r1.plan.minMinor)}`)
  const bFull: Business = { ...b, revision: 3, settlements: [{ id: 'SET-A-FULL', target: { type: 'invoice', id: 'AR-A-49' }, day: 40, amountMinor: M(25000), evidenceIds: [], verified: true }] }
  const sF = buildSnapshot(bFull, 91)
  check('S17.no.duplicate.collection', !sF.interventions.some((i) => i.code === 'A') && sF.outstanding['AR-A-49'] === 0)
  check('S17.no.double.count', sF.events.filter((e) => e.economicId === 'AR-A-49').reduce((a, e) => a + e.amountMinor, 0) === M(25000))
  const unverified: Business = { ...b, revision: 4, settlements: [{ id: 'SET-U', target: { type: 'invoice', id: 'AR-A-49' }, day: 40, amountMinor: M(20000), evidenceIds: [], verified: false }] }
  check('S17.unverified.settlement.ignored', buildSnapshot(unverified, 91).outstanding['AR-A-49'] === M(25000))
  // stale plans/approvals invalidated
  const plan = planFromMission(r0, b)
  const act = approve(draftAction(plan, r0.snapshot.interventions.find((i) => i.code === 'A')!, b, r0.snapshot), 'owner', r0.snapshot.hash)
  const inv = invalidateStale([plan], [act], new Set([s1.hash, r1.snapshot.hash]))
  check('S17.plan.needs.refresh', inv.plans[0].status === 'needs_refresh')
  check('S17.approval.invalidated', inv.actions[0].status === 'invalidated')
  check('S17.execute.blocked.after.change', execute(act, r1.snapshot.hash).status !== 'executed')
  const ch = diffSnapshots(s0, s1)
  check('S17.change.intelligence', ch.material && ch.added.some((x) => x.amountMinor === M(20000)) && ch.minDelta === M(20000))
}

// ── T08 execution vs outcome ──
{
  const b = nileInk()
  const r = runMission(highs, b, 'protect')
  const plan = planFromMission(r, b)
  const ivA = r.snapshot.interventions.find((i) => i.code === 'A')!
  let a = draftAction(plan, ivA, b, r.snapshot)
  check('T08.exact.payload', a.recipient === 'Customer A' && a.body.includes('AR-A-49') && a.demoOnly)
  a = approve(a, 'owner', r.snapshot.hash)
  a = execute(a, r.snapshot.hash)
  check('T08.executed.demo', a.status === 'executed')
  check('T08.sent.does.not.change.cash', buildSnapshot(b, 91).hash === r.snapshot.hash)
  const o0 = reconcile(a, b, ivA)
  check('T08.pending.until.receipt', o0.status === 'pending' && o0.verifiedMinor === 0)
  const b2: Business = { ...b, revision: 2, settlements: [{ id: 'SET-A-20K', target: { type: 'invoice', id: 'AR-A-49' }, day: 40, amountMinor: M(20000), evidenceIds: ['EV-BANK'], verified: true }] }
  const o1 = reconcile(a, b2, ivA)
  check('T08.receipt.20000.remaining.5000', o1.status === 'partial' && o1.verifiedMinor === M(20000) && o1.remainingMinor === M(5000) && /qualified/.test(o1.attribution))
}

// ── T09 approval invalidation ──
{
  const b = nileInk()
  const r = runMission(highs, b, 'protect')
  const plan = planFromMission(r, b)
  let a = approve(draftAction(plan, r.snapshot.interventions.find((i) => i.code === 'B')!, b, r.snapshot), 'owner', r.snapshot.hash)
  check('T09.valid.before.edit', validateApproval(a, r.snapshot.hash).valid)
  const edited = editAction(a, { amountMinor: M(19000) })
  check('T09.amount.edit.voids', !validateApproval(edited, r.snapshot.hash).valid)
  check('T09.no.execution.of.revised', execute(edited, r.snapshot.hash).status !== 'executed')
  const recip = editAction(a, { recipient: 'Someone else' })
  check('T09.recipient.edit.voids', !validateApproval(recip, r.snapshot.hash).valid)
  // tamper: mutate field without editAction
  a = { ...a, body: a.body + ' extra' }
  check('T09.tamper.detected', !validateApproval(a, r.snapshot.hash).valid)
}

// ── T10 historical replay / scenario isolation ──
{
  const b = nileInk()
  const s = buildSnapshot(b, 91)
  const before = JSON.stringify(s.events)
  const scen = applyAssumptions(s.events, [{ type: 'shift_event', economicId: 'OTHER-IN-47', toDay: 60 }], 91)
  check('T10.scenario.differs', evaluate(s, [], { events: scen }).minMinor !== evaluate(s, []).minMinor || scen.some((e) => e.certainty === 'hypothetical'))
  check('T10.actual.unchanged', JSON.stringify(s.events) === before && buildSnapshot(b, 91).hash === s.hash)
  check('T10.scenario.hash.distinct', buildSnapshot(b, 91, [{ type: 'shift_event', economicId: 'OTHER-IN-47', toDay: 60 }]).hash !== s.hash)
  check('T10.frozen.replay.same.arithmetic', evaluate(buildSnapshot(nileInk(), 91), []).path.join() === evaluate(s, []).path.join())
}

// ── T11 timeout / unknown ──
{
  for (const raw of ['Time limit reached', 'Unknown', 'Primal infeasible or unbounded']) {
    const r = runMission(highs, nileInk(), 'protect', { injectStatus: raw })
    check(`T11.${raw}.no.claim`, r.strict.status !== 'OPTIMAL' && r.strict.status !== 'INFEASIBLE' && r.strict.targetMet === null && (r.outcome === 'UNKNOWN') && !/proved|Optimal for/.test(r.strict.proof))
  }
}

// ── Oracle cross-check across all datasets/missions (formal solver = exact enumeration on small problems) ──
for (const f of DATASETS) {
  for (const t of MISSION_TYPES) {
    const b = f()
    const r = runMission(highs, b, t, { withStress: false })
    if (r.outcome === 'NOT_APPLICABLE' || r.problem.candidates.length > 14) continue
    const o = oracle(r.snapshot, r.problem)
    const strictMatch = (o.bestStrict === null) === (r.strict.status === 'INFEASIBLE')
    const stages = r.chosen.mode === 'strict' ? r.problem.objective : r.problem.diagnostic
    const best = r.chosen.mode === 'strict' ? o.bestStrict : o.bestDiagnostic
    const same = best ? JSON.stringify(scoreKey(r.snapshot, r.problem, best, stages)) === JSON.stringify(scoreKey(r.snapshot, r.problem, r.chosen.selected, stages)) : r.chosen.selected.length === 0
    check(`ORACLE.${b.id}.${t}`, strictMatch && same && r.verification.ok, `milp=${r.chosen.selectedCodes} oracle=${best?.map((id) => r.snapshot.interventions.find((i) => i.id === id)!.code)}`)
  }
}

// ── G13 generalized: changed data changes recommendations ──
{
  const { deltaBuild, pyramidPixel } = await import('../src/core/datasets.ts')
  const d = deltaBuild()
  const r0 = runMission(highs, d, 'recover')
  d.work = d.work.map((w) => (w.id === 'W4' ? { ...w, status: 'disputed' as const } : w))
  const r1 = runMission(highs, d, 'recover')
  check('G13.recover.reacts.to.dispute', r0.chosen.selectedCodes.includes('REV-W4') && !r1.chosen.selectedCodes.includes('REV-W4') && r1.chosen.selectedCodes.includes('REV-W5'), `${r0.chosen.selectedCodes} → ${r1.chosen.selectedCodes}`)
  const p = pyramidPixel()
  const h0 = runMission(highs, p, 'hire')
  p.events = p.events.map((e) => ({ ...e, deferral: undefined }))
  const h1 = runMission(highs, p, 'hire')
  check('G13.hire.reacts.to.lever.removal', h0.chosen.selectedCodes.join() !== h1.chosen.selectedCodes.join(), `${h0.chosen.selectedCodes} → ${h1.chosen.selectedCodes}`)
  const n = nileInk()
  n.events.push({ id: 'NEW-IN-30', label: 'New contract receipt', day: 30, amountMinor: M(40000), kind: 'receipt', certainty: 'confirmed', mandatory: false, evidenceIds: [] })
  const rn = runMission(highs, n, 'protect')
  check('G13.protect.reacts.to.new.receipt', rn.outcome === 'TARGET_MET' && rn.strict.status === 'OPTIMAL', `${rn.outcome} ${rn.chosen.selectedCodes}`)
  const st = assessState(nileInk(), buildSnapshot(nileInk(), 91))
  check('N02.auto.objective.protect', st.objective === 'protect' && st.primary === 'negative_projected')
  check('N02.auto.objective.recover', assessState(deltaBuild(), buildSnapshot(deltaBuild(), 91)).objective === 'recover')
  check('N02.auto.objective.hire', assessState(pyramidPixel(), buildSnapshot(pyramidPixel(), 91)).objective === 'hire')
}

// ── Governance audit chain, tools, import, forecast integration ──
{
  let log = appendAudit([], 'owner', 'plan_selected', 'P1', 1)
  log = appendAudit(log, 'owner', 'approved', 'A1', 2)
  check('G07.audit.chain.valid', verifyAuditChain(log))
  check('G07.audit.tamper.detected', !verifyAuditChain([{ ...log[0], ref: 'X' }, log[1]]))
  const b = nileInk()
  const s = buildSnapshot(b, 91)
  const ctx = { b, s, mission: (t: (typeof MISSION_TYPES)[number]) => runMission(highs, b, t) }
  const allOk = TOOLS.every((t) => callTool(ctx, t.name, t.name === 'get_evidence' ? { ref: 'AR-A-49' } : {}).ok)
  check('G08.all.tools.run.on.same.snapshot', allOk)
  check('G08.unknown.tool.denied', !callTool(ctx, 'write_ledger', {}).ok)
  check('G08.schema.validation', !callTool(ctx, 'explain_cash_period', { day: 'forty' }).ok)
  const opt = callTool(ctx, 'optimize_plan', { mission: 'protect' })
  check('G08.tool.optimize.honest', /partial plan/.test(opt.summary) && /10,000/.test(opt.summary))
  const csv = 'type,id,counterparty,amount_egp,date,kind,certainty,mandatory,target\ninvoice,AR-A-49,Customer A,25000,2027-02-21,receivable,confirmed,false,\ninvoice,INV-9,Customer A,25000,2027-02-19,receivable,confirmed,false,\ninvoice,INV-10,New Co,9000,2027-03-01,receivable,confirmed,false,\nbill,X,Bad,abc,2027-03-01,payable,confirmed,false,\n'
  const vr = validateRows(b, parseCSV(csv))
  check('M25.import.duplicate', vr[0].status === 'duplicate')
  check('M25.import.review', vr[1].status === 'review')
  check('M25.import.valid', vr[2].status === 'valid')
  check('M25.import.error', vr[3].status === 'error')
  const nb = applyImport(b, vr)
  check('M25.import.applies.only.valid', nb.invoices.length === 2 && buildSnapshot(nb, 91).hash !== s.hash)
  const { pyramidPixel } = await import('../src/core/datasets.ts')
  const pp = pyramidPixel()
  const mf = monthlyForecast(pp, 12)
  const day31 = evaluate(buildSnapshot(pp, 365), []).path[30]
  check('M04.monthly.integrates.daily', mf.rows[0].closing === day31, `${mf.rows[0].closing} vs ${day31}`)
  const nf = monthlyForecast(nileInk(), 12)
  check('M04.unknown.not.zero', nf.rows[5].known === false && nf.rows[5].closing === null)
  const { alexFreight } = await import('../src/core/datasets.ts')
  const of = monthlyForecast(alexFreight(), 36)
  check('M05.36.months', of.rows.length === 36 && of.rows[35].known && of.rows[20].assumptionDriven)
}

console.log(`\nTHIRVIVE CORE: ${pass} passed, ${fail} failed (${pass + fail} checks)`)
if (process.argv.includes('--json')) console.log(JSON.stringify(results))
if (fail) process.exit(1)
