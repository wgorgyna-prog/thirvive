import {useReview} from '../../../src/review.mjs'
import {useNarr} from '../i18n.ts'
import {useParams} from 'react-router'
import {Btn,KV,Note,Panel,Pill,Table} from '../ui/kit.tsx'

export default function OpsPage(){
 const n=useNarr(),{panel='actions'}=useParams(),v=useReview(n('Arabic')==='العربية'?'ar':'en')
 if(!v.r)return <Panel title={n('Decision Operations')}>Loading shared financial decision…</Panel>
 const {tr,money,marks,rows,day,setDay,busy,problemText,status,label,primary,canAct,submit,send,switchOps,lab,invoice,view,outcome,evidence}=v
 return <div data-testid="governance" data-state={JSON.stringify(marks)} className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-[1.35fr_1fr]">
  <Panel title={panel==='outcomes'?tr('Outcomes','النتائج'):tr('Decision Operations · Action Depot','إدارة القرارات · مستودع الإجراءات')}>
   <div className="flex flex-wrap gap-2"><Pill>{status}</Pill><span className="font-mono text-xs">{marks.decision||tr('No decision','لا يوجد قرار')}</span><span className="text-xs">{tr('Scenario','السيناريو')} {marks.scenario}</span></div>
   <div className="mt-3 flex flex-wrap gap-2"><Btn onClick={()=>lab('professional')}>{tr('Reoptimize in Decision Lab','أعد التحسين في مختبر القرار')}</Btn><Btn onClick={()=>switchOps('universe','actions')}>{tr('THIRVIVE Universe →','THIRVIVE Universe ←')}</Btn><Btn disabled={!canAct||busy} onClick={primary}>{label}</Btn></div>
   {problemText&&<p role="alert" className="mt-2 text-critical">{problemText}</p>}
   <h3 className="mt-4">{tr('Financial paths · day','المسارات المالية · اليوم')} {day}</h3><input aria-label="Shared day" type="range" min="1" max="91" value={day} onChange={e=>setDay(Number(e.target.value))}/>
   <Table rows={rows.map(([name,val,min,end])=>[name,val,`${tr('Minimum','الحد الأدنى')} ${min}`,`${tr('Horizon end','نهاية الأفق')} ${end}`])}/>
   <h3 className="mt-4">{tr('Approved action payload','تفاصيل الإجراء المعتمد')}</h3>
   {v.d?.actions?.map(a=><div key={a.id} className="mt-2 rounded-lg border border-white/10 p-3 text-xs"><b>{a.code} · {a.subject}</b><p>{a.recipient} · {a.channel} · {money(a.amountMinor)} · {tr('day','اليوم')} {a.targetDate}</p><p>{a.disclosure}</p><p className="break-all font-mono">{a.payloadHash}</p><p>{tr('Synthetic simulation only. No external payment is sent.','محاكاة اصطناعية فقط. لا يتم إرسال دفعة خارجية.')}</p></div>)}
   <Note>{tr('Approval and simulation do not count as verified financial achievement.','الاعتماد والمحاكاة لا يُعدّان إنجازاً مالياً موثقاً.')}</Note>
  </Panel>
  <Panel title={tr('Synthetic receipt and reconciliation','إيصال اصطناعي ومطابقة')}>
   <KV label={tr('Invoice outstanding','المستحق على الفاتورة')} value={money(view.s.outstanding[invoice.id])}/><KV label={tr('Actual cash','النقد الفعلي')} value={money(marks.actual)}/><KV label={tr('Verified settlement','التسوية الموثقة')} value={money(v.verified)}/><KV label={tr('Evidence','الدليل')} value={evidence}/><KV label={tr('Verified benefit','الأثر الموثق')} value={outcome?.verifiedBenefit==null?tr('Not independently established','لم يُثبت بشكل مستقل'):money(outcome.verifiedBenefit)}/>
   <form className="mt-3 grid gap-2" onSubmit={e=>submit(e,'receipt')}><input className="field" name="id" defaultValue="BANK-NI-040" aria-label="Receipt identifier"/><input className="field" name="day" type="number" defaultValue="40" aria-label="Settlement day"/><input className="field" name="amount" type="number" defaultValue="20000" aria-label="Settlement amount"/><Btn type="submit">{tr('Record synthetic receipt','تسجيل إيصال اصطناعي')}</Btn></form>
   <Btn onClick={()=>send('reconcile',{id:'BANK-NI-040'})}>{tr('Match bank statement','مطابقة كشف البنك')}</Btn>
   <form className="mt-4 flex gap-2" onSubmit={e=>submit(e,'reserve')}><input className="field" name="reserve" type="number" defaultValue={String(view.s.reserve/100)} aria-label="Reserve assumption"/><Btn type="submit">{tr('Update reserve','تحديث الاحتياطي')}</Btn></form>
  </Panel>
 </div>
}
