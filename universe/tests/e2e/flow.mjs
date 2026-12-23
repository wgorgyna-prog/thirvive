// End-to-end browser test of the governed decision lifecycle against a running server.
// Usage: node tests/e2e/flow.mjs [baseUrl]
import { launch, until, wait } from './cdp.mjs'

const base = process.argv[2] ?? 'http://localhost:3000'
const out = []
const ok = (id, cond, detail = '') => {
  out.push({ id, ok: !!cond, detail })
  console.log(`${cond ? 'PASS' : 'FAIL'} ${id} ${detail}`)
}
const S = 'window.__thirvive.getState()'
const findR = (rev) => `Object.values(${S}.results).find(x=>x.type==='protect'&&x.snapshot.businessId==='nile-ink'&&x.snapshot.revision===${rev})`
const b = await launch({ width: 1440, height: 900 })
setTimeout(() => { console.log('E2E: global timeout'); b.close(); process.exit(2) }, 240000).unref()
try {
  await b.goto(`${base}/?tour=0&quality=low`)
  await b.evaluate('localStorage.clear()')
  const t0 = Date.now()
  await b.goto(`${base}/?tour=0&quality=low`)
  const ready = await until(b.evaluate, `!!window.__thirvive && !!(${findR(1)})`, 60000)
  ok('E2E.solver.ready', ready, `${Date.now() - t0} ms to first solved mission (headless SwiftShader)`)
  const r0 = await b.evaluate(`(() => { const r=${findR(1)}; return r && {outcome:r.outcome, codes:r.chosen.selectedCodes.join('+'), min:r.plan.minMinor/100, gap:r.plan.reserveGapMinor/100, strict:r.strict.status} })()`)
  ok('E2E.fixture.partial', r0 && r0.outcome === 'PARTIAL' && r0.codes === 'A+B+C' && r0.min === 20000 && r0.gap === 10000 && r0.strict === 'INFEASIBLE', JSON.stringify(r0))
  await until(b.evaluate, `document.body.innerText.includes('Remaining reserve gap: EGP 10,000')`, 10000)
  ok('E2E.no.success.declared', await b.evaluate(`document.body.innerText.includes('Remaining reserve gap: EGP 10,000') && document.body.innerText.includes('no success is declared')`))
  ok('E2E.canvas.present', await b.evaluate(`!!document.querySelector('canvas')`))
  await b.evaluate(`${S}.choosePlan(${findR(1)})`)
  const id = (c) => b.evaluate(`${S}.actions.find(a=>a.code==='${c}')?.id`)
  const st = (c) => b.evaluate(`${S}.actions.find(a=>a.code==='${c}')?.status`)
  const A = await id('A')
  await b.evaluate(`${S}.approveAction(${JSON.stringify(A)})`)
  ok('E2E.approve.A', (await st('A')) === 'approved')
  await b.evaluate(`${S}.executeAction(${JSON.stringify(A)})`)
  ok('E2E.execute.A.demo', (await st('A')) === 'executed')
  ok('E2E.execution.no.cash.change', (await b.evaluate(`${S}.businesses.find(x=>x.id==='nile-ink').revision`)) === 1)
  const B = await id('B')
  await b.evaluate(`${S}.approveAction(${JSON.stringify(B)})`)
  await b.evaluate(`${S}.editAction(${JSON.stringify(B)}, { amountMinor: 1900000 })`)
  await b.evaluate(`${S}.executeAction(${JSON.stringify(B)})`)
  ok('E2E.T09.edit.voids.approval', (await st('B')) !== 'executed', await st('B'))
  const C = await id('C')
  await b.evaluate(`${S}.approveAction(${JSON.stringify(C)})`)
  await b.evaluate(`${S}.recordSettlement('nile-ink', { id:'SET-E2E-20K', target:{type:'invoice', id:'AR-A-49'}, day:40, amountMinor:2000000, evidenceIds:['EV-BANK-SYN'], verified:true })`)
  await wait(400)
  ok('E2E.plan.needs.refresh', (await b.evaluate(`${S}.plans[0].status`)) === 'needs_refresh')
  ok('E2E.stale.approval.invalidated', (await st('C')) === 'invalidated', await st('C'))
  const re = await until(b.evaluate, `!!(${findR(2)})`, 30000)
  const r1 = await b.evaluate(`(() => { const r=${findR(2)}; if(!r) return null; const s=r.snapshot; const d=new Array(s.coverageDays+2).fill(0); for(const e of s.events) if(e.certainty!=='conditional') d[e.day]+=e.amountMinor; for(const id of ['DEF:SUP-40','DSP:SPEND-40']) for(const e of s.interventions.find(i=>i.id===id).effects) d[e.day]+=e.amountMinor; let bal=s.opening, min=Infinity; for(let k=1;k<=s.coverageDays;k++){ bal+=d[k]; min=Math.min(min,bal) } return { reopt:r.chosen.selectedCodes.join('+'), min:r.plan.minMinor/100, bc:min/100, outstanding:s.outstanding['AR-A-49']/100 } })()`)
  ok('E2E.reoptimized.after.settlement', re && r1, JSON.stringify(r1))
  ok('E2E.S17.BC.min.15000', r1 && r1.bc === 15000)
  ok('E2E.S17.outstanding.5000', r1 && r1.outstanding === 5000)
  const log = await b.evaluate(`${S}.reoptLog.slice(-3).map(x=>x.msg)`)
  ok('E2E.N09.reopt.log', log && log.length > 0, log.join(' | ').slice(0, 300))
  for (const path of ['/hq', '/lab', '/optimize', '/actions', '/cash-now', '/traceability']) {
    await b.goto(`${base}${path}?tour=0&quality=low`)
    const want = path === '/hq' ? `${S}.scene==='hq'` : path === '/lab' ? `${S}.scene==='lab'` : `${S}.panel===${JSON.stringify(path.slice(1))}`
    const good = await until(b.evaluate, `!!window.__thirvive && ${want}`, 15000)
    const s2 = await b.evaluate(`window.__thirvive ? ({ scene: ${S}.scene, panel: ${S}.panel }) : null`).catch(() => null)
    ok(`E2E.route.refresh${path}`, good, JSON.stringify(s2))
  }
  await b.goto(`${base}/?tour=0&quality=low&webgl=0`)
  ok('E2E.T12.webgl.fallback', await until(b.evaluate, `!document.querySelector('canvas') && document.body.innerText.includes('accessible list view')`, 15000))
  await b.goto(`${base}/?tour=0&quality=low`)
  await wait(4000)
  const perf = await b.evaluate('window.__thirvivePerf')
  ok('E2E.perf.probe', !!perf, `loadMs ${perf?.loadMs} · fps ${perf?.fps} (SwiftShader software rendering in a cloud container — a lower bound, not a GPU measurement)`)
  const ex = b.logs.filter((l) => l.type === 'exception')
  ok('E2E.no.uncaught.exceptions', ex.length === 0, ex.slice(0, 3).map((e) => e.text.slice(0, 200)).join(' | '))
  const warn = [...new Set(b.logs.filter((l) => l.type === 'error').map((l) => l.text.slice(0, 120)))]
  console.log(`INFO console.error messages (non-blocking): ${warn.length ? warn.join(' | ') : 'none'}`)
} finally {
  b.close()
}
const fails = out.filter((o) => !o.ok).length
console.log(`\nE2E: ${out.length - fails}/${out.length} passed`)
process.exit(fails ? 1 : 0)
