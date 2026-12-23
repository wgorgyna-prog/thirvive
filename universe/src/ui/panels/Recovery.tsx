import { useWorld, useMission } from '../../state/derived'
import { useStore } from '../../state/store'
import { egp } from '../format'
import { Card, Note, Pill, Stat, StatusChip, useT } from '../kit'

export default function Recovery() {
  const { lang } = useT()
  const { s, b } = useWorld()
  const r = useMission('recover')
  const openPanel = useStore((st) => st.openPanel)
  const levers = s.interventions.filter((i) => i.lever === 'bill_work' || i.lever === 'accelerate')
  const overdue = b.invoices.filter((i) => i.dueDay <= b.asOfDay && (s.outstanding[i.id] ?? 0) > 0)
  const docTotal = levers.filter((i) => i.eligibility === 'eligible').reduce((a, i) => a + i.recoveredMinor, 0)
  const condTotal = levers.filter((i) => i.eligibility !== 'eligible').reduce((a, i) => a + i.recoveredMinor, 0)
  return (
    <div className="space-y-4">
      <Note>Revenue Leakage + Recovery Intelligence: collect what is owed, bill what was earned, secure required deposits. Entitlements are de-duplicated against invoices (one group per invoice). Items without documented evidence stay conditional — no customer promise is invented.</Note>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Documented recoverable" value={egp(docTotal, lang)} color="#5ff0c0" />
        <Stat label="Needs evidence" value={egp(condTotal, lang)} color="#c3b8ff" />
        <Stat label="Overdue (timing unknown)" value={egp(overdue.reduce((a, i) => a + (s.outstanding[i.id] ?? 0), 0), lang)} color="#F0B070" />
        <Stat label="Team capacity" value={b.policy.effortCapacityHours !== undefined ? `${b.policy.effortCapacityHours} h` : 'Unknown'} />
      </div>
      <Card title="Recovery candidates" pad={false}>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Code</th>
                <th>Item</th>
                <th className="text-end">Amount</th>
                <th>Cash day</th>
                <th className="text-end">Effort</th>
                <th>Eligibility</th>
              </tr>
            </thead>
            <tbody>
              {levers.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-muted">
                    No recoverable items in this business's data.
                  </td>
                </tr>
              )}
              {levers.map((i) => (
                <tr key={i.id}>
                  <td className="font-mono text-cyan">{i.code}</td>
                  <td>
                    {i.label}
                    <div className="text-[10.5px] text-faint">{i.reason}</div>
                  </td>
                  <td className="num text-end">{egp(i.recoveredMinor || Math.max(0, ...i.effects.map((e) => e.amountMinor)), lang)}</td>
                  <td className="num">{i.effects.find((e) => e.amountMinor > 0) ? `D${i.effects.find((e) => e.amountMinor > 0)!.day}` : '—'}</td>
                  <td className="num text-end">{i.effortHours} h</td>
                  <td>
                    <Pill color={i.eligibility === 'eligible' ? '#35CDA2' : i.eligibility === 'conditional' ? '#9B8CFF' : '#5d7699'} dashed={i.eligibility !== 'eligible'}>
                      {i.eligibility}
                    </Pill>
                  </td>
                </tr>
              ))}
              {overdue.map((i) => (
                <tr key={i.id}>
                  <td className="font-mono text-watch">OVD</td>
                  <td>
                    {i.customer} · {i.id} overdue {b.asOfDay - i.dueDay} days{i.disputed ? ' · disputed' : ''}
                    <div className="text-[10.5px] text-faint">Excluded from forecast until a documented promise or receipt exists</div>
                  </td>
                  <td className="num text-end">{egp(s.outstanding[i.id], lang)}</td>
                  <td>unknown</td>
                  <td />
                  <td>
                    <Pill color="#E8B75A">recovery item</Pill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {r && r.outcome !== 'NOT_APPLICABLE' && (
        <Card title="Recover Lost Revenue — optimized selection (knapsack MILP within team capacity)">
          <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
            <StatusChip status={r.chosen.status} mode={r.chosen.mode} />
            <span>
              Select <b className="font-mono text-cyan">{r.chosen.selectedCodes.join(' + ')}</b> → recovered {egp(r.recoveredMinor, lang)} using {r.chosen.selected.reduce((a, id) => a + (s.interventions.find((i) => i.id === id)?.effortHours ?? 0), 0)} h
            </span>
          </div>
          <button className="btn btn-primary mt-3" onClick={() => openPanel('optimize')}>
            Open in THIRVIVE CORE
          </button>
        </Card>
      )}
    </div>
  )
}
