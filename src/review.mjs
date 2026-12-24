import {proof,operations,switchTo} from './foundation.mjs'
import {useDecision,command,selectPlan,setDay} from './decision.mjs'
export function useReview(lang){
 const state=useDecision()
 const {result:r,decision:d,selected,day,busy,problem}=state
 const {book,view,outcome}=proof
 const tr=(en,ar)=>lang==='ar'?ar:en
 const amount=new Intl.NumberFormat(lang==='ar'?'ar-EG':'en-GB',{style:'currency',currency:'EGP'})
 const money=n=>Number.isSafeInteger(n)?amount.format(n/100):tr('Not modeled','غير محسوب')
 const approved=d?.state==='approved'&&!!selected
 const review=d?.state==='review'&&!!selected
 const invalid=d?.state==='invalidated'||(d&&d.hash!==view.s.hash&&d.state!=='simulated')
 const status=invalid?tr('Invalidated','أُبطلت الموافقة'):approved?tr('Approved','معتمد'):review?tr('Awaiting approval','بانتظار الاعتماد'):d?.state==='simulated'?tr('Simulated','تمت المحاكاة'):tr('No current approval','لا توجد موافقة سارية')
 const origin=book.decisions[0]
 const paths=r?[
  [tr('Baseline · original forecast','الأساس · التوقع الأصلي'),origin?.before??r.baseline],
  [tr('Expected · current ledger','المتوقع · السجل الحالي'),r.baseline],
  [tr('Recommended · modeled','المقترح · محاكاة'),r.plan],
  [tr('Worst case · 7-day delay','أسوأ حالة · تأخير ٧ أيام'),r.stress]
 ]:[]
 const invoice=view.accounts.find(x=>x.id==='AR-A-49')
 const pending=book.receipts.filter(x=>!book.outcomes.some(o=>o.id===x.id))
 const receipts=book.outcomes.filter(x=>x.target===invoice.id)
 const errors={
  duplicate:tr('Duplicate receipt rejected. Cash is unchanged.','رُفض الإيصال المكرر. لم يتغير النقد.'),
  unmatched:tr('No matching bank statement. Cash is unchanged.','لا توجد مطابقة في كشف البنك. لم يتغير النقد.'),
  overpayment:tr('Amount exceeds the outstanding balance.','المبلغ يتجاوز الرصيد المستحق.'),
  stale:tr('This decision changed. Reload before continuing.','تغير القرار. أعد التحميل قبل المتابعة.'),
  permission:tr('Not authorized.','غير مصرح لك.'),unchanged:tr('Enter a different reserve.','أدخل احتياطياً مختلفاً.')
 }
 const problemText=problem&&(errors[problem]||tr('Request rejected. Check the inputs and current decision.','رُفض الطلب. راجع البيانات والقرار الحالي.'))
 const evidence=outcome?.evidence.join(' · ')||'—'
 const verified=outcome?.verifiedMinor??0
 const marks=r?{business:book.b.id,hash:r.snapshotHash,decision:d?.uid,scenario:r.scenarioId,run:r.run,day,actions:d?.actions,
  state:d?.state,review,approved,invalid,ids:r.ids,expected:r.baseline.path[day-1],plan:r.plan.path[day-1],low:r.worst,
  gap:r.gap,paths:paths.map(([,p])=>p?.path[day-1]??null),outstanding:view.s.outstanding[invoice.id],evidence,verified,
  benefit:outcome?.verifiedBenefit??null,actual:view.at&&book.b.asOfDay?view.days[book.b.asOfDay-1].actual:null}:null
 const rows=paths.map(([name,p])=>[name,money(p?.path[day-1]),money(p?.minMinor),money(p?.endingMinor)])
 const send=(op,data={})=>command(op,data,lang)
 const submit=(e,op)=>{
  e.preventDefault()
  const payload=Object.fromEntries(new FormData(e.currentTarget))
  return send(op,payload)
 }
 const label=approved?tr('Simulate execution','محاكاة التنفيذ'):review?tr('Approve decision','اعتماد القرار'):tr('Review updated plan','مراجعة الخطة المحدثة')
 const primary=()=>review?send('approve'):approved?send('simulate'):selectPlan()
 return {...state,d,r,marks,rows,paths,review,approved,invalid,book,view,verified,invoice,receipts,pending,outcome,
  status,tr,money,send,submit,primary,label,problemText,evidence,setDay,
  canAct:!busy&&r?.ids.length>0&&(!selected||review||approved),switchOps:(name,tab)=>operations(name,lang,tab),
  lab:name=>switchTo(name,lang,true)}
}
