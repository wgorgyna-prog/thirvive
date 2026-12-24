import {buildSnapshot} from './core/twin.ts'
import {hashOf} from './core/hash.ts'
import {draftAction,approve,validateApproval,execute,invalidateStale,payloadOf} from './core/governance.ts'
import {facilityPolicy} from './intelligence.mjs'

const check=(ok,reason)=>{if(!ok)throw Error(reason)}

function scenarioSnapshotFor(book,options){
 const b=book.b
 if(!options?.funding)return {business:b,snapshot:buildSnapshot(b)}
 const f=b.facilities.find(x=>x.alias==='F')
 check(f,'unexpected funding state')
 const business=f.enabled?b:facilityPolicy(b,f.id,true)
 return {business,snapshot:buildSnapshot(business)}
}

export function bundleHashOf(snapshotHash,decisionId,scenarioId,options,actions){
 return hashOf({
  snapshotHash,
  decisionId,
  scenarioId,
  options:{funding:!!options?.funding,delay:options?.delay??0},
  actionHashes:actions.map(a=>payloadOf(a)),
 })
}

/**
 * Build a governed, exact-payload handoff from a verified optimizer result
 * bound to the live canonical snapshot. Never trusts browser-supplied snapshots.
 */
export function buildHandoff(book,result,at=Date.now()){
 const live=buildSnapshot(book.b)
 check(result&&result.verified===true,'unverified')
 check(result.snapshotHash===live.hash,'stale')
 check(result.revision===live.revision,'stale')
 check(Array.isArray(result.ids)&&result.ids.length>0,'empty')
 check(Array.isArray(result.actions)&&result.actions.length===result.ids.length,'payload')
 const {business,snapshot}=scenarioSnapshotFor(book,result.options)
 const selectedIds=new Set(result.ids)
 const matched=result.ids.map(id=>{
  const iv=snapshot.interventions.find(x=>x.id===id)
  check(iv&&iv.eligibility==='eligible','ineligible')
  const ra=result.actions.find(x=>x.id===id)
  check(ra&&ra.code===iv.code,'payload')
  return iv
 })
 check(new Set(matched.map(x=>x.id)).size===selectedIds.size,'duplicate')

 const plan={
  id:`PLAN-${live.hash.slice(0,6)}-${matched.map(x=>x.code).join('')}`,
  businessId:book.b.id,
  mission:'protect',
  snapshotHash:live.hash,
  revision:live.revision,
  runId:result.decisionId,
  solverStatus:result.solver?.status??'OPTIMAL',
  mode:result.solver?.mode??'strict',
  interventionIds:[...result.ids],
  codes:[...(result.codes??matched.map(x=>x.code))],
  expectedMinMinor:result.plan.minMinor,
  reserveGapMinor:result.gap,
  costMinor:result.cost,
  targetMet:result.outcome==='TARGET_MET',
  partial:result.outcome==='PARTIAL',
  status:'selected',
  createdAt:at,
  rationale:`Verified ${result.solver?.mode??'strict'} solution for ${result.decisionId}`,
 }

 const actions=matched.map(iv=>draftAction(plan,iv,business,snapshot,at))
 const bundleHash=bundleHashOf(live.hash,result.decisionId,result.scenarioId,result.options,actions)
 return {
  plan,
  actions,
  decisionId:result.decisionId,
  scenarioId:result.scenarioId,
  snapshotHash:live.hash,
  revision:live.revision,
  options:{funding:!!result.options?.funding,delay:result.options?.delay??0},
  bundleHash,
  status:'ready',
  demoOnly:true,
 }
}

/**
 * Validate a handoff and every action's approval against the live snapshot
 * and exact payload hashes.
 */
