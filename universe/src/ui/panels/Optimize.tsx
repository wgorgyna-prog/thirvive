import { CircleCheck, CircleX, FlaskConical, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { MISSION_TYPES, runMission, type MissionResult, type MissionType } from '../../core/missions'
import { beamSearch } from '../../core/solver/beam'
import { oracle, scoreKey } from '../../core/solver/oracle'
import { highsInstance } from '../../state/highs'
import { useActive, useActiveMissionType, useAssessment, useMission } from '../../state/derived'
import { useStore } from '../../state/store'
import { OUTCOME_COLOR, outcomeLabel } from '../shell/Analyst'
import { egp } from '../format'
import { MISSION_KEY } from '../i18n'
import { Card, CashChart, Note, Pill, Section, Stat, StatusChip, useT } from '../kit'
import { cue } from '../sound'

export function MissionPicker({ value, onChange }: { value: MissionType; onChange: (t: MissionType) => void }) {
  const { t } = useT()
  const auto = useAssessment().objective
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Mission">
      {MISSION_TYPES.map((m) => (
        <button key={m} role="radio" aria-checked={value === m} onClick={() => onChange(m)} className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition ${value === m ? 'border-blue bg-blue/25 text-white' : 'border-line text-[#bcd0ea] hover:border-[#2b5490]'}`}>
          {t(MISSION_KEY[m])}
          {auto === m && <span className="ms-1.5 rounded bg-cyan/20 px-1 text-[9.5px] text-cyan">AUTO</span>}
        </button>
      ))}
    </div>
  )
}

export function OutcomeBanner({ r }: { r: MissionResult }) {
  const { t, lang } = useT()
  const c = OUTCOME_COLOR[r.outcome]
  return (
    <div className="rounded-xl p-4" style={{ background: c + '14', boxShadow: `inset 0 0 0 1px ${c}55` }}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[15px] font-bold" style={{ color: c }}>
          {outcomeLabel(r.outcome, t)}
        </span>
        <StatusChip status={r.strict.status} mode="strict" />
        {r.diagnostic && <StatusChip status={r.diagnostic.status} mode="diagnostic" />}
      </div>
      <p className="mt-1.5 text-[12.5px] text-[#d6e4f6]">{r.spec.successCondition}</p>
      {r.outcome === 'PARTIAL' && (
        <p className="mt-1.5 text-[12.5px] text-[#ffd6b8]">
          No combination of eligible interventions meets the strict target. The best diagnostic partial plan leaves a reserve gap of <b>{egp(r.plan.reserveGapMinor, lang)}</b>. Mandatory obligations were never relaxed. {t('doNotCelebrate')}
        </p>
      )}
      {r.outcome === 'NOT_APPLICABLE' && <p className="mt-1.5 text-[12.5px] text-muted">{r.spec.reason}</p>}
      {r.spec.reason && r.outcome !== 'NOT_APPLICABLE' && <p className="mt-1 text-[11.5px] text-watch">Note: {r.spec.reason}</p>}
    </div>
  )
}

export default function Optimize() {
  const { t, lang } = useT()
  const b = useActive()
  const active = useActiveMissionType()
  const [type, setType] = useState<MissionType>(active)
  const r = useMission(type)
  const a = useAssessment()
  const set = useStore((s) => s.set)
  const choose = useStore((s) => s.choosePlan)
  const openPanel = useStore((s) => s.openPanel)
  const navigate = useStore((s) => s.navigate)
  const shock = useStore((s) => s.shockPct[b.id])
  const sound = useStore((s) => s.sound)
  const plans = useStore((s) => s.plans)
  const [injected, setInjected] = useState<MissionResult | null>(null)
  const bench = useMemo(() => {
    if (!r || r.outcome === 'NOT_APPLICABLE') return null
    const beam = beamSearch(r.snapshot, r.problem)
    let orc: { ok: boolean; codes: string } | null = null
    if (r.problem.candidates.length <= 14) {
      const o = oracle(r.snapshot, r.problem)
      const stages = r.chosen.mode === 'strict' ? r.problem.objective : r.problem.diagnostic
      const best = r.chosen.mode === 'strict' ? o.bestStrict : o.bestDiagnostic
      const ok = best ? JSON.stringify(scoreKey(r.snapshot, r.problem, best, stages)) === JSON.stringify(scoreKey(r.snapshot, r.problem, r.chosen.selected, stages)) : r.chosen.selected.length === 0
      orc = { ok: ok && (o.bestStrict === null) === (r.strict.status === 'INFEASIBLE'), codes: (best ?? []).map((id) => r.snapshot.interventions.find((i) => i.id === id)!.code).join('+') || '∅' }
    }
    return { beam, orc, n: r.problem.candidates.length }
  }, [r])
  if (!r) return <div className="text-muted">{t('loadingSolver')}</div>
  const s = r.snapshot
  const selected = r.chosen.selected.map((id) => s.interventions.find((i) => i.id === id)!)
  const existing = plans.find((p) => p.runId === r.chosen.runId && p.status === 'selected')
  return (
    <div className="space-y-4">
      <MissionPicker
        value={type}
        onChange={(m) => {
          setType(m)
          useStore.setState((st) => ({ missionOverride: { ...st.missionOverride, [b.id]: m === a.objective ? undefined : m } }))
        }}
      />
      <Card title="N01 Business state → N02 adaptive objective">
        <div className="flex flex-wrap gap-1.5">
          {a.states.map((x) => (
            <Pill key={x} color={x === a.primary ? '#65DDE6' : '#8ea7c8'}>
              {x.replace(/_/g, ' ')}
            </Pill>
          ))}
        </div>
        <p className="mt-2 text-[12.5px] text-[#d0def2]">{lang === 'ar' ? a.explanationAr : a.explanation}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-faint">
          <span>policy {a.policyVersion}</span>
          <span className="font-mono">snapshot {s.hash.slice(0, 12)}</span>
          <span>horizon {s.coverageDays} days</span>
          <span>{r.spec.assumptions.length ? `scenario: ${r.spec.assumptions.map((x) => `${x.kind} ${x.pct}% from D${x.fromDay}`).join(', ')}` : 'canonical base'}</span>
        </div>
        {type === 'decline' && (
          <label className="mt-3 block text-[12px]">
            <span className="label">Revenue decline tested: {shock ?? b.policy.revenueShock?.pct ?? 25}%</span>
            <input type="range" min={5} max={60} step={5} value={shock ?? b.policy.revenueShock?.pct ?? 25} onChange={(e) => useStore.setState((st) => ({ shockPct: { ...st.shockPct, [b.id]: Number(e.target.value) } }))} className="w-full accent-[#65DDE6]" />
          </label>
        )}
      </Card>
      <OutcomeBanner r={r} />
      {r.outcome !== 'NOT_APPLICABLE' && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Baseline low" value={egp(r.baseline.minMinor, lang)} sub={`${t('day')} ${r.baseline.minDay}`} color={r.baseline.minMinor < 0 ? '#ff8f86' : undefined} />
            <Stat label="Plan low" value={egp(r.plan.minMinor, lang)} sub={`${t('day')} ${r.plan.minDay}`} color={r.plan.reserveMet ? '#5ff0c0' : '#F0B070'} />
            <Stat label={t('remainingGap')} value={egp(r.plan.reserveGapMinor, lang)} />
            <Stat label={t('cost')} value={egp(r.plan.costMinor, lang)} sub={r.savingsMinor ? `savings ${egp(r.savingsMinor, lang, { compact: true })}` : r.recoveredMinor ? `recovered ${egp(r.recoveredMinor, lang, { compact: true })}` : undefined} />
          </div>
          <Card title="Baseline vs plan (daily)">
            <CashChart
              series={[
                { values: r.plan.path, color: r.plan.reserveMet ? '#35CDA2' : '#E8B75A', label: 'plan' },
                { values: r.baseline.path, color: '#8ea7c8', label: 'baseline', dashed: true, fill: false },
              ]}
              reserve={s.policy.reserveMinor}
              height={170}
              ariaLabel={`Plan low ${egp(r.plan.minMinor)} vs baseline ${egp(r.baseline.minMinor)}`}
            />
          </Card>
          <Card title={`${r.chosen.mode === 'strict' ? 'Recommended plan' : 'Best diagnostic partial plan'} (${selected.length})`} pad={false}>
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Intervention</th>
                    <th>Dated effect</th>
                    <th className="text-end">{t('cost')}</th>
                    <th>Requires</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-muted">
                        No intervention needed under the modeled data.
                      </td>
                    </tr>
                  )}
                  {selected.map((i) => (
                    <tr key={i.id}>
                      <td className="font-mono font-bold text-cyan">{i.code}</td>
                      <td>{i.label}</td>
                      <td className="num text-[11px]">
                        {i.effects.slice(0, 4).map((e) => `D${e.day} ${egp(e.amountMinor, lang, { sign: true, compact: true })}`).join(' · ')}
                        {i.effects.length > 4 ? ` … (${i.effects.length})` : ''}
                      </td>
                      <td className="num text-end">{egp(i.costMinor, lang)}</td>
                      <td className="text-[11px] text-muted">{i.requires}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="flex flex-wrap gap-2">
            <button
              className="btn btn-primary"
              disabled={!!existing || r.chosen.status !== 'OPTIMAL'}
              onClick={() => {
                choose(r)
                cue('approve', sound)
                openPanel('actions')
              }}
            >
              <Sparkles size={15} /> {existing ? 'Plan selected' : r.outcome === 'PARTIAL' ? 'Select diagnostic partial plan' : t('selectPlan')}
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => {
                useStore.getState().setScenario(b.id, { assumptions: r.spec.assumptions, ids: r.chosen.selected })
                set({ mode: 'simulate' })
                openPanel(null)
              }}
            >
              Show in Cash World
            </button>
            <button className="btn btn-ghost" onClick={() => navigate('lab')}>
              <FlaskConical size={15} /> {t('parallelWorlds')}
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Formal solver runs (HiGHS MILP)">
              {[r.strict, r.diagnostic].filter(Boolean).map((run) => (
                <div key={run!.runId} className="mb-3 last:mb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip status={run!.status} mode={run!.mode} />
                    <span className="font-mono text-[10.5px] text-faint">{run!.runId}</span>
                    <span className="num text-[10.5px] text-faint">{run!.elapsedMs.toFixed(1)} ms</span>
                  </div>
                  <table className="tbl mt-1.5">
                    <thead>
                      <tr>
                        <th>Lexicographic stage</th>
                        <th>Status</th>
                        <th className="text-end">Objective</th>
                      </tr>
                    </thead>
                    <tbody>
                      {run!.stages.map((st, i) => (
                        <tr key={i}>
                          <td className="font-mono text-[11px]">{st.name}</td>
                          <td>{st.raw}</td>
                          <td className="num text-end">{st.objective === null ? '—' : st.objective.toLocaleString('en-US', { maximumFractionDigits: 2 })}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{run!.proof}</p>
                </div>
              ))}
            </Card>
            <Card title={t('verification')}>
              <ul className="space-y-1.5">
                {r.verification.checks.map((c) => (
                  <li key={c.name} className="flex items-start gap-2 text-[12px]">
                    {c.ok ? <CircleCheck size={15} className="mt-px shrink-0 text-safe" /> : <CircleX size={15} className="mt-px shrink-0 text-critical" />}
                    <span>
                      <span className="text-white">{c.name}</span> <span className="text-muted">— {c.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
              {bench && (
                <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-[12px]">
                  {bench.orc && (
                    <div className="flex items-start gap-2">
                      {bench.orc.ok ? <CircleCheck size={15} className="mt-px text-safe" /> : <CircleX size={15} className="mt-px text-critical" />}
                      <span>
                        Exact enumeration oracle ({bench.n} candidates, {2 ** bench.n} subsets): best {bench.orc.codes} — {bench.orc.ok ? 'matches HiGHS objective vector' : 'MISMATCH'}
                      </span>
                    </div>
                  )}
                  <div className="flex items-start gap-2 text-muted">
                    <span className="mt-0.5 font-mono text-[10px] text-watch">BENCH</span>
                    <span>
                      Design 3 Beam Search (heuristic): {bench.beam.selectedCodes.join('+') || '∅'} · status {bench.beam.status} (never claims optimality) · {bench.beam.elapsedMs.toFixed(1)} ms
                    </span>
                  </div>
                </div>
              )}
            </Card>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Card title={`N03 ${t('constraints')}`}>
              <ul className="space-y-1 text-[12px]">
                {r.chosen.constraints.map((c) => (
                  <li key={c}>• {c}</li>
                ))}
                <li>• Mandatory obligations (payroll, tax, contractual) fixed — never decision variables</li>
                <li>• Moves reverse the original dated event and reinsert it; fees and repayments included</li>
              </ul>
            </Card>
            <Card title={`N04 discovered interventions · ${t('excluded')} (${r.problem.excluded.length})`}>
              <div className="mb-2 text-[11.5px] text-muted">
                {r.problem.candidates.length} eligible candidates: {r.problem.candidates.map((id) => s.interventions.find((i) => i.id === id)!.code).join(', ') || 'none'}
              </div>
              <ul className="space-y-1.5 text-[12px]">
                {r.problem.excluded.length === 0 && <li className="text-muted">None excluded.</li>}
                {r.problem.excluded.map((x) => (
                  <li key={x.id}>
                    <span className="font-mono font-semibold text-violet">{x.code}</span> <span className="text-muted">— {x.reason}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <Card title={`N07 ${t('alternatives')} — autonomous counterfactual worlds`} pad={false}>
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>World</th>
                    <th>Interventions</th>
                    <th className="text-end">{t('minCash')}</th>
                    <th>{t('firstBreach')}</th>
                    <th className="text-end">Ending</th>
                    <th className="text-end">{t('cost')}</th>
                  </tr>
                </thead>
                <tbody>
                  {r.alternatives.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <div className="font-semibold text-white">{x.title}</div>
                        <div className="text-[10.5px] text-faint">{x.note}</div>
                      </td>
                      <td className="font-mono text-[11px] text-cyan">{x.codes.join('+') || '—'}</td>
                      <td className="num text-end" style={{ color: x.eval.minMinor < 0 ? '#ff8f86' : x.eval.reserveMet ? '#5ff0c0' : '#F0B070' }}>
                        {egp(x.eval.minMinor, lang)}
                      </td>
                      <td className="num">{x.eval.firstBreachDay ? `D${x.eval.firstBreachDay}` : '—'}</td>
                      <td className="num text-end">{egp(x.eval.endingMinor, lang, { compact: true })}</td>
                      <td className="num text-end">{egp(x.eval.costMinor, lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          {r.stress && (
            <Card title={`N08 ${t('stress')} — plan held fixed`}>
              <div className="grid gap-4 md:grid-cols-[1fr_220px]">
                <table className="tbl">
                  <tbody>
                    {r.stress.cases.map((c) => (
                      <tr key={c.id}>
                        <td>{c.label}</td>
                        <td className="num text-end" style={{ color: c.minMinor < 0 ? '#ff8f86' : c.reserveMet ? '#5ff0c0' : '#F0B070' }}>
                          {egp(c.minMinor, lang)}
                        </td>
                        <td>{c.reserveMet ? <Pill color="#35CDA2">holds</Pill> : <Pill color="#F08B46">breach D{c.firstBreachDay}</Pill>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Section title={`Seeded Monte Carlo (${r.stress.monteCarlo.samples}, seed ${r.stress.monteCarlo.seed})`}>
                  <div className="num space-y-0.5 text-[12px]">
                    <div>P5 low {egp(r.stress.monteCarlo.p5, lang)}</div>
                    <div>P50 low {egp(r.stress.monteCarlo.p50, lang)}</div>
                    <div>P95 low {egp(r.stress.monteCarlo.p95, lang)}</div>
                    <div>Breach share {(r.stress.monteCarlo.breachShare * 100).toFixed(0)}%</div>
                  </div>
                  <p className="text-[10.5px] text-faint">{r.stress.monteCarlo.note}</p>
                </Section>
              </div>
            </Card>
          )}
          <Card title="Solver honesty test (T11)">
            <p className="text-[12px] text-muted">Inject an inconclusive solver status to confirm no optimality or infeasibility is claimed.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {['Time limit reached', 'Unknown'].map((st) => (
                <button key={st} className="btn btn-ghost" disabled={!highsInstance} onClick={() => setInjected(runMission(highsInstance!, b, type, { injectStatus: st }))}>
                  Inject “{st}”
                </button>
              ))}
            </div>
            {injected && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                <StatusChip status={injected.strict.status} /> outcome <b>{injected.outcome}</b> · targetMet {String(injected.strict.targetMet)} · “{injected.strict.proof}”
              </div>
            )}
          </Card>
          <details className="rounded-xl border border-line bg-navy/50 p-3">
            <summary className="cursor-pointer text-[12.5px] font-semibold text-white">Mathematical model (CPLEX LP, last lexicographic stage)</summary>
            <Note>
              C(t) = B(t) + Σᵢ Eᵢ(t)·xᵢ, xᵢ ∈ {'{0,1}'}. Constraints only on event days (cash is piecewise-constant between them, so this is exact).
            </Note>
            <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-ink p-3 font-mono text-[10.5px] leading-relaxed text-[#9fc3e6]">{r.chosen.model ?? '—'}</pre>
          </details>
        </>
      )}
    </div>
  )
}
