import { useActive } from '../../state/derived'
import { useStore } from '../../state/store'
import { useHorizonKpis } from '../shell/Kpis'
import { egp, monthLabel } from '../format'
import { Card, CashChart, Note, Stat, useT } from '../kit'

export default function Outlook() {
  const { lang } = useT()
  const b = useActive()
  const update = useStore((s) => s.updateBusiness)
  const { m36 } = useHorizonKpis()
  const rows = m36.rows
  const known = rows.filter((r) => r.known)
  const g = b.policy.growthRatePct
  const inf = b.policy.costInflationPct
  return (
    <div className="space-y-4">
      <Note>Strategic Outlook (24–36 months) is explicitly assumption-driven. Months 13–36 apply the growth and inflation assumptions below to recurring revenue and cost rules; they are labeled "expected", never confirmed.</Note>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Modeled months" value={`${known.length} / 36`} />
        <Stat label="Month 24 cash" value={rows[23].known ? egp(rows[23].closing, lang, { compact: true }) : 'Unknown'} />
        <Stat label="Month 36 cash" value={rows[35].known ? egp(rows[35].closing, lang, { compact: true }) : 'Unknown'} />
        <Stat label="Lowest month-end" value={known.length ? egp(Math.min(...known.map((r) => r.minDaily ?? Infinity)), lang, { compact: true }) : 'Unknown'} />
      </div>
      <Card title="36-month path">
        <CashChart series={[{ values: rows.map((r) => r.closing), color: '#9B8CFF', label: 'closing' }]} reserve={b.policy.reserveMinor} height={190} xLabels={rows.map((r, i) => (i % 6 === 0 ? monthLabel(r.key, lang) : ''))} ariaLabel="36-month cash outlook" />
      </Card>
      <Card title="Assumptions (owner-confirmed policy)">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-[12px]">
            <span className="label">Annual revenue growth %</span>
            <input type="number" className="field mt-1" value={g ?? ''} placeholder="unknown" onChange={(e) => update(b.id, (x) => ({ ...x, policy: { ...x.policy, growthRatePct: e.target.value === '' ? undefined : Number(e.target.value), policyVersion: x.policy.policyVersion + '+' } }), `Growth assumption → ${e.target.value}%`)} />
          </label>
          <label className="text-[12px]">
            <span className="label">Annual cost inflation %</span>
            <input type="number" className="field mt-1" value={inf ?? ''} placeholder="unknown" onChange={(e) => update(b.id, (x) => ({ ...x, policy: { ...x.policy, costInflationPct: e.target.value === '' ? undefined : Number(e.target.value), policyVersion: x.policy.policyVersion + '+' } }), `Inflation assumption → ${e.target.value}%`)} />
          </label>
        </div>
        <p className="mt-2 text-[11px] text-faint">Changing an assumption creates a new data revision; plans bound to older snapshots are marked Needs Refresh.</p>
      </Card>
    </div>
  )
}
