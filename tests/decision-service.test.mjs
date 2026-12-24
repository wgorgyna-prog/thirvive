import assert from 'node:assert/strict'
import test from 'node:test'
import {once} from 'node:events'
import {server} from '../serve.mjs'
import {openProof} from '../src/foundation.mjs'

test('only an accepted local command history and current hash can select a solve',async t=>{
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 const post=(body,from=origin)=>fetch(origin+'/decision',{method:'POST',body:JSON.stringify(body),headers:{Origin:from,'Content-Type':'application/json'}})
 const {contract}=openProof({getItem:()=>null})
 const input={hash:contract.hash,commands:[],settings:{funding:false,delay:0}}
 assert.equal((await post(input,'https://example.invalid')).status,403)
 assert.equal((await post({...input,hash:'stale'})).status,409)
 assert.equal((await post({...input,commands:[{op:'approve',row:{}}]})).status,422)
 assert.equal((await post({...input,settings:{...input.settings,limit:10000}})).status,422)
 const [p,u]=await Promise.all([post(input),post(input)])
 assert.equal(p.status,200)
 const result=await p.json()
 assert.equal(result.snapshotHash,input.hash)
 assert.deepEqual(await u.json(),result)
})
