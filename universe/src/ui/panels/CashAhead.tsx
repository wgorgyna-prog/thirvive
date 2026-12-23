import { useHorizonKpis } from '../shell/Kpis'
import { egp, monthLabel } from '../format'
import { Bars, Card, CashChart, Note, useT } from '../kit'

export default function CashAhead() {
  const { t, lang } = useT()
  const { m12 } = useHorizonKpis()
  const rows = m12.rows
  const unknown = rows.filter((r) => !r.known).length
  return (
    <div className="space-y-4">
      <p className="text-[12.5px] text-muted">12 months · monthly aggregation of the same daily event engine (recurring commitments, seasonality, hiring and capex plans when confirmed).</p>
      {unknown > 0 && (
        <Note tone="warn">
          {unknown} of 12 months are beyond this business's modeled data ({m12.snapshot.coverageDays} days). They are shown as <b>unknown</b>, never as zero. Import or add recurring commitments to extend coverage.
        </Note>
      )}
      <Card title="Monthly inflows / outflows">
        <Bars rows={rows.map((r) => ({ label: monthLabel(r.key, lang), in: r.inflows, out: r.outflows }))} ariaLabel="Monthly inflows and outflows" />
      </Card>
      <Card title="Month-end cash">
        <CashChart series={[{ values: rows.map((r) => r.closing), color: '#9B8CFF', label: 'closing' }]} reserve={m12.snapshot.policy.reserveMinor} height={150} xLabels={rows.map((r) => monthLabel(r.key, lang))} ariaLabel="Month-end cash for 12 months" />
      </Card>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="tbl">
          <thead>
            <tr>
              <th>Month</th>
              <th className="text-end">{t('inflows')}</th>
              <th className="text-end">{t('outflows')}</th>
              <th className="text-end">{t('closing')}</th>
              <th className="text-end">{t('minCash')}</th>
              <th>Top drivers</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{monthLabel(r.key, lang)}</td>
                <td className="num text-end text-safe">{r.known ? egp(r.inflows, lang) : t('unknown')}</td>
                <td className="num text-end text-pressure">{r.known ? egp(r.outflows, lang) : t('unknown')}</td>
                <td className="num text-end">{r.known ? egp(r.closing, lang) : t('unknown')}</td>
                <td className="num text-end" style={{ color: r.minDaily !== null && r.minDaily < m12.snapshot.policy.reserveMinor ? '#F0B070' : undefined }}>
                  {r.known ? egp(r.minDaily, lang) : '—'}
                </td>
                <td className="text-[11px] text-muted">
                  {Object.entries(r.byKind)
                    .sort((a, b) => Math.abs(b[1]!) - Math.abs(a[1]!))
                    .slice(0, 3)
                    .map(([k, v]) => `${k} ${egp(v!, lang, { compact: true })}`)
                    .join(' · ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
