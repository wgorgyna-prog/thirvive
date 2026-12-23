import { useWorld, useMission } from '../../state/derived'
import { useStore } from '../../state/store'
import { OutcomeBanner } from './Optimize'
import { egp } from '../format'
import { Card, Note, Pill, useT } from '../kit'

export default function Protection() {
  const { lang, t } = useT()
  const { s, world } = useWorld()
  const r = useMission('protect')
  const openPanel = useStore((st) => st.openPanel)
  const plans = useStore((st) => st.plans).filter((p) => p.businessId === s.businessId)
  const mandatory = s.events.filter((e) => e.mandatory && e.amountMinor < 0)
  return (
    <div className="space-y-4">
      <Note>Cash Protection uses legitimate change paths only. Mandatory obligations (payroll, tax, contractual) are hard constraints and are never deferred automatically.</Note>
      {r && <OutcomeBanner r={r} />}
      <Card title={`Protected obligations (${mandatory.length})`} pad={false}>
        <div className="max-h-72 overflow-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>{t('day')}</th>
                <th>Obligation</th>
                <th className="text-end">Amount</th>
                <th className="text-end">Cash after (live)</th>
                <th className="text-end">Cash after (plan)</th>
              </tr>
            </thead>
            <tbody>
              {mandatory.map((e) => (
                <tr key={e.id}>
                  <td className="num">D{e.day}</td>
                  <td>
                    {e.label} <span className="text-[10.5px] text-faint">{e.kind}</span>
                  </td>
                  <td className="num text-end">{egp(e.amountMinor, lang)}</td>
                  <td className="num text-end" style={{ color: world.ev.path[e.day - 1] < 0 ? '#ff8f86' : undefined }}>
                    {egp(world.ev.path[e.day - 1], lang)}
                  </td>
                  <td className="num text-end" style={{ color: r && r.plan.path[e.day - 1] < s.policy.reserveMinor ? '#F0B070' : '#5ff0c0' }}>
                    {r ? egp(r.plan.path[e.day - 1], lang) : '…'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Recovery + Protection plan (Module 12)">
        {plans.length === 0 ? (
          <p className="text-[12px] text-muted">No plan frozen yet. Select a plan in THIRVIVE CORE to freeze it against its baseline snapshot.</p>
        ) : (
          plans.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2 border-b border-line/60 py-2 text-[12px] last:border-0">
              <b className="font-mono text-cyan">{p.codes.join('+') || '∅'}</b>
              <span>{p.mission}</span>
              <Pill color={p.status === 'selected' ? '#35CDA2' : p.status === 'needs_refresh' ? '#E8B75A' : '#5d7699'}>{p.status === 'needs_refresh' ? t('needsRefresh') : p.status}</Pill>
              <span className="text-muted">
                low {egp(p.expectedMinMinor, lang)} · gap {egp(p.reserveGapMinor, lang)} · snap {p.snapshotHash.slice(0, 8)}
              </span>
            </div>
          ))
        )}
        <button className="btn btn-primary mt-3" onClick={() => openPanel('optimize')}>
          {t('openCore')}
        </button>
      </Card>
    </div>
  )
}
