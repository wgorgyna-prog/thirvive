import assert from 'node:assert/strict'
import test from 'node:test'
import highs from 'highs'
import {readFileSync} from 'node:fs'
import {fixtureToState} from '../professional/src/core/fixture.ts'
import {buildProblem,createHighsSolver,solveLex} from '../professional/src/core/solver/milp.ts'
import {addDays} from '../professional/src/core/util.ts'
const solver=createHighsSolver(await highs())
const fixture=JSON.parse(readFileSync('professional/reference/Financial_Tests/protect_your_cash_fixture.json','utf8'))
function solve(robust,cap,actions=1){
 const s=fixtureToState(fixture)
 const date=d=>addDays(s.business.asOf,d)
 s.business.openingMinor=10000
 Object.assign(s.policy,{reserveMinor:3000,debtLimitMinor:cap*100,maxActionsPerPlan:actions,effortCapacityHours:2})
 const event=(id,day,direction,amountMinor)=>({...s.events[0],id,dueDate:date(day),direction,amountMinor,certainty:'committed',cancelled:false})
 s.events=[event('expense',4,'out',9000),event('receipt',7,'in',15000)]
 const option={key:'draw',label:'Credit line',lines:[],continuous:{maxMinor:5000,rate:0.1,drawDate:date(2),repaymentDate:date(10),feeMinor:500}}
 const line={id:'line',code:'L',eligibility:'eligible',effortHours:1,disruption:0,conflictsWith:[],dependsOn:[],options:[option]}
 const stress={id:'early',label:'Earlier and higher expense',transform:l=>l.eventId==='expense'?{...l,day:3,amountMinor:-9500}:l}
 const p=buildProblem(s,[line],[],{mode:'expected',objective:'reserve_protection',horizonDays:10,robust:robust?[stress]:[]})
 if(robust)assert.ok(p.rowDays.includes(3))
 return solveLex(solver,p,'strict')
}
// Independent enumeration in piastres. No reuse of CORE path, LP rows or coefficients.
function cash(q,stress){
 let v=10000
 return Array.from({length:10},(_,i)=>{
  if(i===1&&q)v+=100*q-500
  if(i===(stress?2:3))v-=stress?9500:9000
  if(i===6)v+=15000
  if(i===9)v-=110*q
  return v
 })
}
for(const robust of [false,true])test('independent variable funding, robust='+robust,()=>{
 const scenarios=robust?[false,true]:[false]
 const choices=Array.from({length:51},(_,q)=>q).filter(q=>scenarios.every(s=>Math.min(...cash(q,s))>=3000))
 const r=solve(robust,50)
 assert.equal(r.status,'OPTIMAL')
 assert.equal(r.selection.length,1)
 assert.equal(r.selection[0].amountMinor,choices[0]*100)
 assert.equal(r.values.cost,5+0.1*choices[0])
 for(const s of scenarios)assert.ok(cash(r.selection[0].amountMinor/100,s).every(x=>x>=3000))
})
test('robust draw obeys zero, binding debt cap and action cap',()=>{
 for(const cap of [0,29])assert.equal(solve(true,cap).status,'INFEASIBLE')
 assert.equal(solve(true,30,0).status,'INFEASIBLE')
 assert.equal(solve(true,30).selection[0].amountMinor,3000)
})
