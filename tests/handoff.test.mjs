import {test} from 'node:test'
import assert from 'node:assert/strict'
import {start,revise} from '../src/book.mjs'
import {buildSnapshot} from '../src/core/twin.ts'
import {evaluate} from '../src/core/cashpath.ts'
import {hashOf} from '../src/core/hash.ts'
import {facilityPolicy} from '../src/intelligence.mjs'
import {buildHandoff,approveHandoff,validateHandoff,invalidateHandoff,executeHandoffDemo} from '../src/handoff.mjs'

function mockVerifiedResult(book,options={funding:false,delay:0},codes=['A','B','C']){
 const live=buildSnapshot(book.b)
 const f=book.b.facilities.find(x=>x.alias==='F')
 const biz=options.funding?facilityPolicy(book.b,f.id,true):book.b
 const snap=buildSnapshot(biz)
 const chosen=codes.map(c=>snap.interventions.find(i=>i.code===c))
 assert.ok(chosen.every(x=>x&&x.eligibility==='eligible'),'expected eligible interventions')
 const ids=chosen.map(x=>x.id)
 const planEval=evaluate(snap,ids)
 const scenarioId=hashOf([live.hash,options,[snap.hash]])
 const decisionId=hashOf(['P2A',scenarioId,ids,[planEval.path]])
 return {
  decisionId,
  scenarioId,
  options,
  revision:live.revision,
  snapshotHash:live.hash,
  ids,
  codes,
  plan:planEval,
  gap:planEval.reserveGapMinor,
  cost:planEval.costMinor,
  outcome:planEval.reserveGapMinor?'PARTIAL':'TARGET_MET',
  actions:chosen.map(({id,code,sourceIds,costMinor,effects})=>({id,code,sourceIds,costMinor,effects})),
  solver:{status:'OPTIMAL',mode:'strict'},
  verified:true,
 }
}

test('decision-to-approval handoff binds exact payload and live snapshot',()=>{
 const book=start(0)
 const result=mockVerifiedResult(book,{funding:false,delay:0},['A','B','C'])
 const handoff=buildHandoff(book,result,1000)

 assert.equal(handoff.status,'ready')
 assert.equal(handoff.snapshotHash,buildSnapshot(book.b).hash)
 assert.equal(handoff.actions.length,3)
 assert.equal(handoff.demoOnly,true)
 assert.equal(validateHandoff(handoff,book).valid,false)

 // Permission enforcement: cannot approve without explicit 'approve' right
 assert.throws(()=>approveHandoff(handoff,book,'owner',[],1001),/permission/)

 // Valid approval binds actor, live snapshot hash, and exact bundle hash
 const approved=approveHandoff(handoff,book,'owner',['approve'],1002)
 assert.equal(approved.status,'approved')
 assert.equal(approved.approval.snapshotHash,handoff.snapshotHash)
 assert.equal(approved.approval.bundleHash,handoff.bundleHash)
 assert.ok(validateHandoff(approved,book).valid)

 // Simulated execution requires 'simulate' right and never mutates cash
 const openingBefore=book.b.openingCashMinor
 assert.throws(()=>executeHandoffDemo(approved,book,['approve'],1003),/permission/)
 const sim=executeHandoffDemo(approved,book,['simulate'],1004)
 assert.equal(sim.status,'simulated')
 assert.ok(sim.actions.every(a=>a.status==='executed'&&a.demoOnly===true))
 assert.equal(book.b.openingCashMinor,openingBefore)
})

test('material invoice change invalidates approved handoff and blocks execution',()=>{
 const book=start(0)
 const result=mockVerifiedResult(book,{funding:false,delay:0},['A','B','C'])
 const approved=approveHandoff(buildHandoff(book,result,1000),book,'owner',['approve'],1001)
 assert.ok(validateHandoff(approved,book).valid)

 // Add AR-NEW of EGP 10,000.25 due day 40 (exact Phase 2A scenario)
 const changed=revise(book,'add',{rows:[{kind:'invoice',id:'AR-NEW',label:'New Client',amount:'10000.25',day:40,source:'INV-NEW'}]})
 const check=validateHandoff(approved,changed)
 assert.equal(check.valid,false)
 assert.equal(check.status,'invalidated')

 const invalidated=invalidateHandoff(approved,changed,1002)
 assert.equal(invalidated.status,'invalidated')
 assert.equal(invalidated.plan.status,'needs_refresh')
 assert.equal(invalidated.approval,undefined)
 assert.ok(invalidated.actions.every(a=>a.status==='invalidated'&&a.approval===undefined))

 // Attempt to approve stale handoff or execute against changed snapshot is blocked
 const refused=approveHandoff(approved,changed,'owner',['approve'],1003)
 assert.equal(refused.status,'invalidated')
 const blocked=executeHandoffDemo(approved,changed,['simulate'],1004)
 assert.equal(blocked.status,'invalidated')
})

test('tampering with any selected action payload voids approval and blocks execution',()=>{
 const book=start(0)
 const result=mockVerifiedResult(book,{funding:false,delay:0},['A','B','C'])
 const approved=approveHandoff(buildHandoff(book,result,1000),book,'owner',['approve'],1001)
 assert.ok(validateHandoff(approved,book).valid)

 const tampered={
  ...approved,
  actions:approved.actions.map((a,i)=>i===0?{...a,amountMinor:a.amountMinor+100}:a),
 }
 const check=validateHandoff(tampered,book)
 assert.equal(check.valid,false)
 assert.equal(check.status,'invalidated')

 const blocked=executeHandoffDemo(tampered,book,['simulate'],1002)
 assert.equal(blocked.status,'invalidated')
})

test('funding facility F handoff works against live snapshot when verified result enables F',()=>{
 const book=start(0)
 const result=mockVerifiedResult(book,{funding:true,delay:7},['A','B','C','F'])
 const handoff=buildHandoff(book,result,1000)
 assert.deepEqual(handoff.plan.codes,['A','B','C','F'])
 const approved=approveHandoff(handoff,book,'cfo',['approve'],1001)
 assert.ok(validateHandoff(approved,book).valid)
 assert.equal(approved.actions.find(a=>a.code==='F').type,'facility_request')
})

test('buildHandoff rejects unverified, stale, empty, or mismatched payloads',()=>{
 const book=start(0)
 const result=mockVerifiedResult(book,{funding:false,delay:0},['A','B','C'])
 assert.throws(()=>buildHandoff(book,{...result,verified:false}),/unverified/)
 assert.throws(()=>buildHandoff(book,{...result,snapshotHash:'stale-hash'}),/stale/)
 assert.throws(()=>buildHandoff(book,{...result,ids:[],actions:[]}),/empty/)
 assert.throws(()=>buildHandoff(book,{...result,actions:result.actions.slice(0,1)}),/payload/)
})
