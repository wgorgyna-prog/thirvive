import {buildSnapshot,settledAmount,resolveSources} from './core/twin.ts'
import {evaluate,includeInPath} from './core/cashpath.ts'
import {monthlyForecast,cashNowWeeks} from './core/forecast.ts'
import {assessState,missionSpec,MISSION_TYPES} from './core/missions.ts'
import {dateOfDay} from './core/money.ts'
import {hashOf} from './core/hash.ts'
import {DATASETS} from './core/datasets.ts'
import {onboard,facilityPolicy,propose,advance,monitor,briefing} from './intelligence.mjs'
export {DATASETS,MISSION_TYPES,missionSpec}
const requireOk=(ok,why='invalid')=>{if(!ok)throw Error(why)}
const norm=s=>String(s??'').normalize('NFKC').trim()
const canon=s=>norm(s).toUpperCase().replace(/[\s_.-]/gu,'')
export function minor(input){
 const s=norm(input).replace(/[٠-٩]/g,x=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).replace('٫','.')
 requireOk(/^-?\d{1,10}(\.\d{1,2})?$/.test(s),'amount')
 const [w,d='']=s.replace('-','').split('.')
 return (s.startsWith('-')?-1:1)*(Number(w)*100+Number(d.padEnd(2,'0')))
}
const dateOK=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
const unique=s=>/^[\p{L}\p{N}][\p{L}\p{N}_ .\-\/]{0,59}$/u.test(s)&&!['constructor','prototype','__proto__'].includes(s)
export const kinds=['invoice','bill','receipt','operating','payroll','tax']
export function records(b){
 return [...b.invoices.map(x=>({id:x.id,label:x.customer,kind:'invoice',amount:x.amountMinor,day:x.dueDay,evidence:x.evidenceIds})),...b.bills.map(x=>({id:x.id,label:x.supplier,kind:'bill',amount:x.amountMinor,day:x.dueDay,evidence:x.evidenceIds})),...b.events.map(x=>({id:x.id,label:x.label,kind:x.kind,amount:Math.abs(x.amountMinor),day:x.day,evidence:x.evidenceIds}))].map(x=>({...x,paid:settledAmount(b,x.kind,x.id)}))
}
export function validate(b,input,editing=false){
 const existing=records(b),ids=new Set(existing.map(x=>canon(x.id))),seen=new Set()
 requireOk(Array.isArray(input)&&input.length>0&&input.length<=250,'rows')
 return input.map((v,index)=>{
  const row={index:index+2,id:norm(v.id),kind:norm(v.kind).toLowerCase(),label:norm(v.label),source:norm(v.source),day:Number(v.day),amount:0}
  try{
   row.amount=minor(v.amount)
   requireOk(unique(row.id)&&kinds.includes(row.kind)&&row.label.length>0&&row.label.length<=80&&row.source.length>0&&row.source.length<=100,'fields')
   requireOk(row.amount>0,'amount')
   requireOk(Number.isInteger(row.day)&&row.day>=1&&row.day<=b.coverageDays&&(!v.date||dateOK(v.date)),'day')
   const old=editing&&existing.find(x=>x.id===row.id)
   if(editing)requireOk(old&&old.kind===row.kind&&!old.paid,'locked')
   requireOk(!ids.has(canon(row.id))||old,'duplicate')
   const key=[row.kind,canon(row.label),row.day,row.amount].join('|')
   requireOk(!seen.has(key)&&!existing.some(x=>x!==old&&x.kind===row.kind&&canon(x.label)===canon(row.label)&&x.amount===row.amount&&x.day===row.day),'ambiguous')
   ids.add(canon(row.id));seen.add(key)
  }catch(e){row.error=e.message}
  return row
 })
}
function applyRecords(b,input,method){
 const rows=validate(b,input,method==='edit')
 requireOk(!rows.some(v=>v.error),rows.find(v=>v.error)?.error)
 requireOk(records(b).length+(method==='edit'?0:rows.length)<=500,'rows')
 requireOk(new Set(rows.map(r=>canon(r.id))).size===rows.length,'duplicate')
 for(const r of rows){
  const ev='REF-'+hashOf([r,b.revision]).slice(0,18)
  b.evidence.push({id:ev,label:r.source,source:method==='import'?'csv':'manual',tier:'documented',receivedDay:b.asOfDay,rawHash:hashOf(r)})
  const list=r.kind==='invoice'?b.invoices:r.kind==='bill'?b.bills:b.events
  const i=list.findIndex(x=>x.id===r.id)
  if(i>=0){
   const old=list[i]
   const material=Math.abs(old.amountMinor)!==r.amount||(old.dueDay??old.day)!==r.day||
     (old.customer??old.supplier??old.label)!==r.label
   // A document reference is additive. Never infer new contract terms from import defaults.
   if(material){
    requireOk((!old.mandatory||r.kind==='bill')&&!['payroll','tax'].includes(r.kind),'protected-obligation')
    requireOk(!old.accel&&!old.deferral&&!old.cancellable&&!old.alias&&(old.certainty==='expected'||r.kind==='bill'),'revalidation-required')
    if(r.kind==='bill'){
     // Correcting an uncontracted bill preserves its mandatory status and date.
     requireOk(old.dueDay===r.day&&old.supplier===r.label,'revalidation-required')
     old.amountMinor=r.amount
    }else if(r.kind==='invoice'){
     requireOk(r.day>=old.issueDay,'revalidation-required')
     Object.assign(old,{customer:r.label,dueDay:r.day,amountMinor:r.amount})
    }else throw Error('revalidation-required')
   }
   old.evidenceIds=[...old.evidenceIds,ev]
   continue
  }
  const rec={id:r.id,amountMinor:r.amount,evidenceIds:[ev]}
  if(r.kind==='invoice')Object.assign(rec,{customer:r.label,dueDay:r.day,issueDay:1,certainty:'expected'})
  else if(r.kind==='bill')Object.assign(rec,{supplier:r.label,dueDay:r.day,mandatory:true})
  else Object.assign(rec,{label:r.label,kind:r.kind,day:r.day,amountMinor:r.kind==='receipt'?r.amount:-r.amount,mandatory:['tax','payroll'].includes(r.kind),certainty:'confirmed'})
  list.push(rec)
 }
}
// Independent, fixed practice statement. A user-entered receipt is never its own evidence.
export const statement=Object.freeze([
 Object.freeze({id:'BANK-NI-040',business:'nile-ink',target:'AR-A-49',kind:'invoice',amount:2000000,day:40,receiptRef:'STMT-040-01',source:'bank'}),
 Object.freeze({id:'BANK-NI-049',business:'nile-ink',target:'AR-A-49',kind:'invoice',amount:500000,day:49,receiptRef:'STMT-049-02',source:'bank'}),
 Object.freeze({id:'BANK-NI-055',business:'nile-ink',target:'SUP-40',kind:'bill',amount:1800000,day:55,receiptRef:'STMT-055-03',source:'bank'})
])
export function start(choice){
 const b=typeof choice==='number'?DATASETS[choice]():{...onboard(choice),synthetic:true}
 return {b,history:[],log:[],scenarios:[],decisions:[],receipts:[],outcomes:[],ctx:{date:0,entity:null,issue:null,scenario:null},d:null}
}
export function record(book,op,ref){
 const item={op,ref,revision:book.b.revision,time:new Date().toISOString(),previous:book.log.at(-1)?.digest||'origin',hash:buildSnapshot(book.b).hash}
 book.log.push({...item,digest:hashOf(item)})
}
export function revise(book,op,x){
 const n=structuredClone(book),b=n.b
 const prev=structuredClone(b)
 switch(op){
  case 'add':case 'import':case 'edit':
   if(op==='edit')requireOk(!n.receipts.some(r=>x.rows.some(row=>r.target===norm(row.id))),'locked')
   applyRecords(b,x.rows,op);break
  case 'policy':{
   requireOk(norm(x.name).length>0&&norm(x.name).length<=70&&minor(x.reserve)>=0)
   b.name=b.nameAr=norm(x.name);b.policy.reserveMinor=minor(x.reserve);b.openingCashMinor=minor(x.opening);b.policy.policyVersion='P-'+(b.revision+1);break
  }
  case 'facility':n.b=facilityPolicy(b,x.id,x.enabled);break
  case 'receipt':{
   const target=records(b).find(r=>r.id===x.target&&['invoice','bill'].includes(r.kind))
   requireOk(target,'target')
   const amount=minor(x.amount),day=Number(x.day),id=norm(x.id)
   requireOk(unique(id)&&day>=1&&Number.isInteger(day)&&day<=b.coverageDays&&amount>0,'fields')
   requireOk(!b.settlements.some(s=>canon(s.id)===canon(id))&&!n.receipts.some(r=>canon(r.id)===canon(id)||(r.target===x.target&&r.amount===amount&&r.day===day)),'duplicate')
   requireOk(n.receipts.filter(r=>r.target===x.target).reduce((v,r)=>v+r.amount,0)+amount<=target.amount,'overpayment')
   n.receipts.push({id,target:x.target,kind:target.kind,day,amount,business:b.id})
   record(n,op,id);return n
  }
  case 'withdraw':{
   const r=n.receipts.find(r=>r.id===x.id)
   requireOk(r&&!n.outcomes.some(o=>o.id===r.id),'locked')
   n.receipts=n.receipts.filter(x=>x!==r);record(n,op,r.id);return n
  }
  case 'reconcile':{
   const r=n.receipts.find(r=>r.id===x.id)
   requireOk(r&&!b.settlements.some(s=>s.id===r.id),'duplicate')
   const line=statement.find(l=>['id','business','kind','day','target','amount'].every(k=>r[k]===l[k]))
   requireOk(line&&!b.evidence.some(e=>e.id===line.receiptRef)&&b.fixtureId==='TV-PYC-91-v1','unmatched')
   const target=records(b).find(e=>e.id===r.target)
   requireOk(target&&target.amount-target.paid>=r.amount,'overpayment')
   b.evidence.push({id:line.receiptRef,source:'bank',tier:'verified',receivedDay:r.day,rawHash:hashOf(line),label:'TV-PYC-91-v1 / '+line.id})
   b.settlements.push({id:r.id,target:{id:r.target,type:r.kind},day:r.day,amountMinor:r.amount,evidenceIds:[line.receiptRef],verified:true})
   b.asOfDay=Math.max(b.asOfDay,r.day)
   const linked=[...n.decisions].reverse().find(d=>d.state==='simulated'&&d.targets.some(t=>t.sourceIds.includes(r.target))&&r.day>d.asOf)
   n.outcomes.push({...line,decision:linked?.uid||null,verifiedBenefit:null})
   break
  }
  case 'scenario':{
   const days=Number(x.delay);requireOk(Number.isInteger(days)&&days>=0&&days<=90&&norm(x.name).length>0&&norm(x.name).length<=60,'fields')
   const sc={id:crypto.randomUUID(),name:norm(x.name),days,hash:buildSnapshot(b).hash,revision:b.revision}
   n.scenarios.push(sc);n.ctx.scenario=sc.id;record(n,op,sc.name);return n
  }
  default:throw Error('operation')
 }
 n.b.revision=prev.revision+1
 if(n.d && !['simulated','invalidated'].includes(n.d.state)){
  n.d={...n.d,state:'invalidated',actions:n.d.actions.map(a=>({...a,status:'invalidated',approval:undefined}))}
  n.decisions=n.decisions.map(d=>d.uid===n.d.uid?n.d:d)
 }
 n.history.push(prev)
 record(n,op,x.id||x.rows?.map(v=>v.id).join(', ')||n.b.name)
 return n
}
export function planStep(book,hi,mission,rights=['approve','simulate']){
 const n=structuredClone(book),hash=buildSnapshot(n.b).hash
 if(!n.d||n.d.hash!==hash||n.d.state==='simulated'||n.d.mission!==mission){
  n.d={...propose(n.b,hi,mission),uid:crypto.randomUUID()}
  n.decisions.push(n.d)
 }else{
  n.d=advance(n.b,n.d,rights)
  n.decisions[n.decisions.length-1]=n.d
 }
 record(n,n.d.state,n.d.uid);return n
}
export function zone(e){
 if(e.kind==='tax')return 'tax'
 if(e.kind==='payroll')return 'pay'
 if(e.kind.startsWith('financing'))return 'fin'
 if(e.amountMinor>0)return 'cust'
 return e.kind==='payable'?'supp':'ops'
}
export function project(book,prefs={},rights=[]){
 const {b,d,ctx}=book
 const brief=briefing(b,prefs,rights),s=brief.s
 const objective=assessState(b,s),fromDay=Math.max(1,s.asOfDay)
 const scenario=book.scenarios.find(x=>x.id===ctx.scenario)
 const sc=buildSnapshot(b,91,scenario?[{type:'delay_receivables',days:scenario.days}]:[])
 const actualEvents=s.events.filter(e=>e.certainty==='actual')
 const actual=evaluate(s,[],{events:actualEvents})
 const scenarioEv=evaluate(sc,[],{fromDay})
 const fresh=d?.hash===s.hash
 const expected=brief.base,safety=brief.safety
 const visible=s.events.filter(e=>includeInPath(e,'expected'))
 const tx=visible.map(e=>({...e,zone:zone(e),label:e.label,iso:dateOfDay(b.startDate,e.day),closing:expected.path[e.day-1]}))
 const districtKeys=['cust','supp','ops','tax','pay','fin']
 const days=expected.path.map((balance,i)=>{
  const day=i+1,events=tx.filter(e=>e.day===day),districts={}
  for(const k of districtKeys){
   const pending=tx.filter(e=>e.zone===k&&e.day>=day)
   districts[k]={amount:pending.reduce((v,e)=>v+e.amountMinor,0),ids:pending.map(e=>e.id)}
  }
  districts.operating={amount:districts.ops.amount+districts.supp.amount,ids:[...districts.ops.ids,...districts.supp.ids]}
  return {day,date:dateOfDay(b.startDate,day),expected:balance,safety:safety.path[i],actual:day<=b.asOfDay?actual.path[i]:null,scenario:scenario?scenarioEv.path[i]:null,optimal:fresh?d.after.path[i]??null:null,reserve:s.policy.reserveMinor,districts,events,net:balance-(i?expected.path[i-1]:s.opening)}
 })
 const chosen=tx.find(e=>e.id===ctx.entity)||tx.find(e=>e.economicId===ctx.entity)
 const sourceLinks=resolveSources(b)
 const inbox=brief.due.filter(e=>e.day<=s.asOfDay+14)
 const outcome=d?monitor(b,d,book.receipts,book.outcomes):null
 return {...brief,sourceLinks,inbox,collectionPotential:brief.offers.filter(x=>x.lever==="accelerate").reduce((a,x)=>a+x.relief,0),days,tx,chosen,objective,outcome,scenario,scenarioEv,actual,months:monthlyForecast(b,36).rows,weeks:cashNowWeeks(s),accounts:records(b),expected,safety,at:days[Math.max(0,ctx.date-1)],stale:!!d&&!fresh}
}

export function explain(book,topic){
 const b=book.b,s=buildSnapshot(b),ctx={b,s,mission:()=>null}
 const names={risk:'get_cash_pressure',evidence:'get_data_health',cash:'get_cash_now'}
 requireOk(Object.hasOwn(names,topic),'denied')
 const result=callTool(ctx,names[topic]);requireOk(result.ok,'denied')
 return {topic,snapshot:result.snapshotHash,tool:result.tool,citations:result.citations,data:result.data}
}
import {callTool} from './core/tools.ts'
