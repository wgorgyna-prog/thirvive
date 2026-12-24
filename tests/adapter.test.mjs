import {test} from 'node:test'
import assert from 'node:assert/strict'
import highs from 'highs'
import {adapt,optimize} from '../src/optimizer.mjs'
import {createHighsSolver,injectedSolver} from '../professional/src/core/solver/milp.ts'
import {start,revise} from '../src/book.mjs'
import {buildSnapshot} from '../src/core/twin.ts'
import {readFileSync} from 'node:fs'
const fixture=JSON.parse(readFileSync('reference/Financial_Tests/protect_your_cash_fixture.json'))
const solver=createHighsSolver(await highs())
const normal={delay:0,funding:false},stress={delay:7,funding:false}
const run=(n,options=normal)=>optimize(n,options,solver)
const extra={id:'AR-CHANGE',kind:'invoice',day:40,label:'Delta',source:'DOC-40',amount:'10000.25'}
const add=()=>revise(start(0),'add',{rows:[extra]})
// Independent direct cash ledger in piastres for the frozen benchmark.
function cash(codes,day=0,amt=0){
 const events=[[7,-30000],[14,-40000],[21,-40000],[28,-40000],[35,-40000],[40,-35000],[40,-20000],[47,80000],
  [codes.includes('A')?40:49,25000],[codes.includes('B')?55:40,-18000],[codes.includes('C')?60:40,-12000]]
 if(codes.includes('A'))events.push([65,-500])
 if(codes.includes('B'))events.push([65,-600])
 if(codes.includes('F'))events.push([40,15000],[75,-16000])
 let balance=fixture.opening_cash_egp*100
 return Array.from({length:91},(_,i)=>{
  for(const [d,v] of events)if(d===i+1)balance+=v*100
  if(day===i+1)balance+=amt
  return balance
 })
}
test('all 91 dates, monetary units, stable IDs and strict infeasibility',()=>{
 const b=start(0),r=run(b)
 assert.equal(r.start,fixture.start_date)
 for(const [i,date] of r.dates.entries())assert.equal(Date.parse(date),Date.parse(fixture.start_date)+86400000*i)
 assert.deepEqual(r.ids.sort(),['ACC:AR-A-49','DEF:SUP-40','DSP:SPEND-40'])
 assert.deepEqual(r.baseline.path,cash(''))
 assert.deepEqual(r.plan.path,cash('ABC'))
 assert.equal(r.solver.strict,'INFEASIBLE')
 assert.equal(r.solver.mode,'diagnostic')
 assert.deepEqual([r.worst,r.gap,r.cost],[2000000,1000000,110000])
})
test('conditional funding includes D75 repayment and does not mutate the live snapshot',()=>{
 const n=start(0),before=structuredClone(n),r=run(n,{...normal,funding:true})
 assert.deepEqual(r.plan.path,cash('ABCF'))
 assert.equal(r.solver.strict,'OPTIMAL')
 assert.equal(r.cost,210000)
 assert.equal(r.gap,0)
 assert.equal(r.snapshotHash,buildSnapshot(n.b).hash)
 assert.deepEqual(n,before)
 n.b.policy.maxDebtMinor=0
 assert.throws(()=>run(n,{...normal,funding:true}),/facility/)
 n.b.policy.maxDebtMinor=1500000
 n.b.facilities[0].repayments[0].day=92
 assert.throws(()=>run(n,{...normal,funding:true}),/funding tail/)
})
test('changed invoice clears the strict gap but the delayed-receipt case still fails',()=>{
 const n=add(),a=run(n),r=run(n,stress)
 assert.equal(a.solver.strict,'OPTIMAL')
 assert.deepEqual(a.plan.path,cash('ABC',40,1000025))
 assert.equal(r.solver.strict,'INFEASIBLE')
 assert.deepEqual(r.stress.path,cash('ABC',47,1000025))
 assert.deepEqual(r.stressBase.path,cash('',47,1000025))
 assert.equal(r.gap,1000000)
 assert.equal(a.snapshotHash,r.snapshotHash)
 assert.notEqual(r.decisionId,a.decisionId)
 const funded=run(n,{...stress,funding:true})
 assert.deepEqual(funded.plan.path,cash('ABCF',40,1000025))
 assert.deepEqual(funded.stress.path,cash('ABCF',47,1000025))
 assert.equal(funded.worst,3500000)
})
test('verified evidence, mandatory obligations and effort limits govern eligibility',()=>{
 const n=start(0)
 n.b.invoices[0].accel.status='requested'
 const bc=run(n)
 assert.deepEqual(bc.codes,['B','C'])
 assert.deepEqual(bc.plan.path,cash('BC'))
 n.b.bills[0].mandatory=true
 assert.deepEqual(run(n).codes,['C'])
 const v=start(0)
 v.b.policy.effortCapacityHours=0.5
 assert.deepEqual(run(v).codes,['C'])
 v.b.policy.effortCapacityHours=0
 assert.deepEqual(run(v).codes,[])
})
test('reject unsupported dates, incomplete coverage, altered options and solver timeouts',()=>{
 const n=start(0)
 assert.throws(()=>adapt(n,{delay:7,funding:false,actor:'owner'}),/scenario/)
 assert.throws(()=>optimize(n,normal,injectedSolver('TIME_LIMIT','injected')),/inconclusive/)
 n.b.coverageDays=90
 assert.throws(()=>run(n),/coverage/)
 n.b.coverageDays=91
 n.b.invoices[0].accel.costDay=92
 assert.throws(()=>run(n),/missing fee/)
})
