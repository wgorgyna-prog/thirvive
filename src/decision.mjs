import {useSyncExternalStore} from 'react'
import {proof,switchTo,rpc,operations} from './foundation.mjs'
const key='thirvive:lab:2a'
const saved=JSON.parse(sessionStorage.getItem(key)||'{}')
const subs=new Set()
let revision=0
const book=proof.book
const day=Number.isInteger(saved.day)&&saved.day>=1&&saved.day<=91?saved.day:proof.contract.day
let state={result:null,error:false,pending:false,day,settings:book.settings,selected:null,
 version:proof.version,decision:book.d,problem:'',busy:false}
function set(patch){
 state={...state,...patch}
 sessionStorage.setItem(key,JSON.stringify({day:state.day,hash:proof.contract.hash}))
 for(const fn of subs)fn()
}
export const setDay=day=>{if(Number.isInteger(day)&&day>=1&&day<=91)set({day})}
const send=(op,data={})=>rpc({...data,op,version:state.version,hash:proof.contract.hash})
export async function command(op,data={},lang=proof.contract.lang){
 if(state.busy)return
 set({busy:true,problem:''})
 const {decision:d,result:r}=state
 try{
  if(op==='select')data={id:r.decisionId,scenarioId:r.scenarioId}
  if(op==='approve'||op==='simulate')data={id:d.uid,scenarioId:d.scenarioId,actions:d.actions}
  const answer=await send(op,data)
  if(op==='select'){
   set({decision:answer.book.d,version:answer.version,selected:answer.book.d.uid,busy:false})
  }else{
   proof.language(lang)
   location.reload()
  }
 }catch(e){set({busy:false,problem:e.message})}
}
export const selectPlan=()=>command('select')
export const openLab=(experience,lang)=>switchTo(experience,lang,true)
export const openOps=(experience,lang,tab)=>operations(experience,lang,tab)
export async function solve(settings=state.settings){
 if(state.busy)return
 const ticket=++revision
 const changed=state.settings.delay!==settings.delay||state.settings.funding!==settings.funding
 set({result:null,pending:true,error:false,selected:null,problem:''})
 try{
  if(changed){
   const update=await send('scenario',{settings})
   set({version:update.version,decision:update.book.d,settings:update.book.settings})
  }
  const result=await send('solve',{settings})
  if(ticket!==revision)return
  if(result.snapshotHash!==proof.contract.hash||!result.verified||result.options.funding!==settings.funding||result.options.delay!==settings.delay)throw Error('stale')
  const d=state.decision
  set({result,pending:false,selected:d?.uid===result.decisionId&&d.state!=='invalidated'?d.uid:null})
 }catch(e){if(ticket===revision)set({error:true,pending:false,problem:e.message})}
}
const subscribe=fn=>{subs.add(fn);return ()=>subs.delete(fn)}
export function useDecision(){return useSyncExternalStore(subscribe,()=>state)}
if(location.pathname.endsWith('/lab')||location.pathname.includes('/ops/')||/\/(actions|outcomes)$/.test(location.pathname))void solve()
