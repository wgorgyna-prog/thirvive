import { CircleCheck, CircleDashed, PanelRightClose, Send, Sparkles, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { evaluate } from '../../core/cashpath'
import { useActive, useActiveMissionType, useAssessment, useMission, useSnapshot } from '../../state/derived'
import { useStore } from '../../state/store'
import { ask } from '../../state/toolctx'
import { egp } from '../format'
import { MISSION_KEY, type Key } from '../i18n'
import { StatusChip, useT } from '../kit'
import { cue } from '../sound'

export function outcomeLabel(o: string, t: (k: Key) => string) {
  return o === 'TARGET_MET' ? t('targetMet') : o === 'PARTIAL' ? t('partial') : o === 'INFEASIBLE' ? t('infeasible') : o === 'NOT_APPLICABLE' ? t('notApplicable') : t('unknownStatus')
}
export const OUTCOME_COLOR: Record<string, string> = { TARGET_MET: '#35CDA2', PARTIAL: '#E8B75A', INFEASIBLE: '#EF6969', UNKNOWN: '#9fb0c8', ERROR: '#EF6969', NOT_APPLICABLE: '#5d7699' }

export function MissionCard() {
  const { t, lang } = useT()
  const b = useActive()
  const type = useActiveMissionType()
  const a = useAssessment()
  const r = useMission(type)
  const openPanel = useStore((s) => s.openPanel)
  const override = useStore((s) => s.missionOverride[b.id])
  const s = useSnapshot(b)
  const checks = useMemo(() => {
    if (!r) return []
    const ev = r.plan
    const mand = s.events.filter((e) => e.mandatory && e.amountMinor < 0)
    const covered = mand.filter((e) => (evaluate(s, r.chosen.selected.filter((id) => s.interventions.some((i) => i.id === id))).path[e.day - 1] ?? 0) >= 0)
    return [
      { ok: covered.length === mand.length, warn: false, label: lang === 'ar' ? `الالتزامات الإلزامية محمية (${covered.length}/${mand.length})` : `Mandatory obligations funded (${covered.length}/${mand.length})` },
      { ok: ev.minMinor >= 0, warn: ev.minMinor < 0, label: lang === 'ar' ? 'نقد غير سالب' : 'Non-negative cash on every day' },
      { ok: !r.spec.reserve || ev.reserveMet, warn: r.spec.reserve && !ev.reserveMet, label: `${t('reserve')} ${egp(s.policy.reserveMinor, lang, { compact: true })}${r.spec.reserve && !ev.reserveMet ? ` — ${t('remainingGap')} ${egp(ev.reserveGapMinor, lang)}` : ''}` },
      { ok: r.verification.ok, warn: !r.verification.ok, label: t('verification') },
      { ok: false, warn: false, pending: true, label: lang === 'ar' ? 'لم يُنفذ أي إجراء — يتطلب اعتماداً' : 'No action executed — approval required' },
    ]
  }, [r, s, lang, t])
  return (
    <section className="glass rounded-xl p-4" aria-label={t('currentMission')}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="label">
            {t('currentMission')} · {override ? 'owner-selected' : t('autoObjective')}
          </div>
          <h3 className="mt-0.5 text-[15px] font-semibold text-white">{t(MISSION_KEY[type])}</h3>
        </div>
        {r && (
          <span className="chip" style={{ background: OUTCOME_COLOR[r.outcome] + '22', color: OUTCOME_COLOR[r.outcome] }}>
            {outcomeLabel(r.outcome, t)}
          </span>
        )}
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-[#c5d6ee]">{lang === 'ar' ? a.explanationAr : a.explanation}</p>
      {r ? (
        <>
          <div className="mt-3 space-y-1.5">
            {checks.map((c, i) => (
              <div key={i} className="flex items-start gap-2 text-[12px]">
                {c.ok ? <CircleCheck size={15} className="mt-px shrink-0 text-safe" /> : c.warn ? <TriangleAlert size={15} className="mt-px shrink-0 text-watch" /> : <CircleDashed size={15} className="mt-px shrink-0 text-muted" />}
                <span className="text-[#d8e5f6]">{c.label}</span>
              </div>
            ))}
          </div>
          {r.outcome === 'PARTIAL' && (
            <div className="mt-3 rounded-lg border border-pressure/40 bg-pressure/10 px-3 py-2 text-[12px] text-[#ffd6b8]">
              <b className="block text-[13px]">
                {t('remainingGap')}: {egp(r.plan.reserveGapMinor, lang)}
              </b>
              {t('doNotCelebrate')}
            </div>
          )}
        </>
      ) : (
        <div className="mt-3 text-[12px] text-muted">{t('loadingSolver')}</div>
      )}
      <button onClick={() => openPanel('optimize')} className="btn btn-primary mt-3 w-full">
        <Sparkles size={15} /> {type === 'protect' ? t('protectCash') : t('openCore')}
      </button>
    </section>
  )
}

export function Analyst({ onClose }: { onClose?: () => void }) {
  const { t, lang } = useT()
  const b = useActive()
  const type = useActiveMissionType()
  const r = useMission(type)
  const s = useSnapshot(b)
  const chat = useStore((st) => st.chat[b.id]) ?? []
  const push = useStore((st) => st.pushChat)
  const set = useStore((st) => st.set)
  const setScenario = useStore((st) => st.setScenario)
  const openPanel = useStore((st) => st.openPanel)
  const sound = useStore((st) => st.sound)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const insights = useMemo(() => {
    const ev = evaluate(s, [])
    const out: { tone: string; title: string; sub: string; go: () => void }[] = []
    if (ev.firstBreachDay) out.push({ tone: ev.minMinor < 0 ? '#EF6969' : '#F08B46', title: lang === 'ar' ? `أول اختراق للاحتياطي يوم ${ev.firstBreachDay} (أسبوع ${Math.ceil(ev.firstBreachDay / 7)})` : `Reserve breach on day ${ev.firstBreachDay} (week ${Math.ceil(ev.firstBreachDay / 7)})`, sub: `${t('minCash')} ${egp(ev.minMinor, lang)} · ${t('day')} ${ev.minDay}`, go: () => set({ day: ev.minDay, selection: { kind: 'district', id: 'core' } }) })
    const bigOut = [...s.events].filter((e) => e.amountMinor < 0 && e.day >= Math.max(1, s.asOfDay)).sort((x, y) => x.amountMinor - y.amountMinor)[0]
    if (bigOut) out.push({ tone: '#E8B75A', title: lang === 'ar' ? `أكبر مدفوع: ${bigOut.label}` : `Largest outflow: ${bigOut.label}`, sub: `${egp(bigOut.amountMinor, lang)} · ${t('day')} ${bigOut.day}${bigOut.mandatory ? ' · mandatory' : ''}`, go: () => set({ day: Math.max(1, bigOut.day - 3), selection: { kind: 'event', id: bigOut.id } }) })
    const issue = s.issues[0]
    if (issue) out.push({ tone: '#9B8CFF', title: issue.message, sub: `${issue.type} · ${t('dataHealth')}`, go: () => openPanel('data-health') })
    return out.slice(0, 3)
  }, [s, lang, t, set, openPanel])
  const submit = async (text: string) => {
    if (!text.trim()) return
    setQ('')
    setBusy(true)
    push(b.id, { id: 'u' + Date.now(), role: 'user', text, at: Date.now() })
    const res = await ask(b, text, type)
    push(b.id, { id: 'a' + Date.now(), role: 'agent', text: res.text, tools: res.results.map((x) => ({ tool: x.tool, ok: x.ok, ms: x.ms, citations: x.citations.slice(0, 6) })), provider: res.provider, at: Date.now() })
    setBusy(false)
  }
  return (
    <div className="flex h-full flex-col gap-3">
      <section className="glass flex min-h-0 flex-1 flex-col rounded-xl p-4" aria-label={t('analyst')}>
        <div className="flex items-center gap-2.5">
          <span className="h-7 w-7 shrink-0 rounded-full bg-[radial-gradient(circle_at_35%_30%,#9fe9ff,#2f7bff_55%,#123a8a)] shadow-[0_0_16px_#2f7bff99]" />
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold text-white">{t('analyst')}</h2>
            <div className="truncate text-[10.5px] text-muted">{t('deterministic')}</div>
          </div>
          {onClose && (
            <button onClick={onClose} aria-label={t('close')} className="text-muted hover:text-white">
              <PanelRightClose size={17} className="rtl:rotate-180" />
            </button>
          )}
        </div>
        <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pe-1">
          <div className="space-y-2">
            {insights.map((i, k) => (
              <button key={k} onClick={i.go} className="flex w-full items-start gap-2.5 rounded-lg p-1.5 text-start hover:bg-raised/40">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10.5px] font-bold" style={{ background: i.tone + '30', color: i.tone }}>
                  {k + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-[12.5px] leading-snug text-white">{i.title}</span>
                  <span className="block text-[11px] text-muted">{i.sub}</span>
                </span>
              </button>
            ))}
          </div>
          {r && r.outcome !== 'NOT_APPLICABLE' && (
            <div className="rounded-xl border border-safe/30 bg-[#0b2a2a]/40 p-3">
              <div className="label mb-1">{r.outcome === 'TARGET_MET' ? t('recommended') : t('partial')}</div>
              <div className="text-[13px] font-semibold text-white">{r.chosen.selectedCodes.length ? r.chosen.selected.map((id) => r.snapshot.interventions.find((i) => i.id === id)?.label).join(' + ') : lang === 'ar' ? 'لا حاجة لإجراء' : 'No action needed'}</div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                <StatusChip status={r.chosen.status} mode={r.chosen.mode} />
                <span>
                  {t('minCash')} {egp(r.plan.minMinor, lang, { compact: true })} · {t('cost')} {egp(r.plan.costMinor, lang, { compact: true })}
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setScenario(b.id, { assumptions: r.spec.assumptions, ids: r.chosen.selected })
                    set({ mode: 'simulate' })
                    cue('simulate', sound)
                  }}
                >
                  {t('simulateBtn')}
                </button>
                <button className="btn btn-ghost" onClick={() => openPanel('optimize')}>
                  {t('whyBtn')}
                </button>
              </div>
            </div>
          )}
          {chat.slice(-6).map((m) => (
            <div key={m.id} className={`rounded-lg px-3 py-2 text-[12px] leading-relaxed whitespace-pre-line ${m.role === 'user' ? 'ms-6 bg-blue/20 text-white' : 'me-2 bg-raised/50 text-[#d8e5f6]'}`}>
              {m.text}
              {m.tools && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {m.tools.map((x, i) => (
                    <span key={i} className="chip bg-navy font-mono text-[10px] text-cyan">
                      {x.tool} · {x.ms.toFixed(1)}ms
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void submit(q)
          }}
        >
          <label htmlFor="ask" className="sr-only">
            Ask THIRVIVE
          </label>
          <input id="ask" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('askPlaceholder')} className="field flex-1" />
          <button className="btn btn-primary !px-3" aria-label="Send" disabled={busy}>
            <Send size={15} className="rtl:rotate-180" />
          </button>
        </form>
      </section>
      <MissionCard />
    </div>
  )
}
