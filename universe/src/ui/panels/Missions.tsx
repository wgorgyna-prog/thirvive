import { type MissionType, MISSION_TYPES } from '../../core/missions'
import { useActive, useAssessment, useMission } from '../../state/derived'
import { useStore } from '../../state/store'
import { OUTCOME_COLOR, outcomeLabel } from '../shell/Analyst'
import { egp } from '../format'
import { MISSION_KEY } from '../i18n'
import { Note, StatusChip, useT } from '../kit'

function MissionRow({ type }: { type: MissionType }) {
  const { t, lang } = useT()
  const b = useActive()
  const r = useMission(type)
  const auto = useAssessment().objective
  const override = useStore((s) => s.missionOverride[b.id])
  const current = (override ?? auto) === type
  return (
    <div className={`rounded-xl border p-4 ${current ? 'border-blue bg-blue/10' : 'border-line bg-surface/60'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[14px] font-semibold text-white">{t(MISSION_KEY[type])}</h3>
        {auto === type && <span className="chip bg-cyan/15 text-cyan">AUTO</span>}
        {current && <span className="chip bg-blue/25 text-white">current</span>}
        {r && (
          <span className="chip ms-auto" style={{ background: OUTCOME_COLOR[r.outcome] + '22', color: OUTCOME_COLOR[r.outcome] }}>
            {outcomeLabel(r.outcome, t)}
          </span>
        )}
      </div>
      {!r ? (
        <p className="mt-2 text-[12px] text-muted">{t('solving')}</p>
      ) : (
        <>
          <p className="mt-1.5 text-[12px] text-[#cfdcf0]">{r.outcome === 'NOT_APPLICABLE' ? r.spec.reason : r.spec.successCondition}</p>
          {r.outcome !== 'NOT_APPLICABLE' && (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">
              <StatusChip status={r.chosen.status} mode={r.chosen.mode} />
              <span>plan {r.chosen.selectedCodes.join('+') || '∅'}</span>
              <span>
                low {egp(r.baseline.minMinor, lang, { compact: true })} → {egp(r.plan.minMinor, lang, { compact: true })}
              </span>
              {r.plan.reserveGapMinor > 0 && <span className="text-watch">gap {egp(r.plan.reserveGapMinor, lang, { compact: true })}</span>}
              {r.savingsMinor > 0 && <span>savings {egp(r.savingsMinor, lang, { compact: true })}</span>}
              {r.recoveredMinor > 0 && <span>recovered {egp(r.recoveredMinor, lang, { compact: true })}</span>}
              <span>{r.problem.candidates.length} candidates · {r.problem.excluded.length} excluded</span>
            </div>
          )}
          <div className="mt-3 flex gap-2">
            <button
              className="btn btn-ghost"
              disabled={r.outcome === 'NOT_APPLICABLE'}
              onClick={() => {
                useStore.setState((s) => ({ missionOverride: { ...s.missionOverride, [b.id]: type === auto ? undefined : type } }))
                useStore.getState().openPanel('optimize')
              }}
            >
              Open in THIRVIVE CORE
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default function Missions() {
  return (
    <div className="space-y-3">
      <Note>Six data-driven mission types share one formal engine. Applicability, objective, constraints and interventions come from this business's data and confirmed policy — change the data and the missions change. Success means the defined financial condition is met, not a progress bar.</Note>
      {MISSION_TYPES.map((m) => (
        <MissionRow key={m} type={m} />
      ))}
    </div>
  )
}
