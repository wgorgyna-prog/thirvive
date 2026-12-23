import { proof, switchTo } from '../../../src/foundation.mjs'
import {useState} from 'react'
import {Btn, Panel, Table, Note} from '../ui/kit.tsx'
import {useStore} from '../state/store.ts'
const {contract:c,book,view}=proof
type Draft={id:string,label:string,source:string,day:string,amount:string}
const empty:Draft={id:'',label:'',source:'',day:'',amount:''}
export default function InvoiceLedger(){
 const lang=useStore(s=>s.ui.lang)
 const t=(en:string,ar:string)=>lang==='ar'?ar:en
 const money=(v:number)=>new Intl.NumberFormat(lang==='ar'?'ar-EG':'en-GB',{style:'currency',currency:'EGP'}).format(v/100)
 const [adding,setAdding]=useState(false)
 const [draft,setDraft]=useState(empty)
 const [error,setError]=useState('')
 const dirty=Object.values(draft).some(Boolean)
 function leave(lab=false){
  if(dirty){setError(t('Save or cancel the draft before switching.','احفظ المسودة أو ألغها قبل التبديل.'));return}
  switchTo(lab?'professional':'universe',lang,lab)
 }
 async function save(){
  try{
   const row=adding?draft:{id:c.id,label:c.customer,day:c.day,amount:(c.amount/100).toFixed(2),source:draft.source}
   await proof.invoiceChange(adding?'add':'edit',{...row,kind:'invoice'},lang)
   location.reload()
  }catch(e){
   setError(String(e).includes('locked')?t('Settled invoices are locked.','الفواتير المسددة مقفلة.'):t('Could not save. Check the reference, unique ID, amount and day.','تعذر الحفظ. تحقق من المرجع والمعرّف الفريد والمبلغ واليوم.'))
  }
 }
 const fields:[keyof Draft,string][]=[['id',t('Invoice ID','رقم الفاتورة')],['label',t('Customer','العميل')],['amount',t('Amount in EGP','المبلغ بالجنيه')],['day',t('Due day (1–91)','يوم الاستحقاق (١–٩١)')],['source',t('Document reference','مرجع المستند')]]
 return <div className="grid gap-4 *:min-w-0 lg:grid-cols-[1.6fr_1fr]">
  <Panel kicker={t('Canonical events','الحركات المالية')} title={t('Customer invoices','فواتير العملاء')}>
   <Note>{t('Synthetic workspace · Invoices, Decision Lab and approvals.','بيانات تجريبية · الفواتير ومختبر القرار والموافقات.')}</Note>
   <Table caption="Invoices" head={[t('ID','المعرّف'),t('Customer','العميل'),t('Due','الاستحقاق'),t('Amount','المبلغ')]} rows={view.accounts.filter((x:any)=>x.kind==='invoice').map((x:any)=>[x.id,x.label,x.day,money(x.amount)])}/>
   <section data-testid="record" data-record={JSON.stringify(c)} className="my-3 space-y-2 rounded-xl border border-line bg-black/20 p-3 text-sm">
    <b className="text-cyan">{c.id} · {c.customer} · {money(c.amount)}</b>
    <p>{t('Outstanding','المتبقي')} · {money(c.outstanding)}</p>
    <p>{t('Evidence','الدليل')} · <bdi>{c.source}</bdi></p>
    <p>{c.date} · {t('Expected','المتوقع')} <bdi>{money(c.expected)}</bdi></p>
    <p>{t('Safety','مسار الأمان')} · <bdi>{money(c.safety)}</bdi></p>
    <p>{t('Customers due from this date','مستحقات العملاء من هذا التاريخ')} · {money(c.district)}</p>
    <p>{t('Week 13 close','رصيد نهاية الأسبوع ١٣')} · <strong>{money(c.closing)}</strong></p>
    <small className="block break-all text-mut">CORE · v{c.revision} · {c.hash}</small>
   </section>
   <div className="my-3 rounded-lg border border-amber-300/30 bg-amber-400/5 p-3 text-sm" data-testid="shortage">
    {view.expected.reserveGapMinor>0?<>{t('Expected reserve gap','فجوة الاحتياطي المتوقعة')} <strong className="text-amber-300">{money(view.expected.reserveGapMinor)}</strong> · {t('Day','اليوم')} {view.expected.minDay}</>:t('Expected path covers the reserve','المسار المتوقع يغطي الاحتياطي')}
   </div>
   <Btn variant="primary" onClick={()=>leave(true)}>{t('Decision Lab','مختبر القرار')}</Btn>
   <Btn onClick={()=>leave(false)} variant="soft">THIRVIVE Universe →</Btn>
  </Panel>
  <Panel kicker={adding?t('Add','إضافة'):c.id} title={adding?t('New invoice','فاتورة جديدة'):t('Attach evidence','إرفاق دليل')}>
   <form className="flex flex-col gap-3" onSubmit={e=>{e.preventDefault();save()}}>
    {fields.filter(([k])=>adding||k==='source').map(([k,label])=><label key={k} className="text-xs text-mut">{label}
     <input name={k} required value={draft[k]} maxLength={100} dir="auto" onChange={e=>setDraft({...draft,[k]:e.target.value})} className="mt-1 w-full rounded-lg border border-line bg-bg p-2.5 text-sm text-ink"/>
    </label>)}
    {error&&<div role="alert" className="text-critical">{error}</div>}
    <Btn type="submit" variant="primary">{t('Save invoice','حفظ الفاتورة')}</Btn>
    <Btn onClick={()=>{setError('');setDraft(empty);setAdding(!dirty&&!adding)}}>{dirty||adding?t('Cancel','إلغاء'):t('New invoice','فاتورة جديدة')}</Btn>
   </form>
  </Panel>
 </div>
}
