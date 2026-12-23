import { useState } from 'react'
import { reconcile } from '../../core/governance'
import { M } from '../../core/money'
import { useActive, useSnapshot } from '../../state/derived'
import { useStore } from '../../state/store'
import { egp } from '../format'
import { Card, Note, Pill, useT } from '../kit'
import { cue } from '../sound'

export default function Outcomes() {
  const { t, lang } = useT()
  const b = useActive()
  const s = useSnapshot(b)
  const actions = useStore((st) => st.actions).filter((a) => a.businessId === b.id)
  const record = useStore((st) => st.recordSettlement)
  const sound = useStore((st) => st.sound)
  const targets = [...b.invoices.map((i) => ({ type: 'invoice' as const, id: i.id, label: `${i.customer} · ${i.id}`, rem: s.outstanding[i.id] ?? 0 })), ...b.bills.map((x) => ({ type: 'bill' as const, id: x.id, label: `${x.supplier} · ${x.id}`, rem: s.outstanding[x.id] ?? 0 }))]
  const [target, setTarget] = useState(targets[0]?.id ?? '')
  const [amount, setAmount] = useState(20000)
  const [day, setDay] = useState(40)
  const [verified, setVerified] = useState(true)
  const tg = targets.find((x) => x.id === target)
  return (
    <div className="space-y-4">
      <Note>Outcomes are reconciled only against independent settlement evidence. “Sent” is not “paid”. Recording a verified settlement updates the canonical snapshot, re-forecasts, invalidates stale plans and approvals, and re-optimizes.</Note>
      <Card title={t('recordSettlement') + ' (synthetic bank receipt)'}>
        {targets.length === 0 ? (
          <p className="text-[12px] text-muted">No invoices or bills to settle.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-[1fr_130px_90px_auto_auto]">
            <select className="field" value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Target">
              {targets.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label} — outstanding {egp(x.rem, lang)}
                </option>
              ))}
            </select>
            <input className="field" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} aria-label="Amount EGP" />
            <input className="field" type="number" value={day} onChange={(e) => setDay(Number(e.target.value))} aria-label="Day" />
            <label className="flex items-center gap-1.5 text-[12px]">
              <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} className="accent-[#2f7bff]" /> verified
            </label>
            <button
              className="btn btn-primary"
              disabled={!tg || amount <= 0 || M(amount) > tg.rem}
              onClick={() => {
                if (!tg) return
                record(b.id, { id: `SET-${tg.id}-${Date.now().toString(36).slice(-4)}`, target: { type: tg.type, id: tg.id }, day, amountMinor: M(amount), evidenceIds: ['EV-BANK-SYN'], verified })
                cue('verified', sound)
              }}
            >
              Record
            </button>
          </div>
        )}
        {tg && M(amount) > tg.rem && <p className="mt-2 text-[11.5px] text-critical">Exceeds outstanding balance — settled invoices cannot be collected twice.</p>}
        {b.fixtureId && <p className="mt-2 text-[11px] text-faint">Regression S17 / T08: record EGP 20,000 on day 40 against AR-A-49 → B+C low becomes +15,000 (not −5,000); 5,000 remains outstanding.</p>}
      </Card>
      <Card title="Settlements (actual ledger, append-only)" pad={false}>
        <table className="tbl">
          <thead>
            <tr>
              <th>ID</th>
              <th>Target</th>
              <th>{t('day')}</th>
              <th className="text-end">Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {b.settlements.length === 0 && (
              <tr>
                <td colSpan={5} className="text-muted">
                  None recorded.
                </td>
              </tr>
            )}
            {b.settlements.map((x) => (
              <tr key={x.id}>
                <td className="font-mono text-[11px]">{x.id}</td>
                <td>{x.target.id}</td>
                <td className="num">D{x.day}</td>
                <td className="num text-end">{egp(x.amountMinor, lang)}</td>
                <td>{x.verified ? <Pill color="#35CDA2">verified</Pill> : <Pill color="#E8B75A">unverified — ignored</Pill>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="Action outcomes (independent reconciliation)" pad={false}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Action</th>
              <th>Status</th>
              <th className="text-end">Expected</th>
              <th className="text-end">Verified</th>
              <th className="text-end">Remaining</th>
              <th>Attribution</th>
            </tr>
          </thead>
          <tbody>
            {actions.length === 0 && (
              <tr>
                <td colSpan={6} className="text-muted">
                  No actions.
                </td>
              </tr>
            )}
            {actions.map((a) => {
              const o = reconcile(a, b, s.interventions.find((i) => i.id === a.interventionId))
              return (
                <tr key={a.id}>
                  <td className="font-mono text-[11px] text-cyan">{a.code}</td>
                  <td>
                    <Pill color={o.status === 'verified' ? '#35CDA2' : o.status === 'partial' ? '#E8B75A' : '#8ea7c8'}>{o.status}</Pill> <span className="text-[10.5px] text-faint">{a.status}</span>
                  </td>
                  <td className="num text-end">{egp(o.expectedMinor, lang)}</td>
                  <td className="num text-end">{egp(o.verifiedMinor, lang)}</td>
                  <td className="num text-end">{egp(o.remainingMinor, lang)}</td>
                  <td className="text-[11px] text-muted">{o.attribution}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Card>
    </div>
  )
}