export function validateHandoff(handoff,book){
 const live=buildSnapshot(book.b)
 if(!handoff||!handoff.plan||!Array.isArray(handoff.actions)||handoff.actions.length===0){
  return {valid:false,status:'invalid',reason:'Missing handoff payload',checks:[]}
 }
 if(handoff.snapshotHash!==live.hash||handoff.plan.snapshotHash!==live.hash){
  return {
   valid:false,
   status:'invalidated',
   reason:'Financial snapshot changed since approval — Needs Refresh',
   checks:[],
  }
 }
 const expectedBundle=bundleHashOf(handoff.snapshotHash,handoff.decisionId,handoff.scenarioId,handoff.options,handoff.actions)
 if(expectedBundle!==handoff.bundleHash){
  return {
   valid:false,
   status:'invalidated',
   reason:'Selected payload bundle changed — approval void',
   checks:[],
  }
 }
 const checks=handoff.actions.map(a=>({id:a.id,code:a.code,...validateApproval(a,live.hash)}))
 const failed=checks.find(c=>!c.valid)
 if(failed){
  const hasApproval=handoff.actions.some(a=>!!a.approval)
  return {valid:false,status:hasApproval?'invalidated':'ready',reason:failed.reason,checks}
 }
 if(!handoff.approval||handoff.approval.snapshotHash!==live.hash||handoff.approval.bundleHash!==handoff.bundleHash){
  return {valid:false,status:'invalidated',reason:'Handoff approval binding mismatch',checks}
 }
 return {valid:true,status:'approved',reason:'Approval matches exact payload and current snapshot',checks}
}

/**
 * Approve a handoff only if actor holds 'approve' permission, live snapshot matches,
 * and every drafted action payload is untampered.
 */
export function approveHandoff(handoff,book,actor,rights=[],at=Date.now()){
 check(Array.isArray(rights)&&rights.includes('approve'),'permission')
 check(typeof actor==='string'&&actor.trim().length>0,'actor')
 const live=buildSnapshot(book.b)
 const expectedBundle=bundleHashOf(handoff.snapshotHash,handoff.decisionId,handoff.scenarioId,handoff.options,handoff.actions)
 if(handoff.snapshotHash!==live.hash||expectedBundle!==handoff.bundleHash){
  return invalidateHandoff(handoff,book,at)
 }
 const actions=handoff.actions.map(a=>approve(a,actor.trim(),live.hash,at))
 const allApproved=actions.every(a=>a.status==='approved'&&validateApproval(a,live.hash).valid)
 if(!allApproved){
  return {
   ...handoff,
   plan:{...handoff.plan,status:'needs_refresh'},
   actions:actions.map(a=>({...a,status:'invalidated',approval:undefined})),
   approval:undefined,
   status:'invalidated',
  }
 }
 return {
  ...handoff,
  actions,
  status:'approved',
  approval:{by:actor.trim(),at,snapshotHash:live.hash,bundleHash:handoff.bundleHash},
 }
}

/**
 * Invalidate stale plans and approvals whenever the live financial snapshot changes.
 */
export function invalidateHandoff(handoff,book,at=Date.now()){
 const live=buildSnapshot(book.b)
 const {plans,actions}=invalidateStale([handoff.plan],handoff.actions,new Set([live.hash]),at)
 const stale=plans[0].status==='needs_refresh'||actions.some(a=>a.status==='invalidated')
 return {
  ...handoff,
  plan:plans[0],
  actions:actions.map(a=>a.status==='invalidated'?{...a,approval:undefined}:a),
  approval:stale?undefined:handoff.approval,
  status:stale?'invalidated':handoff.status,
 }
}

/**
 * Simulated execution (demo-only). Revalidates approval, exact payload, and live snapshot.
 * Never sends external messages or mutates cash.
 */
export function executeHandoffDemo(handoff,book,rights=[],at=Date.now()){
 check(Array.isArray(rights)&&rights.includes('simulate'),'permission')
 const chk=validateHandoff(handoff,book)
 if(!chk.valid)return invalidateHandoff(handoff,book,at)
 const live=buildSnapshot(book.b)
 const actions=handoff.actions.map(a=>execute(a,live.hash,at))
 const allExecuted=actions.every(a=>a.status==='executed')
 return {
  ...handoff,
  actions,
  status:allExecuted?'simulated':'invalidated',
  approval:allExecuted?handoff.approval:undefined,
  demoOnly:true,
 }
}
