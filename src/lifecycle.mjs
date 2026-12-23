import {isDeepStrictEqual as same} from 'node:util'
import {buildSnapshot} from './core/twin.ts'
import {hashOf} from './core/hash.ts'
import {draftAction,validateApproval,reconcile} from './core/governance.ts'
import {advance} from './intelligence.mjs'
import {minor,revise,record} from './book.mjs'
import {adapt,scenario} from './optimizer.mjs'

function check(ok,why){if(!ok)throw Error(why)}
export function initialize(book){
 book.settings={funding:false,delay:0}
 book.ctx.entity=book.ctx.entity||'AR-A-49'
 book.ctx.issue='cash-pressure'
 return book
}
export function active(book){
 return book.d&&book.d.hash===buildSnapshot(book.b).hash&&book.d.state!=='invalidated'&&same(book.settings,book.d.options)?book.d:null
}
function setCurrent(book,d){
 const i=book.decisions.findIndex(v=>v.uid===d.uid)
 if(i<0)book.decisions.push(d)
 else book.decisions[i]=d
 book.d=d
}
function invalidate(book){
 const d=book.d
 if(!d||!['review','approved'].includes(d.state))return
 setCurrent(book,{...d,state:'invalidated',actions:d.actions.map(a=>({...a,status:'invalidated',approval:undefined}))})
 record(book,'invalidated',d.uid)
}
function draft(book,result){
 const {live,cases,choices,problem}=adapt(book,book.settings)
 check(result.verified&&result.solver.status==='OPTIMAL'&&result.ids.length>0,'no-action')
 check(live.hash===result.snapshotHash&&live.revision===result.revision&&same(result.options,book.settings)&&
  same(cases.map(s=>s.hash),result.caseHashes)&&same(choices.map(x=>x.id),result.eligible),'stale')
 const constraints={reserve:live.policy.reserveMinor,debt:problem.debtLimit,effort:problem.effortCap,
  groups:problem.groups,rows:problem.rowDays,policy:live.policy.policyVersion}
 const targets=result.ids.map(id=>choices.find(x=>x.id===id))
 check(targets.every(Boolean)&&new Set(result.ids).size===targets.length&&same(result.actions,
  targets.map(({id,code,sourceIds,costMinor,effects})=>({id,code,sourceIds,costMinor,effects})).sort((a,b)=>result.eligible.indexOf(a.id)-result.eligible.indexOf(b.id))),'eligibility')
 const solverHash=hashOf([live.hash,result.scenarioId,result.decisionId,constraints,targets])
 const plan={id:'PLAN-'+result.decisionId,snapshotHash:solverHash}
 const actions=targets.map(iv=>draftAction(plan,iv,book.b,cases[0],0))
 return {business:book.b.id,mission:'protect',uid:result.decisionId,hash:live.hash,solverHash,scenarioId:result.scenarioId,
  options:book.settings,revision:live.revision,targets,actions,constraints,asOf:book.b.asOfDay,
  before:result.baseline,after:result.plan,outcome:result.outcome,strict:result.solver.strict,state:'proposed'}
}
function payload(a){
 const {status,approval,log,executedAt,...body}=a
 return body
}
function validate(book,d,result,request){
 const expected=draft(book,result)
 check(d&&d.uid===request.id&&d.uid===expected.uid&&d.solverHash===expected.solverHash&&
  same(d.constraints,expected.constraints)&&same(d.targets,expected.targets)&&d.scenarioId===request.scenarioId&&
  d.scenarioId===expected.scenarioId&&same(d.options,expected.options)&&same(d.after,expected.after)&&same(d.before,expected.before),'stale')
 check(same(expected.actions.map(payload),d.actions.map(payload))&&same(request.actions,d.actions),'payload')
}
export function outcome(book){
 const prior=[...book.decisions].reverse().find(d=>d.state==='simulated'&&d.targets.some(x=>x.lever==='accelerate'))
 if(!prior)return null
 const iv=prior.targets.find(t=>t.lever==='accelerate')
 const action=prior.actions.find(a=>a.interventionId===iv.id)
 const matched=book.outcomes.filter(o=>o.decision===prior.uid&&o.target===iv.sourceIds[0])
 const scoped={...book.b,settlements:book.b.settlements.filter(s=>matched.some(o=>o.id===s.id&&s.evidenceIds.includes(o.receiptRef)))}
 return {...reconcile(action,scoped,iv),decision:prior.uid,evidence:matched.map(o=>o.receiptRef),verifiedBenefit:null}
}
// All writes are applied to a private copy, then committed under a version check.
export async function transition(current,request,solve,rights){
 let book=structuredClone(current)
 const {op}=request
 const {b}=book
 check(b.synthetic&&b.fixtureId==='TV-PYC-91-v1'&&rights.includes('write'),'permission')
 check(request.hash===buildSnapshot(b).hash,'stale')
 if(op==='scenario'){
  const settings=scenario(request.settings)
  if(!same(settings,book.settings)){
   adapt(book,settings)
   invalidate(book)
   book.settings=settings
   record(book,op,JSON.stringify(settings))
  }
 }else if(op==='add'||op==='edit'){
  check(request.row?.kind==='invoice','unsupported')
  book=revise(book,op,{rows:[request.row]})
  book.ctx.entity=request.row.id.trim()
 }else if(op==='reserve'){
  check(minor(request.amount)!==b.policy.reserveMinor,'unchanged')
  book=revise(book,'policy',{name:b.name,reserve:request.amount,opening:(b.openingCashMinor/100).toFixed(2)})
 }else if(op==='select'){
  const result=await solve(book,book.settings)
  check(result.decisionId===request.id&&request.scenarioId===result.scenarioId,'stale')
  const prev=book.decisions.find(x=>x.uid===result.decisionId)
  check(!prev||prev.state==='invalidated','already-selected')
  const proposal=draft(book,result)
  const d=advance(b,proposal,rights)
  setCurrent(book,d)
  book.ctx.scenario=d.scenarioId
  record(book,'review',d.uid)
 }else if(op==='approve'||op==='simulate'){
  const d=active(book)
  check(d&&d.state===(op==='approve'?'review':'approved'),'stale')
  check(b.policy.approvers.includes('owner')&&rights.includes(op),'permission')
  validate(book,d,await solve(book,book.settings),request)
  if(op==='simulate')check(d.actions.every(a=>a.status==='approved'&&validateApproval(a,d.solverHash).valid),'approval')
  const next=advance(b,d,rights)
  check(next.actions.every(a=>validateApproval(a,d.solverHash).valid),'approval')
  setCurrent(book,next)
  record(book,next.state,next.uid)
 }else if(['receipt','reconcile','withdraw'].includes(op)){
  check(rights.includes('reconcile'),'permission')
  const prior=book.decisions.find(d=>d.state==='simulated'&&d.targets.some(x=>x.lever==='accelerate'&&x.sourceIds.includes('AR-A-49')))
  check(prior,'simulation-required')
  if(op==='receipt'){
   check(Number(request.day)>prior.asOf,'date')
   book=revise(book,op,{id:request.id,target:'AR-A-49',day:request.day,amount:request.amount})
  }else book=revise(book,op,{id:request.id})
 }else throw Error('unsupported')
 if(b.revision!==book.b.revision&&current.d&&current.d.state!==book.d?.state)record(book,'invalidated',current.d.uid)
 return book
}

