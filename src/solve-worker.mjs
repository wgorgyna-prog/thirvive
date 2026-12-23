import {parentPort} from 'node:worker_threads'
import highs from 'highs'
import {createHighsSolver} from '../professional/src/core/solver/milp.ts'
import {optimize} from './optimizer.mjs'
const solver=createHighsSolver(await highs())
parentPort.on('message',({book,options,token})=>{
 try{parentPort.postMessage({token,result:optimize(book,options,solver)})}
 catch{parentPort.postMessage({token})}
})
