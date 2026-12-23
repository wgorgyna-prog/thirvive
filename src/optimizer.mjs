import {solveLex} from '../professional/src/core/solver/milp.ts'
import {buildSnapshot} from './core/twin.ts'
import {evaluate} from './core/cashpath.ts'
import {verifyRun} from './core/solver/verify.ts'
import {facilityPolicy} from './intelligence.mjs'
import {dateOfDay} from './core/money.ts'
import {hashOf} from './core/hash.ts'

const check=(ok,reason)=>{if(!ok)throw Error(reason)}
const egp=n=>{check(Number.isSafeInteger(n),'invalid minor units');return n/100}
const days=Array.from({length:91},(_,i)=>i+1)
const allowed=new Set(['accelerate','defer_payable','defer_spend','draw_facility'])
export function scenario(input){
 check(input&&typeof input.funding==='boolean'&&[0,7].includes(input.delay)&&Object.keys(input).length===2,'unsupported scenario')
 return {funding:input.funding,delay:input.delay}
}

// This adapter accepts only the synthetic protection contract. N05 gets a mathematical
// problem, never a second business state. Day 1 is the first forecast date, in both models.
export function adapt(book,input){
 const options=scenario(input)
 const b=book.b,live=buildSnapshot(b)
 check(b.synthetic&&b.currency==='EGP'&&b.fixtureId==='TV-PYC-91-v1'&&live.coverageDays===91&&Number.isInteger(live.asOfDay)&&live.asOfDay>=0&&live.asOfDay<91,'unsupported coverage')
 check(b.startDate===dateOfDay(b.startDate,1)&&b.policy.reserveMinor>=0&&b.policy.maxDebtMinor>=0,'invalid policy')
 const f=b.facilities.find(x=>x.alias==='F')
 check(f&&!f.enabled,'unexpected funding state')
 const business=options.funding?facilityPolicy(b,f.id,true):b
 const base=buildSnapshot(business)
 const cases=[base]
 const fromDay=Math.max(1,live.asOfDay)
 const grid=days.filter(day=>day>=fromDay)
 // Stress only unconfirmed customer receipts. A confirmed timing agreement is not delayed.
 const changes=base.events.filter(e=>e.kind==='receivable'&&e.certainty==='expected').map(e=>
   e.day+7<=91?{type:'shift_event',economicId:e.economicId,toDay:e.day+7}:{type:'remove_event',economicId:e.economicId})
 if(options.delay)cases.push(buildSnapshot(business,91,changes))
 const candidates=base.interventions.map(i=>({...i,reasons:[i.reason]}))
 const choices=candidates.filter(i=>i.eligibility==='eligible')
 check(new Set(candidates.map(x=>x.id)).size===candidates.length&&new Set(candidates.map(x=>x.code)).size===candidates.length,'ambiguous options')
 const groups=new Map()
 const vars=choices.map((iv,index)=>{
  check(allowed.has(iv.lever)&&!iv.requiredGroup&&!iv.dependsOn?.length&&iv.sourceIds.length===1,'unsupported intervention')
  check(iv.costMinor>=0&&iv.debtMinor>=0&&iv.effortHours>=0&&iv.effects.length,'terms')
  const source=iv.sourceIds[0]
  if(iv.lever==='draw_facility'){
   check(options.funding&&source===f.id&&f.repayments.length>0&&f.repayments.every(r=>r.day>f.drawDay&&r.day<=91)&&iv.debtMinor===f.drawMinor,'funding tail')
  }else{
   const event=base.events.find(e=>e.economicId===source)
   check(event&&!event.mandatory&&!['payroll','tax'].includes(event.kind)&&event.certainty==='confirmed','protected source')
   check(iv.effects.some(x=>x.day===event.day&&x.amountMinor===-event.amountMinor),'missing reversal')
  }
  check(iv.effects.every(x=>days.includes(x.day)&&x.day>live.asOfDay&&Number.isSafeInteger(x.amountMinor))&&
    iv.effects.reduce((n,x)=>n+x.amountMinor,0)===-iv.costMinor,'missing fee or repayment')
  const name='x'+(index+1),group=iv.group??iv.id
  groups.set(group,[...(groups.get(group)??[]),name])
  return {name,candidateId:iv.id,code:iv.code,optionKey:iv.id,label:iv.label,type:'bin',ub:1,action:true,
   cost:egp(iv.costMinor),debt:egp(iv.debtMinor),effort:iv.effortHours,disruption:iv.disruption,value:0,
   E:grid.map(day=>egp(iv.effects.reduce((n,x)=>n+(x.day<=day?x.amountMinor:0),0)))}
 })
 const paths=cases.map(s=>evaluate(s,[],{fromDay}))
 const problem={id:live.hash,objective:'reserve_protection',mode:'expected',horizonDays:91,rowDays:grid,
  B:paths[0].path.slice(fromDay-1).map(egp),reserve:egp(base.policy.reserveMinor),vars,candidates,exclusions:[],groups:[...groups.values()],
  conflicts:[],links:[],extraRows:[],maxActions:null,valueTarget:null,effortCap:base.policy.effortCapacityHours??null,
  debtLimit:base.policy.allowDebt?egp(base.policy.maxDebtMinor):0,
  robust:paths.slice(1).map(path=>({id:'late7',label:'Expected receipts +7d',B:path.path.slice(fromDay-1).map(egp),E:Object.fromEntries(vars.map(v=>[v.name,v.E]))}))}
 return {live,options,cases,paths,problem,choices}
}

