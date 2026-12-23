import {workspace} from './src/workspace.mjs'
import {Worker} from 'node:worker_threads'
import {randomUUID} from 'node:crypto'
import {openProof} from './src/foundation.mjs'
import {scenario} from './src/optimizer.mjs'

let worker
const cache=new Map()
function execute(book,options){
 // Only one Node worker owns HiGHS. Requests for the same canonical input share a result.
 if(!worker){
  const current=new Worker(new URL('./src/solve-worker.mjs',import.meta.url))
  worker=current
  current.on('error',()=>{if(worker===current)worker=null})
  current.unref()
 }
 const current=worker,token=randomUUID()
 return new Promise((resolve,reject)=>{
  const finish=()=>{clearTimeout(timer);current.off('message',receive);current.off('exit',failed)}
  const failed=()=>{finish();reject(Error('solver unavailable'))}
  const timer=setTimeout(()=>{failed();current.terminate();if(worker===current)worker=null},20000)
  function receive(msg){
   if(msg.token!==token)return
   finish()
   if(!msg.result)reject(Error('unverified decision'))
   else resolve({...msg.result,run:token})
  }
  current.on('message',receive)
  current.on('exit',failed)
  current.postMessage({book,options,token})
 })
}
function verified(book,opts){
 const key=JSON.stringify([book.b,opts])
 if(!cache.has(key)){
  if(cache.size>=32)cache.delete(cache.keys().next().value)
  const result=execute({b:book.b},opts)
  cache.set(key,result)
  result.catch(()=>cache.delete(key))
 }
 return cache.get(key)
}
const govern=workspace(import.meta.main?new URL('./artifacts/phase2b.sqlite',import.meta.url):':memory:',verified)
async function decide(req,res){
 res.setHeader('Content-Type','application/json')
 if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='application/json')return res.writeHead(403).end()
 try{
  let raw=''
  req.setEncoding('utf8')
  for await(const chunk of req){raw+=chunk;if(raw.length>65536)throw Error('large request')}
  const inputData=JSON.parse(raw)
  const token=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  if(req.url==='/workflow'||req.headers.authorization){
   if(req.headers.authorization&&!token)throw Error('permission')
   if(req.url!=='/workflow'&&inputData.op!=='solve')throw Error('unsupported')
   const answer=await govern(token,inputData)
   return res.end(JSON.stringify(answer))
  }
  const {commands,hash,settings}=inputData
  if(!Array.isArray(commands)||commands.length>100)throw Error('invalid commands')
  const input=JSON.stringify({commands,lang:'en'})
  const proof=openProof({getItem:()=>input})
  if(hash!==proof.contract.hash)return res.writeHead(409).end()
  res.end(JSON.stringify(await verified(proof.book,scenario(settings))))
 }catch(e){
  const code=['stale','duplicate','unmatched','overpayment','locked','permission','payload','approval','unchanged','date','already-selected','simulation-required'].includes(e.message)?e.message:'invalid'
  res.writeHead(code==='permission'?403:code==='stale'?409:422).end(JSON.stringify({error:code}))
 }
}
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
const routes={'/professional/ops/actions':'professional','/professional/ops/outcomes':'professional','/professional/ops/register':'professional','/universe/actions':'universe','/universe/outcomes':'universe','/professional/lab':'professional','/universe/lab':'universe','/professional/workspace/data':'professional','/universe/evidence':'universe'}
const mimes={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'}
export const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; connect-src 'self'; font-src 'self' data:; style-src 'self' 'unsafe-inline'")
 const url=new URL(req.url,'http://localhost').pathname
 if(!req.headers.host?.match(/^(localhost|127\.0\.0\.1)(:\d+)?$/)){res.writeHead(403).end();return}
 if(url==='/decision'||url==='/workflow')return decide(req,res)
 if(req.method!=='GET')return res.writeHead(405).end()
 if(url==='/'){
  res.setHeader('Content-Type',mimes['.html'])
  return res.end(`<!doctype html><title>THIRVIVE</title><script>let path='/professional/workspace/data';try{if(localStorage.getItem('thirvive:preferred')==='universe') path='/universe/evidence'}catch{}location.replace(path)</script>`)
 }
 const file=routes[url]?routes[url]+'/index.html':/^\/(professional|universe)\/assets\/[\w.-]+$/.test(url)?url.slice(1):null
 if(file&&mimes[extname(file)])try{
  const bytes=await readFile(new URL('./dist/'+file,import.meta.url))
  res.setHeader('Content-Type',mimes[extname(file)])
  res.end(bytes);return
 }catch{}
 res.writeHead(404).end()
})
if(import.meta.main)server.listen(4187,'127.0.0.1',()=>console.log('http://127.0.0.1:4187/'))
