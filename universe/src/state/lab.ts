import {useDecision} from '../../../src/decision.mjs'
import { useMemo } from 'react'
import type { Alternative } from '../core/missions'

import { useStore } from './store'

/** Both Parallel Worlds come from the SAME mission result (same snapshot) and share the store day + one camera. */
export function useLabWorlds() {
  const type='protect' as const
  const {result,day}=useDecision()
  const ar=useStore(s=>s.lang)==='ar'
  const r=useMemo(()=>{
   if(!result)return null
   const option=(id:string,title:string,ev:any)=>({id,title,eval:ev,codes:ev.codes,ids:ev.ids,note:''})
   return {...result,snapshot:{hash:result.snapshotHash,coverageDays:91,opening:result.opening,policy:{reserveMinor:result.reserve}},
    strict:{status:result.solver.strict},diagnostic:result.gap?{status:result.solver.status}:null,
    spec:{successCondition:ar?'حماية الاحتياطي في كل يوم':'Keep daily cash above the reserve'},
    alternatives:[option('baseline',ar?'الأساس':'Baseline',result.baseline),option('recommended',ar?'الخطة':'Recommended',result.plan),
     ...(result.stress?[option('stress',ar?'خطة الضغط':'Stress plan',result.stress),option('stressBase',ar?'الأساس تحت الضغط':'Stress baseline',result.stressBase)]:[])]}
  },[result,ar])
  const left = useStore((s) => s.labLeft)
  const right = useStore((s) => s.labRight)

  return useMemo(() => {
    if (!r || !r.alternatives.length) return null
    const pick = (id: string): Alternative => r.alternatives.find((a) => a.id === id) ?? r.alternatives[0]
    const L = pick(left)
    const R = pick(right === left ? (left === 'recommended' ? 'baseline' : 'recommended') : right)
    const H = r.snapshot.coverageDays
    const d = Math.max(1, Math.min(H, day))
    const scaleMax = Math.max(r.snapshot.opening, ...L.eval.path, ...R.eval.path, r.snapshot.policy.reserveMinor * 2, 1)
    return { r, L, R, d, H, scaleMax, type }
  }, [r, left, right, day, type])
}