export function optimize(book,input,solver){
 const {live,options,cases,paths,problem,choices}=adapt(book,input)
 // An empty choice set has no feasible intervention to approve. Evaluate the
 // unchanged paths directly, with no optimality claim or synthetic solver evidence.
 if(!choices.length){
  const worst=Math.min(...paths.map(p=>p.minMinor)),gap=Math.max(0,live.policy.reserveMinor-worst)
  const scenarioId=hashOf([live.hash,options,cases.map(s=>s.hash)])
  return {decisionId:hashOf(['hold',scenarioId]),scenarioId,options,revision:live.revision,snapshotHash:live.hash,
   caseHashes:cases.map(s=>s.hash),start:live.startDate,dates:days.map(i=>dateOfDay(live.startDate,i)),opening:live.opening,
   reserve:live.policy.reserveMinor,debtLimit:live.policy.maxDebtMinor,effortCap:problem.effortCap,ids:[],codes:[],
   baseline:paths[0],plan:paths[0],stress:paths[1]??null,stressBase:paths[1]??null,worst,gap,cost:0,
   outcome:gap?'PARTIAL':'TARGET_MET',eligible:[],actions:[],verified:true,solver:{engine:'Direct evaluation',
   strict:gap?'INFEASIBLE':'FEASIBLE',status:'NO_ACTION',mode:'hold',stages:[]}}
 }
 const strict=solveLex(solver,problem,'strict')
 check(['OPTIMAL','INFEASIBLE'].includes(strict.status),'inconclusive strict solve')
 const run=strict.status==='INFEASIBLE'?solveLex(solver,problem,'diagnostic'):strict
 check(run.status==='OPTIMAL'&&run.stages.length&&run.stages.every(x=>x.status==='OPTIMAL'),'unverified solution')
 const ids=run.selection.map(x=>x.candidateId)
 check(run.stages.every(stage=>Number.isFinite(stage.objective)),'missing solver evidence')
 const selected=choices.filter(x=>ids.includes(x.id))
 check(selected.length===ids.length&&run.selection.every(x=>x.optionKey===x.candidateId),'invalid selection')
 check(problem.effortCap===null||selected.reduce((n,i)=>n+i.effortHours,0)<=problem.effortCap,'effort')
 const plans=cases.map((s,j)=>{
  const evalPlan=evaluate(s,ids,{fromDay:Math.max(1,s.asOfDay)})
  const proof=verifyRun(s,{...run,selected:ids,snapshotHash:s.hash})
  check(proof.ok&&proof.minMinor===evalPlan.minMinor&&proof.costMinor===evalPlan.costMinor,'independent verification')
  check(evalPlan.debtMinor<=live.policy.maxDebtMinor&&Math.round(run.values.cost*100)===evalPlan.costMinor,'cost or debt')
  const matrix=j?problem.robust[j-1]:problem
  for(const i of days){
   if(i<Math.max(1,s.asOfDay)){
    check(evalPlan.path[i-1]===paths[j].path[i-1],'history changed')
    continue
   }
   const k=i-Math.max(1,s.asOfDay)
   const cash=problem.vars.filter(x=>ids.includes(x.candidateId)).reduce((n,x)=>n+Math.round((j?matrix.E[x.name]:x.E)[k]*100),Math.round(matrix.B[k]*100))
   check(cash===evalPlan.path[i-1],'daily reconciliation')
  }
  return evalPlan
 })
 const worst=Math.min(...plans.map(x=>x.minMinor)),gap=Math.max(0,live.policy.reserveMinor-worst)
 if(run.mode==='diagnostic')check(gap>0&&Math.round(100*run.stages[1].objective)===gap&&Math.round(100*run.stages[0].objective)===Math.max(0,-worst),'diagnostic mismatch')
 else check(!gap,'reserve')
 const scenarioId=hashOf([live.hash,options,cases.map(s=>s.hash)])
 const decisionId=hashOf(['P2A',scenarioId,ids,plans.map(p=>p.path)])
 const result={decisionId,scenarioId,options,revision:live.revision,snapshotHash:live.hash,caseHashes:cases.map(s=>s.hash),
  start:live.startDate,dates:days.map(i=>dateOfDay(live.startDate,i)),opening:live.opening,reserve:live.policy.reserveMinor,
  debtLimit:live.policy.maxDebtMinor,effortCap:problem.effortCap,ids,codes:run.selectedCodes,baseline:paths[0],plan:plans[0],
  stress:plans[1]??null,stressBase:paths[1]??null,worst,gap,cost:plans[0].costMinor,outcome:gap?'PARTIAL':'TARGET_MET',
  eligible:choices.map(i=>i.id),actions:selected.map(({id,code,sourceIds,costMinor,effects})=>({id,code,sourceIds,costMinor,effects})),
  solver:{engine:run.engine,version:run.engineVersion,strict:strict.status,mode:run.mode,status:run.status,
   stages:run.stages.map(({name,status,objective,mipGap})=>({name,status,objective,mipGap})),proof:run.proof},verified:true}
 return result
}
