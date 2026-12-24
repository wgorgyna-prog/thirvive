import {useSyncExternalStore} from 'react'
import {proof,switchTo} from './foundation.mjs'
import {buildHandoff,approveHandoff,validateHandoff,invalidateHandoff,executeHandoffDemo} from './handoff.mjs'
const key='thirvive:lab:2a'
const saved=JSON.parse(sessionStorage.getItem(key)||'{}')
const same=saved.hash===proof.contract.hash
const subs=new Set()
let revision=0
const initialHandoff=saved.handoff?(same?saved.handoff:invalidateHandoff(saved.handoff,proof.book)):null
let state={result:null,error:false,pending:false,day:same?saved.day:proof.contract.day,
 settings:same?saved.settings:{funding:false,delay:0},selected:same?saved.selected:null,
 handoff:same?initialHandoff:null,handoffValid:same&&initialHandoff?validateHandoff(initialHandoff,proof.book):null}
function set(patch){
 state={...state,...patch}
 const {day,settings,selected,handoff}=state
 sessionStorage.setItem(key,JSON.stringify({day,settings,selected,handoff,hash:proof.contract.hash}))
 for(const fn of subs)fn()
}
export const setDay=day=>{if(Number.isInteger(day)&&day>=1&&day<=91)set({day})}
export const selectPlan=()=>{
 if(!state.result)return
 try{
  const handoff=buildHandoff(proof.book,state.result)
  set({selected:state.result.decisionId,handoff,handoffValid:validateHandoff(handoff,proof.book)})
 }catch{set({error:true})}
}
export const approveSelected=(actor='owner',rights=[])=>{
 if(!state.handoff)return null
 const next=approveHandoff(state.handoff,proof.book,actor,rights)
 const handoffValid=validateHandoff(next,proof.book)
 set({handoff:next,handoffValid})
 return next
}
export const simulateSelected=(rights=[])=>{
 if(!state.handoff)return null
 const next=executeHandoffDemo(state.handoff,proof.book,rights)
 set({handoff:next,handoffValid:validateHandoff(next,proof.book)})
 return next
}
export const openLab=(experience,lang)=>switchTo(experience,lang,true)
export async function solve(settings=state.settings){
 const ticket=++revision
 const previous=state.selected
 const previousHandoff=state.handoff
 set({settings,result:null,pending:true,error:false,selected:null,handoff:null,handoffValid:null})
 try{
  const response=await fetch('/decision',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({commands:proof.commands,hash:proof.contract.hash,settings})})
  if(!response.ok)throw Error()
  const result=await response.json()
  if(ticket!==revision)return
  if(result.snapshotHash!==proof.contract.hash||!result.verified||result.options.funding!==settings.funding||result.options.delay!==settings.delay)throw Error()
  const keep=previous===result.decisionId&&previousHandoff&&previousHandoff.snapshotHash===proof.contract.hash
  const handoff=keep?previousHandoff:null
  const handoffValid=handoff?validateHandoff(handoff,proof.book):null
  set({result,pending:false,selected:keep?previous:null,handoff,handoffValid})
 }catch{if(ticket===revision)set({error:true,pending:false})}
}
const subscribe=fn=>{subs.add(fn);return ()=>subs.delete(fn)}
export function useDecision(){return useSyncExternalStore(subscribe,()=>state)}
if(location.pathname.endsWith('/lab'))void solve()
