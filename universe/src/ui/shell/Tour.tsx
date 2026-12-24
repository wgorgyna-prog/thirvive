import { useState } from 'react'
import { useStore } from '../../state/store'
import { useT } from '../kit'

const STEPS = [
  { en: ['Welcome to Cash World', 'Your business as a living 3D city. The Cash Core shows closing cash on the selected day against your reserve. Every glowing district, pathway and packet is computed from your financial data.'], ar: ['مرحباً بك في عالم النقد', 'أعمالك كمدينة ثلاثية الأبعاد حية. نواة النقد تعرض الرصيد في اليوم المحدد مقارنة بالاحتياطي. كل حي ومسار وحزمة محسوبة من بياناتك.'] },
  { en: ['Time Machine', 'Scrub or play the timeline: packets travel to arrive on their real dates. Live, Simulate (private scenario) and Replay (frozen versions) are always labeled.'], ar: ['آلة الزمن', 'حرّك الخط الزمني: الحزم تصل في تواريخها الحقيقية. الوضع المباشر والمحاكاة والإعادة مُعلَّمة دائماً.'] },
  { en: ['THIRVIVE CORE', 'The current mission is chosen automatically from measured pressure. A formal HiGHS MILP solver finds the best eligible plan — and says clearly when a target cannot be met.'], ar: ['محرك ثرايف', 'تُختار المهمة تلقائياً من الضغط المقاس. محرك HiGHS الرياضي يجد أفضل خطة مؤهلة — ويقول بوضوح عندما يتعذر تحقيق الهدف.'] },
  { en: ['Decide, act, verify', 'Approvals bind to exact payloads and the current snapshot. Execution here is demo-only; only independent settlements count as cash.'], ar: ['قرّر ونفّذ وتحقق', 'الاعتماد مرتبط بالمحتوى الدقيق واللقطة الحالية. التنفيذ تجريبي؛ فقط التسويات المستقلة تُحتسب نقداً.'] },
]

export function Tour() {
  const { t, lang } = useT()
  const done = useStore((s) => s.tourDone)
  const set = useStore((s) => s.set)
  const [i, setI] = useState(0)
  if (done) return null
  const st = STEPS[i][lang]
  return (
    <div role="dialog" aria-label="Guided tour" className="glass-strong animate-rise absolute start-1/2 top-1/2 z-50 w-[min(420px,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-2xl p-5 rtl:translate-x-1/2">
      <div className="label">
        {i + 1} / {STEPS.length}
      </div>
      <h2 className="mt-1 text-lg font-semibold text-white">{st[0]}</h2>
      <p className="mt-2 text-[13px] leading-relaxed text-[#cddcf1]">{st[1]}</p>
      <div className="mt-4 flex items-center gap-2">
        <button className="text-[12.5px] text-muted hover:text-white" onClick={() => set({ tourDone: true })}>
          {t('skip')}
        </button>
        <div className="ms-auto flex gap-2">
          {i > 0 && (
            <button className="btn btn-ghost" onClick={() => setI(i - 1)}>
              {t('back')}
            </button>
          )}
          <button className="btn btn-primary" onClick={() => (i === STEPS.length - 1 ? set({ tourDone: true }) : setI(i + 1))}>
            {i === STEPS.length - 1 ? t('finish') : t('next')}
          </button>
        </div>
      </div>
    </div>
  )
}
