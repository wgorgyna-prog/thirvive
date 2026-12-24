import {useDecision,setDay} from '../../../src/decision.mjs'
import {LineChart} from '../ui/charts.tsx'
import {useStore} from '../state/store.ts'
export default function LabTimeline({fallback=false}:{fallback?:boolean}){
 const {result:r,day}=useDecision()
 const ar=useStore(s=>s.ui.lang)==='ar'
 if(!r)return null
 const series=[{id:'base',label:ar?'الأساس':'Baseline',values:r.baseline.path,color:'#9bacc7'},
 {id:'plan',label:ar?'الخطة':'Plan',values:r.plan.path,color:'#65dde6'},
 ...(r.stress?[{id:'stress',label:ar?'الضغط':'Stress',values:r.stress.path,color:'#ffc16a'}]:[])]
 return <div className="glass pointer-events-auto rounded-2xl p-3 text-xs">
  {fallback&&<div className="mb-5 text-lg font-bold">{ar?'مقارنة التدفقات النقدية · ١٣ أسبوعًا':'Cash path comparison · 13 weeks'}</div>}
  <div className="flex flex-wrap justify-between gap-2"><b>{r.dates[day-1]}</b>{series.map(s=><span key={s.id} style={{color:s.color}}>{s.label} · {(s.values[day-1]/100).toLocaleString(ar?'ar-EG':'en-GB')} EGP</span>)}</div>
  {fallback&&<LineChart series={series} reserve={r.reserve} marker={day-1} onPick={i=>setDay(i+1)} height={250}/>}
  <input className="mt-3 w-full accent-cyan" type="range" min={1} max={91} dir="ltr" value={day} aria-label={ar?'اليوم المشترك':'Shared day'} onChange={e=>setDay(+e.target.value)}/>
 </div>
}
