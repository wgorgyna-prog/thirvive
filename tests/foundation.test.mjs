import {test} from 'node:test'
import assert from 'node:assert/strict'
import highs from 'highs'
import {start,project,revise,planStep} from '../src/book.mjs'
import {buildSnapshot} from '../src/core/twin.ts'
import {advance} from '../src/intelligence.mjs'
import {reconcile} from '../src/core/governance.ts'
import {openProof} from '../src/foundation.mjs'
const row={kind:'invoice',id:'AR-A-49',label:'Customer A',amount:'25000',day:49,source:'DOC-REVISED'}
const receipt={id:'BANK-NI-040',target:row.id,day:40,amount:'20000'}
const edit=(n,r=row)=>revise(n,'edit',{rows:[r]})
test('AR-A-49 retains identity, terms, evidence and all 91 balances',()=>{
 const original=start(0),book=edit(original)
 const a=original.b.invoices[0],b=book.b.invoices[0]
 assert.deepEqual({...b,evidenceIds:a.evidenceIds},a)
 assert.deepEqual(b.evidenceIds.slice(0,-1),a.evidenceIds)
 assert.equal(b.accel.costMinor,50000)
 assert.equal(b.certainty,'confirmed')
 assert.equal(book.b.evidence.at(-1).label,row.source)
 const before=project(original),after=project(book)
 assert.equal(after.s.interventions.find(x=>x.code==='A').eligibility,'eligible')
 assert.deepEqual(before.days.map(x=>[x.expected,x.safety,x.reserve,x.districts.cust]),after.days.map(x=>[x.expected,x.safety,x.reserve,x.districts.cust]))
 assert.equal(after.days.length,91)
 assert.equal(Math.min(...after.expected.path),-3500000)
 assert.notEqual(before.s.hash,after.s.hash)
 assert.throws(()=>edit(original,{...row,day:48}),/revalidation-required/)
 assert.throws(()=>edit(original,{...row,amount:'24999'}),/revalidation-required/)
})
test('payroll cannot be edited or cancelled through permissive metadata',()=>{
 const n=start(0)
 const e=n.b.events.find(x=>x.kind==='payroll')
 assert.ok(e)
 Object.assign(e,{mandatory:false,cancellable:true})
 assert.equal(buildSnapshot(n.b).events.find(x=>x.id===e.id).mandatory,true)
 assert.ok(!buildSnapshot(n.b).interventions.some(x=>x.sourceIds.includes(e.id)&&x.eligibility==='eligible'))
 assert.throws(()=>edit(n,{...row,kind:e.kind,id:e.id,label:e.label,day:e.day,amount:'1'}),/protected-obligation/)
})
test('authorization, stale solver and approvals, frozen protection result',async()=>{
 const solver=await highs()
 let n=planStep(start(0),solver,'protect')
 assert.equal(Math.min(...n.d.after.path),2000000)
 n=planStep(n,solver,'protect')
 assert.throws(()=>advance(n.b,n.d,[]),/permission/)
 n=planStep(n,solver,'protect')
 assert.equal(n.d.state,'approved')
 const changed=revise(n,'policy',{name:n.b.name,reserve:'31000',opening:'240000'})
 assert.equal(changed.d.state,'invalidated')
 assert.ok(changed.d.actions.every(a=>!a.approval&&a.status==='invalidated'))
 assert.throws(()=>advance(changed.b,n.d,['simulate']),/stale/)
 assert.ok(project(changed).days.every(d=>d.optimal===null))
})
test('pending receipt, exact statement match, duplicates and partial outcome',()=>{
 const n=start(0),pre=project(n)
 const pending=revise(n,'receipt',receipt)
 assert.throws(()=>revise(pending,'receipt',{...receipt,id:'bank_ni_040'}),/duplicate/)
 assert.equal(project(pending).s.hash,pre.s.hash)
 assert.throws(()=>edit(pending),/locked/)
 const paid=revise(pending,'reconcile',receipt),f=project(paid)
 assert.equal(f.accounts.find(a=>a.id===row.id).paid,2000000)
 assert.equal(f.days[39].actual,26000000)
 // The unpaid EGP 18,000 bill rolls to the next open day when as-of moves to D40.
 assert.equal(f.days[39].expected,300000)
 assert.equal(f.days[40].events.find(e=>e.economicId==='SUP-40').amountMinor,-1800000)
 assert.equal(f.days[40].expected,pre.days[40].expected+2000000)
 assert.equal(f.days[48].expected,pre.days[48].expected)
 assert.equal(paid.outcomes[0].verifiedBenefit,null)
 assert.throws(()=>revise(paid,'reconcile',receipt),/duplicate/)
 const bad=structuredClone(paid.b)
 bad.settlements.push({...bad.settlements[0]})
 assert.throws(()=>buildSnapshot(bad),/duplicate-settlement/)
 bad.settlements.pop()
 bad.settlements[0].evidenceIds=['EV-SYN']
 assert.throws(()=>buildSnapshot(bad),/unverified-settlement/)
 const iv=pre.s.interventions.find(x=>x.code==='A')
 const action={id:'a',businessId:n.b.id,interventionId:iv.id,status:'executed',type:'internal_approval',amountMinor:2500000}
 assert.equal(reconcile(action,n.b,undefined).status,'pending')
 assert.equal(reconcile(action,pending.b,iv).status,'pending')
 assert.equal(reconcile({...action,type:'customer_reminder'},paid.b,iv).status,'partial')
})
test('one tab replays validated commands, rejects stale writers and separates sessions',()=>{
 let raw=null
 const storage={getItem:()=>raw,setItem:(_,x)=>{raw=x}}
 const p=openProof(storage),old=openProof(storage)
 p.invoiceChange('edit',row,'ar')
 const u=openProof(storage)
 assert.equal(u.contract.source,row.source)
 assert.equal(u.contract.lang,'ar')
 assert.equal(p.contract.closing,u.contract.closing)
 assert.throws(()=>old.invoiceChange('edit',row,'en'),/stale/)
 u.invoiceChange('add',{...row,id:'AR-NEW',amount:'123.45',day:45},'ar')
 const newer=openProof(storage)
 assert.equal(newer.contract.closing,p.contract.closing+12345)
 assert.equal(newer.contract.district,10512345)
 assert.equal(openProof({getItem:()=>null}).contract.revision,1)
 raw=JSON.stringify({commands:[{op:'approve',row}],lang:'en'})
 assert.throws(()=>openProof(storage),/unsupported-command/)
})
