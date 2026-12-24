import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {server} from '../serve.mjs'
import {project,start} from '../src/book.mjs'
import {initialize,transition} from '../src/lifecycle.mjs'
import {buildSnapshot} from '../src/core/twin.ts'
test('owner permission is server assigned',async()=>{
 const b=initialize(start(0))
 await assert.rejects(transition(b,{op:'reserve',hash:buildSnapshot(b.b).hash,amount:'1',role:'owner'},null,[]),/permission/)
})
test('versioned lifecycle and independent statement reconciliation',async t=>{
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 let token,version,book,outcome
 async function send(op,args={},error=null){
  const input={op,version,hash:book&&buildSnapshot(book.b).hash,...args}
  const response=await fetch(origin+'/workflow',{method:'POST',headers:{origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(input)})
  const data=await response.json()
  if(error){assert.equal(data.error,error,op+' '+JSON.stringify(data).slice(0,65));return}
  assert.equal(response.status,200,op+' '+data.error)
  if(data.book){token=data.token||token;({version,book,outcome}=data)}
  return data
 }
 const solve=()=>send('solve',{settings:book.settings})
 const binding=d=>({id:d.uid,scenarioId:d.scenarioId,actions:d.actions})
 const select=r=>send('select',{id:r.decisionId,scenarioId:r.scenarioId})
 await send('open',{commands:[]})
 const owner=token;token='0'.repeat(64)
 await send('open',{},'permission')
 token=owner
 await send('scenario',{settings:{delay:7,funding:true}})
 const result=await solve()
 await select(result)
 assert.equal(book.d.uid,result.decisionId)
 assert.equal(book.d.actions.find(a=>a.code==='F').targetDate,result.dates[39])
 const review=binding(book.d)
 await send('simulate',review,'stale')
 await send('approve',{...review,scenarioId:'old'},'stale')
 await send('approve',{...review,version:version-1},'stale')
 for(const field of ['recipient','amountMinor','body','targetDate','interventionId','payloadHash']){
  const fake=structuredClone(review);fake.actions[0][field]='wrong'
  await send('approve',fake,'payload')
 }
 await send('approve',review)
 assert.equal(book.d.state,'approved')
 assert.equal(outcome,null)
 await send('simulate',binding(book.d))
 assert.equal(outcome.status,'pending')
 assert.equal(outcome.verifiedMinor,0)
 assert.deepEqual(project(book).expected.path,result.baseline.path)
 await send('simulate',binding(book.d),'stale')
 await send('receipt',{id:'USER-CLAIM',amount:'20000',day:40})
 await send('reconcile',{id:'USER-CLAIM'},'unmatched')
 await send('withdraw',{id:'USER-CLAIM'})
 const partial={id:'BANK-NI-040',amount:'20000',day:40}
 await send('receipt',partial)
 assert.equal(outcome.status,'pending')
 assert.equal(book.b.settlements.length,0)
 await send('reconcile',{id:partial.id})
 assert.equal(outcome.status,'partial')
 assert.equal(outcome.verifiedBenefit,null)
 assert.equal(outcome.remainingMinor,500000)
 assert.equal(project(book).days[39].actual,26000000)
 assert.equal(project(book).days[40].expected,-1500000)
 assert.equal(project(book).days[48].expected,7000000)
 assert.deepEqual(outcome.evidence,['STMT-040-01'])
 await send('receipt',partial,'duplicate')
 await send('receipt',{...partial,id:'bank_ni_040'},'duplicate')
 await send('reconcile',{id:partial.id},'duplicate')
 await send('receipt',{id:'MORE',amount:'5000.01',day:49},'overpayment')
 await send('open')
 assert.equal(book.b.settlements.length,1)
 const next=await solve()
 assert.notEqual(next.decisionId,result.decisionId)
 assert.deepEqual(next.codes,['B'])
 assert.equal(next.plan.path[40],300000)
 assert.deepEqual(next.plan.path.slice(0,40),next.baseline.path.slice(0,40))
 await select(next)
 await send('approve',binding(book.d))
 const old=binding(book.d)
 await send('reserve',{amount:'32000'})
 assert.equal(book.d.state,'invalidated')
 assert.ok(book.d.actions.every(a=>!a.approval))
 await send('simulate',old,'stale')
 assert.equal(outcome.status,'partial')
 const again=await solve()
 await select(again)
 await send('approve',binding(book.d))
 await send('scenario',{settings:{delay:0,funding:false}})
 assert.equal(book.d.state,'invalidated')
 await send('receipt',{id:'BANK-NI-049',day:49,amount:'5000'})
 await send('reconcile',{id:'BANK-NI-049'})
 assert.equal(outcome.status,'verified')
 assert.equal(outcome.verifiedMinor,2500000)
 assert.equal(outcome.verifiedBenefit,null)
 assert.equal(outcome.remainingMinor,0)
 assert.equal((await solve()).ids.length,0)
})
