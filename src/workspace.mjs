import {DatabaseSync} from 'node:sqlite'
import {randomBytes,createHash} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import {initialize,transition,outcome} from './lifecycle.mjs'
import {openProof} from './foundation.mjs'
import {buildSnapshot} from './core/twin.ts'
import {scenario} from './optimizer.mjs'
import {isDeepStrictEqual} from 'node:util'

const digest=token=>createHash('sha256').update(token).digest('hex')
function pack(book){
 const {d,...rest}=book
 return JSON.stringify({...rest,decisionId:d?.uid})
}
function unpack(json){
 const {decisionId,...book}=JSON.parse(json)
 book.d=book.decisions.find(d=>d.uid===decisionId)??null
 return book
}
export function workspace(file,solve){
 if(file!==':memory:')mkdirSync(new URL('../artifacts/',import.meta.url),{recursive:true})
 const db=new DatabaseSync(file)
 db.exec('CREATE TABLE IF NOT EXISTS workspaces (token TEXT PRIMARY KEY, version INTEGER, ledger TEXT NOT NULL)')
 const insert=db.prepare('INSERT INTO workspaces VALUES (?,1,?)')
 const read=db.prepare('SELECT version, ledger FROM workspaces WHERE token=?')
 const save=db.prepare('UPDATE workspaces SET ledger=?,version=version+1 WHERE token=? AND version=?')
 return async function handle(token,input){
  if(!token&&input.op==='open'){
   if(!Array.isArray(input.commands)||input.commands.length>100)throw Error('commands')
   const book=initialize(openProof({getItem:()=>JSON.stringify({commands:input.commands,lang:'en'})}).book)
   token=randomBytes(32).toString('hex')
   insert.run(digest(token),pack(book))
   return {token,book,version:1,outcome:null}
  }
  const key=digest(token||''),row=read.get(key)
  if(!row)throw Error('permission')
  let book=unpack(row.ledger),version=row.version
  if(input.op!=='open'){
   if(version!==input.version)throw Error('stale')
   if(input.op==='solve'){
    if(input.hash!==buildSnapshot(book.b).hash||!isDeepStrictEqual(scenario(input.settings),book.settings))throw Error('stale')
    const result=await solve(book,book.settings)
    if(read.get(key).version!==version)throw Error('stale')
    return result
   }
   // The server issues an isolated synthetic owner capability. Never accept a client role.
   book=await transition(book,input,solve,['write','approve','simulate','reconcile'])
   if(!save.run(pack(book),key,version).changes)throw Error('stale')
   version++
  }
  return {book,version,outcome:outcome(book)}
 }
}
