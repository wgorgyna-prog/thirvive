import {neon} from '@neondatabase/serverless'
import {Worker} from 'node:worker_threads'
import {randomUUID} from 'node:crypto'
import {openProof} from './foundation.mjs'
import {scenario} from './optimizer.mjs'
import {neonWorkspace} from './workspace-neon.mjs'

let worker
const cache=new Map()
function execute(book,options){
 if(!worker){const current=new Worker(new URL('./solve-worker.mjs',import.meta.url));worker=current;current.on('error',()=>{if(worker===current)worker=null});current.unref()}
 const current=worker,token=randomUUID()
 return new Promise((resolve,reject)=>{
  const finish=()=>{clearTimeout(timer);current.off('message',receive);current.off('exit',failed)}
  const failed=()=>{finish();reject(Error('solver unavailable'))}
  const timer=setTimeout(()=>{failed();current.terminate();if(worker===current)worker=null},20000)
  function receive(msg){if(msg.token!==token)return;finish();if(!msg.result)reject(Error('unverified decision'));else resolve({...msg.result,run:token})}
  current.on('message',receive);current.on('exit',failed);current.postMessage({book,options,token})
 })
}
function verified(book,opts){
 const key=JSON.stringify([book.b,opts])
 if(!cache.has(key)){if(cache.size>=32)cache.delete(cache.keys().next().value);const result=execute({b:book.b},opts);cache.set(key,result);result.catch(()=>cache.delete(key))}
 return cache.get(key)
}
const databaseUrl=process.env.DATABASE_URL
if(!databaseUrl)throw Error('DATABASE_URL is required')
const govern=neonWorkspace(neon(databaseUrl),verified)

export default async function handler(req,res){
 res.setHeader('Content-Type','application/json')
 res.setHeader('Cache-Control','no-store')
 const host=req.headers['x-forwarded-host']||req.headers.host
 const proto=req.headers['x-forwarded-proto']||'https'
 if(req.method!=='POST'||req.headers.origin!==`${proto}://${host}`||req.headers['content-type']!=='application/json')return res.writeHead(403).end()
 try{
  let raw='';req.setEncoding('utf8')
  for await(const chunk of req){raw+=chunk;if(raw.length>65536)throw Error('large request')}
  const data=JSON.parse(raw),token=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  if(data.op!=='solve'||token){if(req.headers.authorization&&!token)throw Error('permission');return res.end(JSON.stringify(await govern(token,data)))}
  if(!Array.isArray(data.commands)||data.commands.length>100)throw Error('invalid')
  const proof=openProof({getItem:()=>JSON.stringify({commands:data.commands,lang:'en'})})
  if(data.hash!==proof.contract.hash)return res.writeHead(409).end()
  return res.end(JSON.stringify(await verified(proof.book,scenario(data.settings))))
 }catch(e){
  const code=['stale','duplicate','unmatched','overpayment','locked','permission','payload','approval','unchanged','date','already-selected','simulation-required'].includes(e.message)?e.message:'invalid'
  return res.writeHead(code==='permission'?403:code==='stale'?409:422).end(JSON.stringify({error:code}))
 }
}
