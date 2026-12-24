// Arabic narration at the presentation layer. The core stays single-language (its strings are hashed, tested and
// shared by every surface); this maps each English sentence template it emits to Arabic, keeping every figure from
// the original string. Unmatched text falls back to English. Coverage is measured by tests/narration.test.ts.
import { fmtDate, fmtMoney } from './core/util.ts'
import type { Lang } from './state/store.ts'

const DIGITS = '٠١٢٣٤٥٦٧٨٩'
const ar = (s: string) => s.replace(/\d/g, (d) => DIGITS[+d])

const STATUS: Record<string, string> = { OPTIMAL: 'أمثل', INFEASIBLE: 'غير ممكن', FEASIBLE: 'ممكن', UNKNOWN: 'غير معروف', TIME_LIMIT: 'انتهت المهلة', ERROR: 'خطأ' }
const ELIG: Record<string, string> = { eligible: 'مؤهل', unavailable: 'غير متاح', disabled: 'معطّل', needs_evidence: 'يحتاج دليلًا', ineligible: 'غير مؤهل' }
const CERT: Record<string, string> = { committed: 'ملتزم به', expected: 'متوقع', uncertain: 'غير مؤكد' }
const AGREE: Record<string, string> = { confirmed: 'مؤكد', offered: 'معروض', valid: 'ساري', requested: 'مطلوب', none: 'لا يوجد' }
const FACILITY: Record<string, string> = { hypothetical: 'افتراضي', discussion: 'قيد النقاش', term_sheet: 'مسودة شروط', committed: 'ملتزم به', received: 'مُستلَم' }
const PATH: Record<string, string> = { Safety: 'مسار الأمان', Expected: 'المسار المتوقع', safety: 'مسار الأمان', expected: 'المسار المتوقع' }
const pick = (m: Record<string, string>, k: string) => m[k] ?? k
const codes = (s: string) => (/^no action$/i.test(s.trim()) ? 'لا إجراء' : s)

// Macros: {M} money (or Unknown), {D} model day, {DT} ISO date, {N} integer, {P} nested-paren-safe text, {*} lazy text.
const MACRO: Record<string, string> = { M: '((?:[−-]?EGP [\\d,]+(?:\\.\\d+)?)|Unknown)', D: '(D\\d+)', DT: '(\\d{4}-\\d{2}-\\d{2})', N: '(\\d+)', P: '((?:[^()]|\\([^()]*\\))*)', '*': '(.+?)' }
type Repl = string | ((...g: string[]) => string)
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const t = (tpl: string, repl: Repl): [RegExp, Repl] => {
  const src = tpl
    .split(/(\{[A-Z*]+\})/)
    .map((part) => (/^\{[A-Z*]+\}$/.test(part) ? MACRO[part.slice(1, -1)] : esc(part)))
    .join('')
  return [new RegExp(src, 'g'), repl]
}
const M = MACRO.M

