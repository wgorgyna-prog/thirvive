import {useDecision,selectPlan,solve,setDay,openLab,openOps} from '../../../../src/decision.mjs'
import {proof,switchTo} from '../../../../src/foundation.mjs'
import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef } from 'react'
import {drawChart} from '../../world/chartTexture'
import type { Alternative } from '../../core/missions'
import { useLabWorlds } from '../../state/lab'
import { useStore } from '../../state/store'
import { OutcomeBanner } from '../panels/Optimize'
import { egp } from '../format'
import { MISSION_KEY } from '../i18n'
import { useT } from '../kit'

export function LabOverlay({ mobile,fallback }: { mobile: boolean; fallback:boolean }) {
  const { t, lang } = useT()
  const w = useLabWorlds()
  const set = useStore((s) => s.set)
  const navigate = useStore((s) => s.navigate)
  const choose = useStore((s) => s.choosePlan)
  const openPanel = useStore((s) => s.openPanel)
  const left = useStore((s) => s.labLeft)
  const right = useStore((s) => s.labRight)
  const {result:r,settings,selected,error,busy,problem,decision}=useDecision()
  const chart=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    if(!w||!chart.current||!r)return
    drawChart(chart.current,{title:w.L.title+' / '+w.R.title,sub:r.dates[w.d-1]+' · EGP',
      series:[{values:w.L.eval.path,color:'#8ea7c8',dash:true},{values:w.R.eval.path,color:'#35CDA2'}],
      reserve:r.reserve,marker:w.d-1})
  },[w,r,fallback,mobile])
  const tr=(a:string,b:string)=>lang==='ar'?b:a
  const exact=(v:number)=>new Intl.NumberFormat(lang==='ar'?'ar-EG':'en-GB',{style:'currency',currency:'EGP'}).format(v/100)
  if (!w||!r) return <div className="pointer-events-auto glass absolute start-4 top-4 rounded-xl px-4 py-3 text-muted">{error?<button onClick={()=>solve()}>{tr('Retry verification','إعادة التحقق')}</button>:t('loadingSolver')}</div>
  const rows: [string, (x: Alternative) => string][] = [
    [`${t('day')} ${w.d}`, (x) => exact(x.eval.path[w.d-1])],
    [t('minCash'), (x) => exact(x.eval.minMinor)],
    [t('firstBreach'), (x) => (x.eval.firstBreachDay ? `${t('day')} ${x.eval.firstBreachDay}` : '—')],
    [t('remainingGap'), (x) => exact(x.eval.reserveGapMinor)],
    [tr('Ending','الرصيد الختامي'), (x) => exact(x.eval.endingMinor)],
    [t('cost'), (x) => exact(x.eval.costMinor)],
  ]
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col p-2.5 md:p-4">
      {fallback&&!mobile&&<div className="absolute start-[468px] end-6 top-[43%] -translate-y-1/2">
        <canvas ref={chart} width={1280} height={700} className="w-full rounded-xl" role="img" aria-label={w.L.title+' / '+w.R.title}/>
      </div>}
      <div className={`pointer-events-auto glass rounded-xl p-3 md:p-4 ${mobile ? '' : 'w-[420px]'} max-h-[59vh] overflow-y-auto`}>
        <div className="flex items-center gap-2">
          <button className="text-muted hover:text-white" aria-label={tr('Back to evidence','العودة إلى الأدلة')} onClick={()=>switchTo('universe',lang)}>
            <ArrowLeft size={17} className="rtl:rotate-180" />
          </button>
          <h2 className="text-[15px] font-semibold text-white">{t('parallelWorlds')}</h2>
        </div>
        <p className="mt-1 text-[11.5px] text-muted">
          {t(MISSION_KEY[w.type])} · {tr('Snapshot','اللقطة')} <span className="font-mono">{w.r.snapshot.hash.slice(0, 8)}</span> · {proof.contract.id} · v{r.revision} · {r.decisionId.slice(0,10)}
        </p>
        <div className="mt-3 space-y-2 text-xs" data-testid="decision" data-result={JSON.stringify(r)} data-selected={selected??''} data-day={w.d}>
          <p className="font-semibold text-cyan">{r.codes.join(' + ')||'—'} · {r.solver.mode} · {r.solver.status}</p>
          <p>{settings.delay?tr('Worst case','أسوأ حالة'):tr('Lowest cash','أدنى رصيد')} {exact(r.worst)} · {tr('Gap','الفجوة')} {exact(r.gap)}</p>
          <label className="block"><input data-testid="funding" type="checkbox" checked={settings.funding} onChange={e=>solve({...settings,funding:e.target.checked})}/> {tr('Include committed facility F','إدراج التسهيل المؤكد F')}</label>
          <label className="block"><input data-testid="delay" type="checkbox" checked={!!settings.delay} onChange={e=>{set({labLeft:'baseline',labRight:'recommended'});solve({...settings,delay:e.target.checked?7:0})}}/> {tr('Delay expected receipts by 7 days','تأخير التحصيلات المتوقعة ٧ أيام')}</label>
          <details><summary>{tr('Model and constraints','النموذج والقيود')}</summary>
            <p>{r.solver.engine} · {r.solver.strict} · {r.solver.stages.length} {tr('stages','مراحل')}</p>
            <p>{tr('Reserve','الاحتياطي')} {exact(r.reserve)} · {tr('Debt limit','حد الاقتراض')} {exact(r.debtLimit)}</p>
            <p>{r.eligible.join(' · ')}</p>
          </details>
          <button className="btn btn-ghost" onClick={()=>openLab('professional',lang)}>← THIRVIVE Professional</button>
          <button className="btn btn-ghost" onClick={()=>set({lang:lang==='ar'?'en':'ar'})}>{lang==='ar'?'English':'العربية'}</button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(['labLeft', 'labRight'] as const).map((k, i) => (
            <label key={k} className="text-[11px]">
              <span className="label">{tr('World','العالم')} {i ? 'B' : 'A'}</span>
              <select className="field mt-1 !py-1 text-[12px]" value={k === 'labLeft' ? left : right} onChange={(e) => set({ [k]: e.target.value } as never)}>
                {w.r.alternatives.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <table className="tbl mt-3">
          <thead>
            <tr>
              <th />
              <th className="text-end">A</th>
              <th className="text-end">B</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([l, f]) => (
              <tr key={l}>
                <td className="text-muted">{l}</td>
                <td className="num text-end">{f(w.L)}</td>
                <td className="num text-end text-white">{f(w.R)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[10.5px] text-faint">
          {w.R.note} {w.L.note}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn btn-primary" disabled={busy||!!selected||!r.ids.length} onClick={selectPlan}>{selected?tr('Selected for review','تم الاختيار للمراجعة'):tr('Select for review','اختيار للمراجعة')}</button>
          {decision&&<button className="btn btn-primary" onClick={()=>openOps('universe',lang)}>{tr('Action Depot','مركز الإجراءات')}</button>}
          {problem&&<p role="alert">{tr('Selection failed. Reload the current snapshot.','تعذر الاختيار. أعد تحميل اللقطة الحالية.')}</p>}
          <button className="btn btn-ghost" onClick={()=>solve()}>{tr('Re-run','إعادة الحل')}</button>
        </div>
      </div>
      {!mobile && (
        <div className="pointer-events-auto mt-3 w-[420px]">
          <OutcomeBanner r={{...w.r,plan:{...w.r.plan,reserveGapMinor:r.gap}} as any} />
        </div>
      )}
      <div className="flex-1" />
      <div className="pointer-events-auto glass rounded-xl px-4 py-3">
        <div className="flex items-center gap-3 text-[12px]">
          <span className="font-semibold text-white">{t('timeMachine')}</span>
          <span className="num text-cyan" data-day={w.d}>
            {t('day')} {w.d} / {w.H}
          </span>
          <span className="text-muted">{tr('Both worlds move together','يتحرك العالمان معًا')}</span>
        </div>
        <input dir="ltr" type="range" min={1} max={w.H} value={w.d} onChange={(e) => { const next=Number(e.target.value); setDay(next); set({day:next,playing:false}) }} className="mt-1 w-full accent-[#65DDE6]" aria-label="Shared day" />
      </div>
    </div>
  )
}
