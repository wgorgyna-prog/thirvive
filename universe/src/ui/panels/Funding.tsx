import { dateOfDay } from '../../core/money'
import { useActive, useSnapshot } from '../../state/derived'
import { useStore } from '../../state/store'
import { egp, shortDate } from '../format'
import { Card, Note, Pill, useT } from '../kit'

const LADDER = ['hypothetical', 'discussion', 'term_sheet', 'committed', 'received'] as const

export default function Funding() {
  const { lang } = useT()
  const b = useActive()
  const s = useSnapshot(b)
  const update = useStore((st) => st.updateBusiness)
  return (
    <div className="space-y-4">
      <Note>Financing is not revenue. Each facility moves through hypothetical → discussion → term sheet → committed → received. Only enabled, committed facilities within the debt policy are eligible for optimization; repayments and costs are always included.</Note>
      <Card title="Debt policy">
        <div className="flex flex-wrap items-center gap-4 text-[12.5px]">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={b.policy.allowDebt} onChange={(e) => update(b.id, (x) => ({ ...x, policy: { ...x.policy, allowDebt: e.target.checked } }), `Debt policy allowDebt=${e.target.checked}`)} className="accent-[#2f7bff]" />
            New debt permitted
          </label>
          <label className="flex items-center gap-2">
            Limit (EGP)
            <input type="number" className="field !w-36" value={b.policy.maxDebtMinor / 100} onChange={(e) => update(b.id, (x) => ({ ...x, policy: { ...x.policy, maxDebtMinor: Math.round(Number(e.target.value) * 100) } }), `Debt limit → ${e.target.value}`)} />
          </label>
        </div>
      </Card>
      {b.facilities.length === 0 && <p className="text-[12.5px] text-muted">No funding facilities on record. None are assumed.</p>}
      {b.facilities.map((f) => {
        const iv = s.interventions.find((i) => i.id === `FAC:${f.id}`)
        return (
          <Card
            key={f.id}
            title={`${f.alias ? f.alias + ' · ' : ''}${f.lender}`}
            action={
              <label className="flex items-center gap-2 text-[12px]">
                <input type="checkbox" checked={f.enabled} onChange={(e) => update(b.id, (x) => ({ ...x, facilities: x.facilities.map((y) => (y.id === f.id ? { ...y, enabled: e.target.checked } : y)) }), `Facility ${f.id} ${e.target.checked ? 'enabled as verified conditional facility' : 'disabled'}`)} className="accent-[#2f7bff]" />
                Enabled
              </label>
            }
          >
            <div className="flex flex-wrap gap-1">
              {LADDER.map((l) => (
                <span key={l} className={`chip ${l === f.status ? 'bg-blue/30 text-white' : LADDER.indexOf(l) < LADDER.indexOf(f.status) ? 'bg-safe/15 text-safe' : 'bg-navy text-faint'}`}>
                  {l.replace('_', ' ')}
                </span>
              ))}
            </div>
            <div className="mt-3 grid gap-3 text-[12.5px] sm:grid-cols-3">
              <div>
                <div className="label">Draw</div>
                <div className="num font-semibold">
                  {egp(f.drawMinor, lang)} · {shortDate(dateOfDay(b.startDate, f.drawDay), lang)}
                </div>
              </div>
              <div>
                <div className="label">Economic cost</div>
                <div className="num font-semibold">{egp(f.costMinor, lang)}</div>
              </div>
              <div>
                <div className="label">Eligibility</div>
                {iv ? <Pill color={iv.eligibility === 'eligible' ? '#35CDA2' : iv.eligibility === 'conditional' ? '#9B8CFF' : '#5d7699'}>{iv.eligibility}</Pill> : <Pill>received</Pill>}
                <div className="text-[11px] text-muted">{iv?.reason}</div>
              </div>
            </div>
            <div className="mt-3">
              <div className="label mb-1">Repayment schedule ({f.repayments.length})</div>
              <div className="flex flex-wrap gap-1.5">
                {f.repayments.slice(0, 12).map((r) => (
                  <span key={r.day} className="chip num bg-navy text-[#cfe0f7]">
                    D{r.day} {egp(r.amountMinor, lang, { compact: true })}
                  </span>
                ))}
                {f.repayments.length > 12 && <span className="chip bg-navy text-faint">+{f.repayments.length - 12}</span>}
              </div>
            </div>
          </Card>
        )
      })}
    </div>
  )
}