const RULES: [RegExp, Repl][] = [
  // ---- Solver labels and statuses (first: they also appear inside longer board/ask sentences)
  t('PARTIAL — TARGET UNMET (diagnostic best)', 'جزئي — الهدف غير محقق (أفضل خطة تشخيصية)'),
  t('FEASIBLE — TARGET MET, optimality unproven', 'ممكن — الهدف محقق، والأمثلية غير مثبتة'),
  t('OPTIMAL — TARGET MET', 'أمثل — الهدف محقق'),
  t('DIAGNOSTIC — target met', 'تشخيصي — الهدف محقق'),
  [/\b(UNKNOWN|TIME_LIMIT) — no optimality or infeasibility claim/g, (s) => `${STATUS[s]} — لا ادعاء بالأمثلية أو بعدم الإمكان`],
  t('ERROR — no result', 'خطأ — لا توجد نتيجة'),
  [/^INFEASIBLE$/g, 'غير ممكن'],

  // ---- Short world/status labels (Lab Parallel Worlds cards)
  [/^PARTIAL — TARGET UNMET$/g, 'جزئي — الهدف غير محقق'],
  [/^TARGET MET$/g, 'الهدف محقق'],
  [/^TARGET UNMET$/g, 'الهدف غير محقق'],
  [/^DISTRESSED$/g, 'متعثر'],
  [/^Baseline$/g, 'خط الأساس'],
  [/^Primary plan$/g, 'الخطة الرئيسية'],
  [/^With optional financing ([^()]+)$/g, 'مع التمويل الاختياري $1'],

  // ---- District card subtitles (Cash World labels, fallback list)
  t('{N} items · {N} at risk', 'البنود: $1 · معرّض للخطر: $2'),
  t('{N} eligible · {N} need evidence', 'مؤهل: $1 · يحتاج دليلًا: $2'),
  t('{N} records · {N} stale', 'السجلات: $1 · قديم: $2'),
  [/\b([A-Z][\w-]*) (disabled|hypothetical|discussion|term_sheet|committed|received)\b/g, (c, st) => `${c} ${st === 'disabled' ? 'معطّل' : pick(FACILITY, st)}`],

  // ---- Detection fact values
  [new RegExp(`^${M} on ${MACRO.D}$`, 'g'), '$1 في $2'],
  [/^(D\d+) · week (\d+)$/g, '$1 · الأسبوع $2'],

  // ---- Missions
  t('Protect Your Cash', 'احمِ نقدك'),
  t('Will cash stay above my reserve for the next 13 weeks?', 'هل سيبقى النقد فوق الاحتياطي خلال الأسابيع الـ13 القادمة؟'),
  t('Recover Lost Revenue', 'استرداد الإيرادات المفقودة'),
  t('What money am I owed or failing to bill?', 'ما الأموال المستحقة لي أو التي لا أُصدر فواتيرها؟'),
  t('Optimize Business Expenses', 'تحسين مصروفات النشاط'),
  t('Where can I save without hurting operations?', 'أين يمكنني التوفير دون الإضرار بالتشغيل؟'),
  t('Can We Afford to Hire?', 'هل نستطيع تحمّل التوظيف؟'),
  t('When can we add people without breaking the reserve?', 'متى يمكننا إضافة موظفين دون كسر الاحتياطي؟'),
  t('Prepare for Expansion', 'الاستعداد للتوسع'),
  t('Can we fund a new branch, when, and how?', 'هل يمكننا تمويل فرع جديد، ومتى، وكيف؟'),
  t('Survive a Revenue Decline', 'الصمود أمام تراجع الإيرادات'),
  t('How do we stay solvent if sales keep falling?', 'كيف نبقى قادرين على السداد إذا استمر تراجع المبيعات؟'),
  t('Safety Path low {M} on {D} is below the {M} reserve.', 'أدنى رصيد في مسار الأمان $1 في $2 أقل من احتياطي $3.'),
  t('Always available as a check; no breach detected in 13 weeks.', 'متاحة دائمًا للفحص؛ لم يُرصد اختراق خلال 13 أسبوعًا.'),
  t('{N} leakage finding(s) and overdue receivables in the data.', 'نتائج تسرّب (العدد: $1) ومستحقات متأخرة في البيانات.'),
  t('No leakage findings or overdue receivables in this workspace.', 'لا توجد نتائج تسرّب أو مستحقات متأخرة في مساحة العمل هذه.'),
  t('Recurring or discretionary costs with legitimate reduction paths exist.', 'توجد تكاليف متكررة أو تقديرية لها مسارات خفض مشروعة.'),
  t('No reducible costs modeled.', 'لا توجد تكاليف قابلة للخفض في النموذج.'),
  t('{N} proposed hire(s) in the staffing plan.', 'تعيينات مقترحة في خطة التوظيف (العدد: $1).'),
  t('No staffing plan in this workspace — add a proposed hire.', 'لا توجد خطة توظيف في مساحة العمل هذه — أضف تعيينًا مقترحًا.'),
  t('A proposed investment exists.', 'يوجد استثمار مقترح.'),
  t('No investment opportunity modeled.', 'لا توجد فرصة استثمار في النموذج.'),
  t('Verified Safety Path ≥ {M} on every day of the 13 weeks', 'مسار أمان مُتحقَّق ≥ $1 في كل يوم من الأسابيع الـ13'),
  t('Savings ≥ {M} verified against lower reconciled bills', 'توفير ≥ $1 مُتحقَّق مقابل فواتير مطابَقة أقل'),
  t('Growth commitment approved only where the 12–24 month Safety Path holds the reserve', 'لا يُعتمد التزام النمو إلا حيث يحافظ مسار الأمان لمدة 12–24 شهرًا على الاحتياطي'),
  t('Safety Path low (canonical, verified data only)', 'أدنى رصيد في مسار الأمان (مرجعي، بيانات مُتحقَّقة فقط)'),
  t('Verified receipts from actions', 'متحصلات مُتحقَّقة من الإجراءات'),
  t('Verified recovered cash ≥ {M}', 'نقد مُسترد مُتحقَّق ≥ $1'),
  [/^Verified recovered cash$/g, 'نقد مُسترد مُتحقَّق'],
  t('Planned savings (conditional)', 'توفير مخطط (مشروط)'),
  [/^Verified savings$/g, 'توفير مُتحقَّق'],
  t('Plan low over growth horizon', 'أدنى رصيد للخطة على أفق النمو'),
  t('Objective detected from data', 'الهدف مُكتشف من البيانات'),
  t('Formal solve completed and independently verified', 'اكتمل الحل الرسمي وتم التحقق منه بشكل مستقل'),
  [/^Plan selected$/g, 'تم اختيار الخطة'],
  t('Actions approved and executed (simulated)', 'الإجراءات معتمدة ومنفذة (محاكاة)'),
  t('Outcome verified by independent evidence', 'النتيجة مُتحقَّقة بدليل مستقل'),
  [/^No CORE run yet\.?$/g, 'لا يوجد تشغيل لنواة CORE بعد.'],
  [/^(\d+) executed$/g, 'تم تنفيذ $1'],
  [/^(PLAN-\d+) on v(\d+)$/g, '$1 على الإصدار $2'],

  // ---- Objective selection
  t('Restore non-negative cash and reserve at minimum cost', 'استعادة نقد غير سالب والاحتياطي بأقل تكلفة'),
  t('Close the reserve gap with the least disruption', 'سد فجوة الاحتياطي بأقل قدر من التعطيل'),
  t('Test growth affordability within reserve and debt limits', 'اختبار القدرة على تحمّل النمو ضمن حدود الاحتياطي والدين'),
  t('Reach the savings target with the least disruption', 'بلوغ هدف التوفير بأقل قدر من التعطيل'),
  t('Recover owed and leaked revenue within team capacity', 'استرداد الإيرادات المستحقة والمتسربة ضمن طاقة الفريق'),
  t('Evaluate capital efficiency of idle cash', 'تقييم كفاءة رأس المال للنقد الخامل'),
  t('Maintain cash above reserve', 'الحفاظ على النقد فوق الاحتياطي'),
  t('Safety Path falls to {M} on {D} (week {N}): projected cash is negative.', 'ينخفض مسار الأمان إلى $1 في $2 (الأسبوع $3): النقد المتوقع سالب.'),
  t('Mandatory obligations (payroll, tax, operating) stay fixed; liquidity targets are restored at minimum economic cost.', 'تبقى الالتزامات الإلزامية (الرواتب والضرائب والتشغيل) ثابتة؛ وتُستعاد أهداف السيولة بأقل تكلفة اقتصادية.'),
  t('Cash stays positive but dips {M} below the {M} reserve on {D}.', 'يبقى النقد موجبًا لكنه ينخفض $1 دون احتياطي $2 في $3.'),
  t('Growth intention is confirmed in policy {*} and {N} proposal(s) exist; affordability is tested on the Safety Path within debt limit {M}.', 'نية النمو مؤكدة في السياسة $1 وعدد المقترحات $2؛ تُختبر القدرة على التحمّل على مسار الأمان ضمن حد دين $3.'),
  t('Confirmed goal "reduce costs" with savings target {M}; cash is not under pressure (low {M}).', 'هدف مؤكد «خفض التكاليف» بهدف توفير $1؛ النقد ليس تحت ضغط (أدنى رصيد $2).'),
  t('Cash is stable (low {M}) while {M} is overdue and {M} of leakage is qualified.', 'النقد مستقر (أدنى رصيد $1) بينما $2 متأخر السداد و$3 من التسرّب مؤهَّل.'),
  t('Safety low {M} is above 3× reserve; idle cash may be put to work within policy.', 'أدنى رصيد في مسار الأمان $1 يتجاوز ثلاثة أضعاف الاحتياطي؛ يمكن تشغيل النقد الخامل ضمن السياسة.'),
  t('No pressure, growth intent or recoverable leakage detected.', 'لم يُرصد ضغط أو نية نمو أو تسرّب قابل للاسترداد.'),
  t('Confirm your minimum cash reserve (suggested default {M}).', 'أكّد الحد الأدنى لاحتياطي النقد (القيمة الافتراضية المقترحة $1).'),
  t('The reserve is a hard target in strict optimization; a default must not silently drive decisions.', 'الاحتياطي هدف ملزم في التحسين الصارم؛ ولا يجوز أن تقود قيمة افتراضية القرارات بصمت.'),
  t('Should growth timing yield to reserve safety if both cannot be met?', 'هل يتراجع توقيت النمو لصالح سلامة الاحتياطي إذا تعذّر تحقيق الاثنين؟'),
  t('Strategic trade-off that THIRVIVE will not decide on your behalf.', 'مفاضلة استراتيجية لن يقررها THIRVIVE نيابةً عنك.'),
  t('Mandatory obligations fixed (payroll, tax, contractual operating costs, repayments)', 'الالتزامات الإلزامية ثابتة (الرواتب، الضرائب، تكاليف التشغيل التعاقدية، الأقساط)'),
  t('Only eligible, evidence-backed interventions', 'تدخلات مؤهلة ومدعومة بالأدلة فقط'),
  t('One option per intervention; conflicting interventions exclusive', 'خيار واحد لكل تدخل؛ والتدخلات المتعارضة متنافية'),
  t(' (no new debt permitted)', ' (لا يُسمح بدين جديد)'),
  t('Debt ≤ {M}', 'الدين ≤ $1'),
  t('Cash ≥ {M} reserve on every modeled day (strict)', 'النقد ≥ احتياطي $1 في كل يوم مُنمذج (صارم)'),
  t('Cash ≥ 0 (non-negativity)', 'النقد ≥ 0 (عدم السالبية)'),
  t('Verified cash ≥ {M} on every day of the 13-week Safety Path', 'نقد مُتحقَّق ≥ $1 في كل يوم من مسار الأمان لمدة 13 أسبوعًا'),
  t('Verified savings ≥ {M} with reserve held', 'توفير مُتحقَّق ≥ $1 مع الحفاظ على الاحتياطي'),
  t('Growth commitments approved only where the Safety Path stays above reserve', 'لا تُعتمد التزامات النمو إلا حيث يبقى مسار الأمان فوق الاحتياطي'),
  t('Savings ≥ {M}', 'التوفير ≥ $1'),
  t('strict: reserve on every dated row over the growth horizon', 'صارم: الاحتياطي في كل صف مؤرخ على أفق النمو'),
  t('strict: reserve on every dated row', 'صارم: الاحتياطي في كل صف مؤرخ'),
  t('strict: reserve + savings ≥ target', 'صارم: الاحتياطي + التوفير ≥ الهدف'),
  t('if infeasible → diagnostic: min max negative cash', 'إن تعذّر ← تشخيصي: تقليل أقصى نقد سالب'),
  t('if target unreachable → max savings within reserve', 'إن تعذّر الهدف ← أقصى توفير ضمن الاحتياطي'),
  t('max growth value (earliest feasible starts)', 'أقصى قيمة نمو (أبكر بدايات ممكنة)'),
  t('min max reserve gap', 'تقليل أقصى فجوة احتياطي'),
  t('min economic cost', 'أقل تكلفة اقتصادية'),
  t('min action count', 'أقل عدد إجراءات'),
  t('stable-id tie-break', 'كسر التعادل بالمعرّف الثابت'),
  t('effort capacity', 'طاقة الجهد'),
  t('max recovered value', 'أقصى قيمة مستردة'),
  t('min financing cost', 'أقل تكلفة تمويل'),
  t('min disruption', 'أقل تعطيل'),
  [/^debt limit$/g, 'حد الدين'],
  [/^min cost$/g, 'أقل تكلفة'],
  [/^min actions$/g, 'أقل عدد إجراءات'],

  // ---- CORE explanation, exclusions and eligibility reasons
  [new RegExp(`Strict target infeasible: no eligible combination keeps cash ≥ ${M} on every day \\(proved by HiGHS(, confirmed by exhaustive enumeration)?\\)\\.`, 'g'), (m, c) => `الهدف الصارم غير ممكن: لا توجد توليفة مؤهلة تُبقي النقد ≥ ${m} في كل يوم (أثبته HiGHS${c ? '، وأكّده الحصر الشامل' : ''}).`],
  [/Strict solve (UNKNOWN|TIME_LIMIT): no claim of optimality or infeasibility\./g, (s) => `الحل الصارم ${STATUS[s]}: لا ادعاء بالأمثلية أو بعدم الإمكان.`],
  [new RegExp(`(Optimal plan|Best diagnostic plan): (.+?) → low ${M} on ${MACRO.D}, economic cost ${M}\\.`, 'g'), (k, c, lo, d, cost) => `${k === 'Optimal plan' ? 'الخطة المثلى' : 'أفضل خطة تشخيصية'}: ${codes(c)} ← أدنى رصيد ${lo} في ${d}، والتكلفة الاقتصادية ${cost}.`],
  t('Remaining reserve gap {M}. Target unmet — this is not a mission success.', 'فجوة الاحتياطي المتبقية $1. الهدف غير محقق — هذا ليس نجاحًا للمهمة.'),
  [/(\S+) excluded \((\w+)\): /g, (c, e) => `${c} مستبعد (${pick(ELIG, e)}): `],
  t('Critical supplier is protected by policy.', 'المورّد الحرج محمي بموجب السياسة.'),
  t('Deferral exceeds policy maximum of {N} days.', 'التأجيل يتجاوز الحد الأقصى في السياسة وهو $1 يومًا.'),
  t('Marked unavailable (e.g. counterparty declined or evidence withdrawn).', 'مُعلَّم كغير متاح (مثل رفض الطرف المقابل أو سحب الدليل).'),
  t('No agreement exists — THIRVIVE never assumes a counterparty commitment.', 'لا يوجد اتفاق — لا يفترض THIRVIVE أبدًا التزامًا من الطرف المقابل.'),
  t('Requested but not yet agreed — needs written confirmation before it can count.', 'مطلوب لكن لم يُتفق عليه بعد — يحتاج تأكيدًا كتابيًا قبل احتسابه.'),
  [/Agreement: (\w+)\. /g, (a) => `الاتفاق: ${pick(AGREE, a)}. `],
  [/Partially settled: only the remaining ([\d.]+) (\w+) can move\./g, (n, cur) => `مُسدَّد جزئيًا: لا يمكن تحريك إلا المتبقي ${cur === 'EGP' ? `EGP ${n}` : `${n} ${cur}`}.`],
  [/No cash effect on the (Safety|Expected) Path \(event not counted there without confirmation\)\./g, (p) => `لا أثر نقدي على ${PATH[p]} (الحدث غير محتسب هناك دون تأكيد).`],
  t('Policy does not permit new debt.', 'السياسة لا تسمح بدين جديد.'),
  t('Optional financing is disabled by default; it must be explicitly enabled as a conditional scenario.', 'التمويل الاختياري معطّل افتراضيًا؛ ويجب تفعيله صراحةً كسيناريو مشروط.'),
  [/Facility status "([^"]+)"(, unverified)? — financing availability is never invented\./g, (s, u) => `حالة التسهيل «${pick(FACILITY, s)}»${u ? '، غير مُتحقَّق منه' : ''} — لا يُختلق توافر التمويل أبدًا.`],
  [/Verified (\w+) facility\. /g, (s) => `تسهيل ${pick(FACILITY, s)} مُتحقَّق منه. `],
  t('Entitlement not yet qualified — evidence too weak to count.', 'الاستحقاق غير مؤهَّل بعد — الدليل أضعف من أن يُحتسب.'),
  [/Qualified ([\w ]+?) · (\w+) evidence\./g, 'مؤهَّل ($1) · دليل $2.'],
  t('Mandatory legal/contractual obligation — change paths ignored; never relaxed automatically.', 'التزام قانوني/تعاقدي إلزامي — تُتجاهل مسارات التغيير؛ ولا يُخفَّف تلقائيًا أبدًا.'),
  t('Fully settled — nothing left to move (prevents duplicate collection).', 'مُسدَّد بالكامل — لا شيء متبقٍ للتحريك (يمنع التحصيل المكرر).'),
  t('Supplier payable without a supplier agreement — a deferral request can be drafted, but no relief is counted until agreed.', 'مستحق للمورّد دون اتفاق — يمكن صياغة طلب تأجيل، لكن لا يُحتسب أي تخفيف حتى الاتفاق.'),
  t('Receivable without an agreed earlier date — a reminder can be sent, but no earlier cash is assumed.', 'مستحق دون تاريخ أبكر متفق عليه — يمكن إرسال تذكير، لكن لا يُفترض نقد أبكر.'),

  // ---- Alternatives, proofs and stress scenarios
  t('Baseline (no action)', 'خط الأساس (دون إجراء)'),
  t('Primary plan (strict optimum)', 'الخطة الرئيسية (الأمثل الصارم)'),
  t('Primary plan (diagnostic best — target unmet)', 'الخطة الرئيسية (أفضل تشخيص — الهدف غير محقق)'),
  t('Next-best distinct plan', 'أفضل خطة بديلة مختلفة'),
  t('Lowest-cost plan that avoids negative cash', 'أقل خطة تكلفةً تتجنب النقد السالب'),
  t('With optional financing {*} (conditional)', 'مع التمويل الاختياري $1 (مشروط)'),
  t('Robust plan (base + receivables 14 days late)', 'خطة متينة (الأساس + تأخر المستحقات 14 يومًا)'),
  t('Conservative stress: ', 'ضغط متحفظ: '),
  t('Canonical snapshot as recorded. Hypothetical worlds never mutate it.', 'اللقطة المرجعية كما سُجّلت. العوالم الافتراضية لا تغيّرها أبدًا.'),
  t('Same lexicographic objective with a no-good cut that excludes the primary selection.', 'الهدف المعجمي نفسه مع قيد استبعاد (no-good cut) يستثني اختيار الخطة الرئيسية.'),
  t('Strict non-negativity C(t) ≥ 0 instead of the reserve, at minimum economic cost. Reserve still unmet.', 'عدم سالبية صارم C(t) ≥ 0 بدلًا من الاحتياطي، بأقل تكلفة اقتصادية. الاحتياطي لا يزال غير محقق.'),
  t('Requires explicitly enabling {*}. Financing is not revenue; repayment and cost included.', 'يتطلب تفعيل $1 صراحةً. التمويل ليس إيرادًا؛ السداد والتكلفة مُضمَّنان.'),
  t('One MILP with constraints for the base case and the stress scenario simultaneously (worst-case n, g). No guarantee outside the modeled uncertainty set.', 'نموذج MILP واحد بقيود لحالة الأساس وسيناريو الضغط معًا (أسوأ حالة n, g). لا ضمان خارج مجموعة عدم اليقين المُنمذجة.'),
  t('HiGHS reported Optimal for all {N} lexicographic stages with mip_rel_gap = 0 and mip_abs_gap = 0 (within solver tolerances). Optimal for this modeled objective and constraint set only — not a universal optimum.', 'أفاد HiGHS بالأمثلية في جميع المراحل المعجمية الـ$1 مع mip_rel_gap = 0 وmip_abs_gap = 0 (ضمن تفاوتات المُحلّل). الأمثلية لهذا الهدف ولمجموعة القيود المُنمذجة فقط — وليست أمثلية مطلقة.'),
  [/HiGHS proved the model infeasible at stage "([^"]+)"\./g, 'أثبت HiGHS عدم إمكان النموذج في المرحلة «$1».'],
  t(' No combination of eligible interventions keeps C(t) ≥ {N} on every dated row.', ' لا توجد توليفة من التدخلات المؤهلة تُبقي C(t) ≥ $1 في كل صف مؤرخ.'),
  [/Solution satisfies every constraint but lexicographic optimality is unproven \(([^;]*); gap ([^,]*), bound ([^)]*)\)\. No optimality claim\./g, 'الحل يحقق كل القيود لكن الأمثلية المعجمية غير مثبتة ($1؛ الفجوة $2، الحد $3). لا ادعاء بالأمثلية.'],
  [/Inconclusive \(([^)]*)\)\. No optimality or infeasibility claim is made\./g, 'غير حاسم ($1). لا ادعاء بالأمثلية أو بعدم الإمكان.'],
  t(' Best bound reported: ', ' أفضل حد مُبلَّغ: '),
  t(' No bound available.', ' لا يتوفر حد.'),
  t('No decision variables; the baseline itself satisfies the modeled constraints.', 'لا توجد متغيرات قرار؛ خط الأساس نفسه يحقق القيود المُنمذجة.'),
  t('No eligible interventions exist and the baseline violates the target on at least one dated row: infeasible by direct evaluation.', 'لا توجد تدخلات مؤهلة وخط الأساس يخالف الهدف في صف مؤرخ واحد على الأقل: غير ممكن بالتقييم المباشر.'),
  [/Scope: modeled interventions \{([^}]*)\}, (\d+) dated balance rows, (D\d+–D\d+)(, robust scenarios: [^.]*)?\./g, (c, n, r, rob) => `النطاق: التدخلات المُنمذجة {${c}}، و${n} صفًا مؤرخًا للأرصدة، ${r}${rob ? `، سيناريوهات متينة: ${rob.slice(', robust scenarios: '.length)}` : ''}.`],
  t('Receivables 14 days late', 'تأخر المستحقات 14 يومًا'),
  t('Every non-actual inflow arrives 14 days later.', 'كل تدفق داخل غير فعلي يصل متأخرًا 14 يومًا.'),
  t('Largest payer misses ({P})', 'تخلّف أكبر دافع عن السداد ($1)'),
  t('The largest inflow counterparty pays nothing in the horizon.', 'أكبر طرف مُسدِّد لا يدفع شيئًا خلال الأفق.'),
  t('Costs +10%', 'التكاليف +10%'),
  t('Every outflow is 10% larger.', 'كل تدفق خارج أكبر بنسبة 10%.'),
  t('Revenue −30%', 'الإيرادات −30%'),
  t('Every non-actual inflow is 30% smaller.', 'كل تدفق داخل غير فعلي أصغر بنسبة 30%.'),
  [/^(\S+) fails$/g, 'فشل $1'],
  [/Plan without (\S+) \(counterparty declines or action not executed\)\./g, 'الخطة دون $1 (رفض الطرف المقابل أو عدم تنفيذ الإجراء).'],

  // ---- Data health, Why and Chain Reaction
  [/^(.+) relies on stale evidence$/g, '$1 يعتمد على دليل قديم'],
  t('Its {M} on {DT} can move your projected low.', 'قيمته $1 بتاريخ $2 قد تحرّك أدنى رصيد متوقع لديك.'),
  [/^(.+) is (expected|uncertain)$/g, (l, c) => `${l}: ${CERT[c]}`],
  t('Counts on the Expected Path only. Confirming it moves it into the Safety Path.', 'يُحتسب على المسار المتوقع فقط. تأكيده ينقله إلى مسار الأمان.'),
  t('Not counted on either path until confirmed.', 'غير محتسب على أي من المسارين حتى يُؤكَّد.'),
  t('Confirm with evidence', 'أكّد بدليل'),
  t('Refresh evidence', 'حدّث الدليل'),
  t('Taxes not added', 'لم تُضف الضرائب'),
  t('Impact cannot be estimated until you add an amount and date. Your runway may look better than it is.', 'لا يمكن تقدير الأثر حتى تضيف مبلغًا وتاريخًا. قد يبدو مدى نقدك أفضل مما هو عليه.'),
  t('Add a tax payment', 'أضف دفعة ضريبية'),
  t('Payroll not added', 'لم تُضف الرواتب'),
  t('Unknown, not zero.', 'غير معروف، وليس صفرًا.'),
  t('Add payroll', 'أضف الرواتب'),
  t('Reserve uses a default suggestion', 'الاحتياطي يستخدم قيمة افتراضية مقترحة'),
  t('Strict plans treat the reserve as a target; confirm it.', 'الخطط الصارمة تعامل الاحتياطي كهدف؛ أكّده.'),
  t('Confirm reserve', 'أكّد الاحتياطي'),
  [/Ambiguous source record (\S+)/g, 'سجل مصدر ملتبس $1'],
  t('. Held outside the cash path until resolved — never summed twice.', '. محتجز خارج مسار النقد حتى الحسم — لا يُجمع مرتين أبدًا.'),
  t('Resolve match', 'احسم المطابقة'),
  t('{N} planning assumptions beyond the 13-week horizon', 'افتراضات تخطيط بعد أفق الأسابيع الـ13 (العدد: $1)'),
  t('Confirm or edit assumptions', 'أكّد الافتراضات أو عدّلها'),
  [/^(committed|expected|uncertain) — not counted on the (Safety|Expected) Path$/g, (c, p) => `${CERT[c]} — غير محتسب على ${PATH[p]}`],
  [new RegExp(`^(.+) shifts every closing balance from (D\\d+) to (D\\d+) by ([+−-]?EGP [\\d,.]+)\\. Without it the projected low would be ${M}; with it ${M}\\. (\\d+) later obligation\\(s\\) land on days below reserve\\.$`, 'g'), '$1 يُزيح كل رصيد إقفال من $2 إلى $3 بمقدار $4. بدونه يكون أدنى رصيد متوقع $5؛ ومعه $6. عدد الالتزامات اللاحقة التي تقع في أيام دون الاحتياطي: $7.'],
  [/^(.+) is not counted on this path, so it moves no balance\.$/g, '$1 غير محتسب على هذا المسار، لذا لا يحرّك أي رصيد.'],

  // ---- Shared AI tools, the Mathematical AI Board and Ask
  t('Pressure check — ', 'فحص الضغط — '),
  t('First reserve breach {D} (week {N}); low {M} {D}; reserve gap {M}.', 'أول اختراق للاحتياطي في $1 (الأسبوع $2)؛ أدنى رصيد $3 في $4؛ فجوة الاحتياطي $5.'),
  t('No reserve breach in 13 weeks; low {M}.', 'لا اختراق للاحتياطي خلال 13 أسبوعًا؛ أدنى رصيد $1.'),
  t(' Payroll, tax and operating obligations stay fixed.', ' تبقى التزامات الرواتب والضرائب والتشغيل ثابتة.'),
  t('Evidence review — ', 'مراجعة الأدلة — '),
  t('{N} findings; known {N}%, missing {N}%, stale {N}%, conflicting {N}%.', 'عدد النتائج $1؛ معروف $2%، ناقص $3%، قديم $4%، متعارض $5%.'),
  t('Recoverable items — ', 'بنود قابلة للاسترداد — '),
  t('No recovery candidates.', 'لا توجد بنود مرشحة للاسترداد.'),
  t('Formal solve — ', 'الحل الرسمي — '),
  [/: strict ([A-Z_]+)(?:, diagnostic ([A-Z_]+))?\. /g, (s, d) => `: الصارم ${pick(STATUS, s)}${d ? `، التشخيصي ${pick(STATUS, d)}` : ''}. `],
  [new RegExp(`: (\\S+), low ${M}, gap ${M}\\.`, 'g'), (c, lo, g) => `: ${c}، أدنى رصيد ${lo}، الفجوة ${g}.`],
  [new RegExp(`: no action, low ${M}, gap ${M}\\.`, 'g'), (lo, g) => `: لا إجراء، أدنى رصيد ${lo}، الفجوة ${g}.`],
  [/ Independent verification (passed|not available); oracle (n\/a|agrees|DISAGREES)\./g, (v, o) => ` التحقق المستقل ${v === 'passed' ? 'ناجح' : 'غير متاح'}؛ المُدقِّق الشامل ${o === 'n/a' ? 'غير منطبق' : o === 'agrees' ? 'متفق' : 'غير متفق'}.`],
  t('Challenge: is the plan robust? ', 'تحدٍّ: هل الخطة متينة؟ '),
  t('Worst shock "', 'أسوأ صدمة «'),
  t('": plan low {M}. ', '»: أدنى رصيد للخطة $1. '),
  t('Monte Carlo ({N} seeded sims, assumed distributions): P5 {M}, P(breach) {N}%.', 'مونت كارلو ($1 محاكاة ببذور ثابتة، توزيعات مفترضة): المئين الخامس $2، احتمال الاختراق $3%.'),
  [/Advisory dissent: (\S+) relies on supplier goodwill \((\w+)\)\. Relationship risk is real but outside the cash model — the solver result stands; the owner decides\./g, (c, a) => `اعتراض استشاري: ${c} يعتمد على حسن نية المورّد (${pick(AGREE, a)}). مخاطر العلاقة حقيقية لكنها خارج نموذج النقد — نتيجة المُحلّل قائمة؛ والقرار للمالك.`],
  t('Alternatives considered — ', 'البدائل التي دُرست — '),
  [new RegExp(`: (\\S+) low ${M}, cost ${M}`, 'g'), (c, lo, cost) => `: ${c === '—' ? 'دون إجراء' : c} أدنى رصيد ${lo}، التكلفة ${cost}`],
  [new RegExp(`: low ${M}, cost ${M}(?:, remaining reserve gap ${M})?\\. Board opinions are advisory; they do not change the mathematical result or approve anything\\.`, 'g'), (lo, cost, gap) => `: أدنى رصيد ${lo}، التكلفة ${cost}${gap ? `، فجوة الاحتياطي المتبقية ${gap}` : ''}. آراء المجلس استشارية؛ لا تغيّر النتيجة الرياضية ولا تعتمد أي شيء.`],
  t('. No action. Board opinions are advisory; they do not change the mathematical result or approve anything.', '. لا إجراء. آراء المجلس استشارية؛ لا تغيّر النتيجة الرياضية ولا تعتمد أي شيء.'),
  t('{D}: opening {M} + inflows {M} − outflows {M} = {M}. {N} drivers in the prior 14 days.', '$1: رصيد افتتاحي $2 + تدفقات داخلة $3 − تدفقات خارجة $4 = $5. عدد المحركات في الأيام الـ14 السابقة: $6.'),
  [new RegExp(`Cash today ${M}; (safety|expected) low ${M} on ${MACRO.D}; ending ${M}\\.`, 'g'), (c, p, lo, d, e) => `النقد اليوم ${c}؛ أدنى رصيد في ${PATH[p]} ${lo} في ${d}؛ الرصيد الختامي ${e}.`],
  t('Hypothetical branch: low {M} → {M} (actual records unchanged).', 'فرع افتراضي: أدنى رصيد $1 ← $2 (السجلات الفعلية لم تتغير).'),
  t('I cannot conclude that from your financial model. Try: why is cash tight, what are my best options, what is owed to me, what is missing, what if customers pay late.', 'لا أستطيع استنتاج ذلك من نموذجك المالي. جرّب: لماذا النقد ضيق، ما أفضل خياراتي، ما المستحق لي، ما الناقص، ماذا لو تأخر العملاء في الدفع.'),
  [new RegExp(`Next payroll ${M} on ${MACRO.DT} \\[([^\\]]+)\\]\\. Balance after it: ${M} \\((safety|expected) path\\), (above|below) the reserve\\.`, 'g'), (m, d, id, b, p, ab) => `الرواتب التالية ${m} بتاريخ ${d} [${id}]. الرصيد بعدها: ${b} (${PATH[p]})، ${ab === 'above' ? 'فوق' : 'دون'} الاحتياطي.`],
  t('No payroll found in the model — unknown, not zero.', 'لا توجد رواتب في النموذج — غير معروف، وليس صفرًا.'),
  [new RegExp(`If (\\S+) succeeds \\(conditional\\), low moves ${M} → ${M}\\. Eligibility: (\\w+)\\.`, 'g'), (c, a, b, e) => `إذا نجح ${c} (مشروط)، ينتقل أدنى رصيد ${a} ← ${b}. الأهلية: ${pick(ELIG, e)}.`],
  t('{N} counted lines {D}–{D}.', 'عدد البنود المحتسبة $1، من $2 إلى $3.'),
  t('Draft prepared for {*} ({M}). Drafts are never sent without approval.', 'أُعدّت مسودة لـ$1 ($2). لا تُرسل المسودات أبدًا دون اعتماد.'),
  t('No CORE run available yet.', 'لا يتوفر تشغيل لنواة CORE بعد.'),
  t('No stress results (no plan).', 'لا توجد نتائج ضغط (لا توجد خطة).'),
  // Eligibility tags after a code, e.g. "A (eligible), R4 (needs_evidence)".
  [/([A-Z][\w-]*) \((eligible|unavailable|disabled|needs_evidence|ineligible)\)/g, (c, e) => `${c} (${ELIG[e]})`],
]

