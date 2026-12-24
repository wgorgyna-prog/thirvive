import {start, revise, project} from './book.mjs'

const key='thirvive:foundation:synthetic:1'
const preference='thirvive:preferred'
export const destinations={professional:'/professional/workspace/data',universe:'/universe/evidence'}

// Persist validated commands, never a browser-supplied snapshot, approval or permission.
export function openProof(storage) {
 const raw=storage.getItem(key)
 const data=raw===null?{commands:[],lang:'en'}:JSON.parse(raw)
 if(!Array.isArray(data.commands)||!['en','ar'].includes(data.lang))throw Error('invalid-session')
 let book=start(0)
 let id='AR-A-49'
 for(const cmd of data.commands){
  if(!['add','edit'].includes(cmd.op)||cmd.row.kind!=='invoice')throw Error('unsupported-command')
  book=revise(book,cmd.op,{rows:[cmd.row]})
  id=cmd.row.id.trim()
 }
 return present(book,id,data,storage,raw)
}
function present(book,id,data,storage,raw){
 const invoice=book.b.invoices.find(i=>i.id===id)
 book.ctx={...book.ctx,entity:id,date:invoice.dueDay,issue:'cash-pressure',horizon:91}
 const view=project(book)
 const day=view.at
 if(!day||day.day>view.s.coverageDays)throw Error('missing-coverage')
 const contract={business:book.b.id,revision:book.b.revision,hash:view.s.hash,id,
  customer:invoice.customer,amount:invoice.amountMinor,outstanding:view.s.outstanding[id],source:book.b.evidence.find(e=>e.id===invoice.evidenceIds.at(-1))?.label,
  date:day.date,day:day.day,expected:day.expected,safety:day.safety,closing:view.days.at(-1).expected,
  district:day.districts.cust.amount,lang:data.lang}
 function save(next){
  if(storage.getItem(key)!==raw)throw Error('stale')
  storage.setItem(key,JSON.stringify(next))
 }
 function invoiceChange(op,row,lang){
  const next={...data,lang,commands:[...data.commands,{op,row}]}
  openProof({getItem:()=>JSON.stringify(next)})
  save(next)
 }
 return {book,view,contract,commands:data.commands,invoiceChange,language:lang=>save({...data,lang})}
}
const tokenKey='thirvive:2b:access'
export async function rpc(input){
 const token=sessionStorage.getItem(tokenKey)
 const response=await fetch(input.op==='solve'?'/decision':'/workflow',{method:'POST',
  headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(input)})
 const answer=await response.json()
 if(!response.ok)throw Error(answer.error||'invalid')
 if(answer.token)sessionStorage.setItem(tokenKey,answer.token)
 return answer
}
async function connect(){
 const data=JSON.parse(sessionStorage.getItem(key)||'{"lang":"en","commands":[]}')
 const {book,version,outcome}=await rpc({op:'open',commands:data.commands})
 const initial=present(book,book.ctx.entity||'AR-A-49',data,sessionStorage,null)
 function language(lang){sessionStorage.setItem(key,JSON.stringify({commands:[],lang}))}
 return {...initial,version,outcome,language,invoiceChange:async(op,row,lang)=>{
  await rpc({op,row,version,hash:initial.contract.hash})
  language(lang)
 }}
}
export const proof=typeof window==='undefined'?null:await connect()
export function operations(name,lang,tab='actions'){
 proof.language(lang)
 localStorage.setItem(preference,name)
 location.assign(name==='professional'?'/professional/ops/'+tab:'/universe/'+(tab==='outcomes'?'outcomes':'actions'))
}
export function switchTo(name,lang,lab=false){
 proof.language(lang)
 try{localStorage.setItem(preference,name)}catch{/* storage preference is optional */}
 location.assign(lab?'/'+name+'/lab':destinations[name])
}
if(typeof window!=='undefined')addEventListener('pageshow',event=>{
 if(event.persisted)location.reload()
})
