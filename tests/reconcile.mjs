import assert from 'node:assert/strict'
import {start,project,revise,planStep,MISSION_TYPES,validate,explain} from '../src/book.mjs'
import hi from 'highs'
import * as XLSX from 'xlsx'
import {parseFile} from '../src/files.mjs'
const solver=await hi()
const sum=a=>a.reduce((s,e)=>s+e.amountMinor,0)
let dates=0
function check(n){
 const f=project(n),ev=f.s.events.filter(e=>e.certainty!=='conditional'),open=n.b.openingCashMinor
 assert.equal(f.days.length,91)
 for(const d of f.days){
  const cash=ev.filter(e=>e.day<=d.day)
  assert.equal(d.expected,open+sum(cash))
  assert.equal(d.safety,open+sum(cash.filter(e=>e.amountMinor<=0||!['expected','hypothetical'].includes(e.certainty))))
  assert.equal(d.actual,d.day<=n.b.asOfDay?open+sum(cash.filter(e=>e.certainty==='actual')):null)
  assert.equal(d.reserve,n.b.policy.reserveMinor)
  if(f.scenario)assert.equal(d.scenario,open+sum(ev.filter(e=>e.day+(['receivable','revenue'].includes(e.kind)&&e.amountMinor>0&&e.certainty!=='actual'?f.scenario.days:0)<=d.day)))
  if(n.d&&!f.stale)assert.equal(d.optimal,n.d.before.path[d.day-1]+sum(n.d.targets.flatMap(t=>t.effects).filter(e=>e.day<=d.day)))
  else assert.equal(d.optimal,null)
  const pending=ev.filter(e=>e.day>=d.day)
  const parts=Object.entries(d.districts).filter(([k])=>k!=='operating')
  assert.deepEqual(parts.flatMap(([k,g])=>g.ids).sort(),pending.map(e=>e.id).sort())
  for(const [k,g] of parts)assert.equal(g.amount,sum(pending.filter(e=>g.ids.includes(e.id))))
  assert.equal(d.districts.operating.amount,d.districts.ops.amount+d.districts.supp.amount)
  assert.equal(d.net,sum(ev.filter(e=>e.day===d.day)))
  dates++
 }
 for(const e of f.tx){
  const raw=ev.find(x=>x.id===e.id)
  assert.deepEqual([e.day,e.amountMinor,e.evidenceIds,e.closing],[raw.day,raw.amountMinor,raw.evidenceIds,f.days[raw.day-1].expected])
 }
 for(const w of f.weeks)assert.equal(w.closing,f.days[w.toDay-1].expected)
 for(const topic of ['cash','evidence','risk'])assert.equal(explain(n,topic).snapshot,f.s.hash)
}
for(let i=0;i<6;i++){
 let n=revise(start(i),'scenario',{name:'Delayed',delay:'7'})
 assert.equal(project(n).objective.objective,MISSION_TYPES[i])
 n=planStep(n,solver,MISSION_TYPES[i]);check(n)
 console.log('Daily checks',n.b.id,n.d.mission,n.d.outcome,n.d.after.path.length)
}
let n=start(0)
for(let i=0;i<4;i++)n=planStep(n,solver,'protect')
assert.equal(n.d.state,'simulated')
const payload={id:'BANK-NI-040',target:'AR-A-49',amount:'20000',day:'40'}
n=revise(n,'receipt',payload)
assert.throws(()=>revise(n,'receipt',payload),/duplicate/)
assert.equal(revise(n,"withdraw",payload).receipts.length,0)
assert.equal(project(n).days[39].actual,null)
assert.throws(()=>revise(n,'reconcile',{id:'bogus'}))
n=revise(n,'reconcile',payload)
assert.throws(()=>revise(n,"withdraw",payload),/locked/)
assert.equal(n.outcomes[0].decision,n.d.uid)
assert.equal(n.outcomes[0].verifiedBenefit,null)
assert.equal(project(n).days[39].actual,26000000)
assert.equal(project(n).accounts.find(x=>x.id===payload.target).paid,2000000)
assert.equal(project(n).stale,true)
assert.throws(()=>revise(n,'reconcile',payload),/duplicate/)
check(n)
const headers='id,kind,label,amount,day,source'
const row='B-52,bill,Shipping,321.45,72,TEST-DOC'
const f=new File([headers+'\n'+row],'test.csv')
const book=XLSX.utils.book_new()
XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([headers.split(','),row.split(',')]),'Evidence')
const excel=new File([XLSX.write(book,{bookType:'xlsx',type:'buffer'})],'test.xlsx')
const rows=await parseFile(f,n.b)
assert.deepEqual(await parseFile(excel,n.b),rows)
const m=revise(n,'import',{rows})
assert.equal(validate(m.b,rows)[0].error,'duplicate')
assert.equal(validate(m.b,[{...rows[0],id:'B-53'}])[0].error,'ambiguous')
assert.throws(()=>revise(m,'import',{rows:[{...rows[0],id:'Q',day:'99'},...rows]}))
const edit=revise(m,'edit',{rows:[{...rows[0],amount:'100.99'}]})
assert.equal(project(edit).accounts.find(x=>x.id==='B-52').amount,10099)
assert.equal(project(m).accounts.find(x=>x.id==='B-52').amount,32145)
check(edit)
console.log('PASS',dates,'daily snapshot comparisons including 6 objectives, 7-day delay, settlements, retained history, import and edit')