const DATE = /\b(\d{4}-\d{2}-\d{2})\b/g
const MONEY = /([−-]?)EGP ([\d,]+(?:\.\d+)?)/g
const DAY_RANGE = /\bD(\d+)–D(\d+)\b/g
const DAY = /\bD(\d+)\b/g
/** Standalone numbers only — never digits inside codes such as R1, P-03, POL-1 or v2. */
const NUMBER = /(?<![\w.\-+])(\d+(?:\.\d+)?)(?![\w\-])/g

/** Figures in Arabic formats: money and dates use the app formatters; model days read "اليوم ٤٠". */
export function arabicTokens(s: string): string {
  return s
    .replace(DATE, (d) => fmtDate(d, 'ar'))
    .replace(MONEY, (_, sign: string, n: string) => fmtMoney((sign ? -1 : 1) * Math.round(Number(n.replace(/,/g, '')) * 100), { locale: 'ar' }))
    .replace(/\bUnknown\b/g, 'غير معروف')
    .replace(DAY_RANGE, (_, a: string, b: string) => `الأيام ${ar(a)}–${ar(b)}`)
    .replace(DAY, (_, d: string) => `اليوم ${ar(d)}`)
    .replace(/(\d+)%/g, (_, n: string) => `${ar(n)}٪`)
    .replace(NUMBER, (n) => ar(n))
}

/** Localize one core narration string. English is returned unchanged; unmatched text stays English. */
export function narrate(s: string, lang: Lang): string {
  if (lang !== 'ar' || !s) return s
  // A bare figure ("EGP 30,000", "−EGP 35,000") only needs Arabic formatting.
  if (/^[−-]?EGP [\d,]+(?:\.\d+)?$/.test(s)) return arabicTokens(s)
  let out = s
  for (const [re, repl] of RULES) {
    re.lastIndex = 0
    out = typeof repl === 'string' ? out.replace(re, repl) : out.replace(re, (...a) => repl(...(a.slice(1, -2) as string[])))
  }
  // Figures are converted only when something was localized, so untouched data labels keep their own formatting.
  return out === s ? s : arabicTokens(out)
}
