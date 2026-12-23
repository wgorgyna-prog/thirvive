import {buildSnapshot} from './core/twin.ts'
import {evaluate,includeInPath} from './core/cashpath.ts'
import {callTool} from './core/tools.ts'
import {runMission} from './core/missions.ts'
import {oracle} from './core/solver/oracle.ts'
import {planFromMission,draftAction,approve,execute} from './core/governance.ts'
import {hashOf} from './core/hash.ts'
import {nileInk} from './core/datasets.ts'
export const defaults={role:'owner',detail:false,adaptive:true,mode:'summary'}
const check=(v,k)=>{if(!v)throw Error(k)}
const positive=v=>Number.isSafeInteger(v)&&v>0&&v<=1e13
const copy=v=>structuredClone(v)
function freeze(x){if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x)}return x}
export function onboard({name,startDate,opening,reserve,days}){
 check(name?.trim()&&name.length<=70&&/^\d{4}-\d\d-\d\d$/.test(startDate)&&Number.isFinite(Date.parse(startDate))&&new Date(startDate).toISOString().slice(0,10)===startDate,'profile')
 check((opening===0||positive(Math.abs(opening)))&&(reserve===0||positive(reserve))&&Number.isInteger(days)&&days>=1&&days<=1096,'policy')
 return {id:crypto.randomUUID(),name:name.trim(),nameAr:name.trim(),industry:'',industryAr:'',startDate,currency:'EGP',openingCashMinor:opening,asOfDay:0,coverageDays:days,policy:{reserveMinor:reserve,policyVersion:'P1',approvers:['owner'],allowDebt:false,maxDebtMinor:0},revision:1,synthetic:false,owner:'owner',invoices:[],bills:[],events:[],recurring:[],facilities:[],hires:[],investments:[],work:[],settlements:[],evidence:[],sources:[]}
}
export function addEntry(b,{amount,day,label,kind}){
 check(positive(amount)&&Number.isInteger(day)&&day>b.asOfDay&&day<=b.coverageDays&&label?.trim()&&label.length<=80&&['receipt','operating','payroll','tax'].includes(kind),'entry')
 const next=copy(b),id=crypto.randomUUID(),evidenceIds=['MAN-'+id]
 const row={id,label:label.trim(),kind,day,amountMinor:kind==='receipt'?amount:-amount,mandatory:['payroll','tax'].includes(kind),certainty:'confirmed',evidenceIds}
 next.evidence.push({id:evidenceIds[0],label:row.label,tier:'documented',source:'manual',receivedDay:b.asOfDay,rawHash:hashOf(row)})
 next.events.push(row);next.revision++;return next
}
export function presentation(p={},permissions=[]){
 const role=['owner','cfo','accountant','operations','ceo'].includes(p.role)?p.role:'owner'
 const first={owner:'pressure',cfo:'forecast',accountant:'evidence',operations:'due',ceo:'impact'}[p.adaptive===false?'owner':role]
 return {role,first,detail:!!p.detail,mode:p.mode==='records'?'records':'summary',canApprove:permissions.includes('approve')}
}
export function briefing(b,p={},permissions=[]){
 const s=freeze(copy(buildSnapshot(b,91))),ctx={s,b,mission:()=>null}
 const pressure=callTool(ctx,'get_cash_pressure'),health=callTool(ctx,'get_data_health')
 check(pressure.ok&&health.ok,'tool')
 const base=evaluate(s,[],{fromDay:Math.max(1,s.asOfDay)}),safety=evaluate(s,[],{mode:'safety',fromDay:Math.max(1,s.asOfDay)})
 const rows=s.events.filter(e=>includeInPath(e,'expected'))
 const rank=(amount,day)=>Math.round(amount*100/Math.max(1,day-s.asOfDay))
 const due=rows.filter(e=>e.amountMinor<0&&e.day>s.asOfDay).map(e=>({...e,priority:rank(-e.amountMinor,e.day)})).sort((a,b)=>b.priority-a.priority||a.day-b.day)
 const offers=s.interventions.filter(i=>i.eligibility==='eligible'&&!i.requiredGroup).map(i=>{
  const alt=evaluate(s,[i.id],{fromDay:Math.max(1,s.asOfDay)}),relief=alt.minMinor-base.minMinor
  const date=Math.min(...i.effects.map(x=>x.day))
  return {...i,relief,date,priority:rank(relief,date),gap:alt.reserveGapMinor}
 }).filter(x=>x.relief>0).sort((a,b)=>b.priority-a.priority||a.costMinor-b.costMinor)
 const drivers=due.filter(x=>x.day===base.minDay)
 return freeze({s,base,safety,rows,due,offers,drivers,prefs:presentation(p,permissions),weeks:pressure.data,issues:s.issues,toolRefs:[pressure.tool,health.tool],partial:s.coverageDays<91,unknown:!rows.length})
}
export function propose(b,highs,mission='protect'){
 const brief=briefing(b)
 check(!brief.partial&&!brief.unknown,'coverage')
 const r=runMission(highs,b,mission,{withStress:false})
 check(r.spec.applicable,'inapplicable')
 check(r.verification.ok&&['PARTIAL','TARGET_MET'].includes(r.outcome),'unverified')
 const ref=oracle(r.snapshot,r.problem),ids=ref.bestStrict??ref.bestDiagnostic
 check([...ids].sort().join('|')===[...r.plan.ids].sort().join('|'),'oracle')
 const plan=planFromMission(r,b)
 const actions=ids.map(id=>draftAction(plan,r.snapshot.interventions.find(i=>i.id===id),b,r.snapshot))
 return freeze(copy({business:b.id,mission,hash:brief.s.hash,solverHash:r.snapshot.hash,alternatives:r.alternatives.map(a=>({kind:a.kind,codes:a.codes,low:a.eval.minMinor,gap:a.eval.reserveGapMinor,ending:a.eval.endingMinor,path:a.eval.path})),before:r.baseline,after:r.plan,strict:r.strict.status,outcome:r.outcome,actions,state:'proposed',asOf:b.asOfDay,targets:ids.map(id=>r.snapshot.interventions.find(i=>i.id===id))}))
}
export function advance(b,d,permissions=[]){
 check(b.id===d.business&&d.hash===buildSnapshot(b,91).hash,'stale')
 check(d.actions.length,'empty')
 if(d.state==='proposed')return freeze({...d,state:'review'})
 if(d.state==='review'){
  check(permissions.includes('approve'),'permission')
  return freeze({...d,state:'approved',actions:d.actions.map(a=>approve(a,'owner',d.solverHash))})
 }
 check(d.state==='approved'&&permissions.includes('simulate'),'permission')
 const actions=d.actions.map(a=>execute(a,d.solverHash));check(actions.every(a=>a.status==='executed'),'approval')
 return freeze({...d,state:'simulated',actions})
}
// Receipts must have been authenticated upstream. Never pass browser claims into the trusted list.
export function monitor(b,d,recorded=[],trusted=[]){
 check(b.id===d.business,'tenant')
 const q=briefing(b),stale=q.s.hash!==d.hash
 const targets=d.targets.filter(i=>i.lever==='accelerate').map(i=>{
  const id=i.sourceIds[0],e=i.effects.find(a=>a.amountMinor>0),seen=new Set()
  const sum=rows=>{let n=0;seen.clear()
   for(const r of rows){
    if(!r.id||seen.has(r.id)||r.business!==b.id||r.target!==id||r.day<=d.asOf||r.day>b.asOfDay||!Number.isInteger(r.day)||!positive(r.amount))continue
    seen.add(r.id);n+=r.amount
   }check(n<=e.amountMinor,'overpayment');return n}
  const observed=sum(recorded)
  const verified=sum(trusted.filter(r=>['bank','accounting'].includes(r.source)&&r.receiptRef&&b.settlements.some(x=>x.verified&&x.id===r.id&&x.target.type==='invoice'&&x.target.id===id&&x.amountMinor===r.amount&&x.day===r.day&&x.evidenceIds.includes(r.receiptRef)&&b.evidence.some(ev=>ev.id===r.receiptRef&&ev.source===r.source&&ev.tier==='verified'&&!ev.conflict&&ev.rawHash))))
  const remaining=e.amountMinor-verified
  return {id,due:e.day,estimated:e.amountMinor,observed,verified,remaining,late:remaining>0&&b.asOfDay>=e.day}
 })
 return {stale,targets,estimatedLowImprovement:d.after.minMinor-d.before.minMinor,verifiedBenefit:null,currentGap:q.base.reserveGapMinor,watch:stale||targets.some(t=>t.late)||q.safety.reserveGapMinor>d.after.reserveGapMinor}
}
export {nileInk}


export function facilityPolicy(b,id,enabled){
 const facility=b.facilities.find(x=>x.id===id)
 check(facility&&facility.status==='committed'&&typeof enabled==='boolean','facility')
 if(enabled)check(b.policy.allowDebt&&facility.drawMinor<=b.policy.maxDebtMinor&&facility.evidenceIds.length&&facility.evidenceIds.every(id=>b.evidence.some(e=>e.id===id&&['verified','confirmed'].includes(e.tier)&&!e.conflict&&e.rawHash&&e.receivedDay<=b.asOfDay)),'facility')
 return {...b,revision:b.revision+1,facilities:b.facilities.map(x=>x.id===id?{...x,enabled}:x)}
}


