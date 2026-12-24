import {randomBytes,createHash} from 'node:crypto'
import {initialize,transition,outcome} from './lifecycle.mjs'
import {openProof} from './foundation.mjs'
import {buildSnapshot} from './core/twin.ts'
import {scenario} from './optimizer.mjs'
import {isDeepStrictEqual} from 'node:util'

const digest=token=>createHash('sha256').update(token).digest('hex')
const pack=book=>{const {d,...rest}=book;return JSON.stringify({...rest,decisionId:d?.uid})}
const unpack=value=>{const {decisionId,...book}=typeof value==='string'?JSON.parse(value):value;book.d=book.decisions.find(d=>d.uid===decisionId)??null;return book}

export function neonWorkspace(sql,solve){
 let ready
 async function schema(){
  if(!ready)ready=sql`CREATE TABLE IF NOT EXISTS thirvive_workspaces (token_hash TEXT PRIMARY KEY, version INTEGER NOT NULL, ledger JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`
  await ready
 }
 return async function handle(token,input){
  await schema()
  if(!token&&input.op==='open'){
   if(!Array.isArray(input.commands)||input.commands.length>100)throw Error('commands')
   const book=initialize(openProof({getItem:()=>JSON.stringify({commands:input.commands,lang:'en'})}).book)
   const next=randomBytes(32).toString('hex')
   await sql`INSERT INTO thirvive_workspaces (token_hash,version,ledger) VALUES (${digest(next)},1,${pack(book)}::jsonb)`
   return {token:next,book,version:1,outcome:null}
  }
  const key=digest(token||'')
  const found=await sql`SELECT version,ledger FROM thirvive_workspaces WHERE token_hash=${key}`
  const row=found[0]
  if(!row)throw Error('permission')
  const version=Number(row.version),book=unpack(row.ledger)
  if(input.op!=='open'){
   if(version!==input.version)throw Error('stale')
   if(input.op==='solve'){
    if(input.hash!==buildSnapshot(book.b).hash||!isDeepStrictEqual(scenario(input.settings),book.settings))throw Error('stale')
    const result=await solve(book,book.settings)
    const current=await sql`SELECT version FROM thirvive_workspaces WHERE token_hash=${key}`
    if(Number(current[0]?.version)!==version)throw Error('stale')
    return result
   }
   const next=await transition(book,input,solve,['write','approve','simulate','reconcile'])
   const saved=await sql`UPDATE thirvive_workspaces SET ledger=${pack(next)}::jsonb,version=version+1,updated_at=now() WHERE token_hash=${key} AND version=${version} RETURNING version`
   if(!saved.length)throw Error('stale')
   return {book:next,version:Number(saved[0].version),outcome:outcome(next)}
  }
  return {book,version,outcome:outcome(book)}
 }
}
