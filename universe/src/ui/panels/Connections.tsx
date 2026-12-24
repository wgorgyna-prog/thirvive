import { useState } from 'react'
import { applyImport, parseCSV, TEMPLATE_CSV, validateRows, type ImportRow } from '../../core/importer'
import { useActive } from '../../state/derived'
import { useStore } from '../../state/store'
import { egp } from '../format'
import { Card, Note, Pill, useT } from '../kit'

const ST: Record<string, string> = { valid: '#35CDA2', duplicate: '#65DDE6', review: '#E8B75A', error: '#EF6969' }

export default function Connections() {
  const { lang } = useT()
  const b = useActive()
  const update = useStore((s) => s.updateBusiness)
  const [text, setText] = useState('')
  const [rows, setRows] = useState<ImportRow[]>([])
  const [msg, setMsg] = useState('')
  const validate = (t: string) => {
    setText(t)
    setRows(validateRows(b, parseCSV(t)))
  }
  const onFile = async (f: File) => {
    if (/\.xlsx?$/i.test(f.name)) {
      const XLSX = await import('xlsx')
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' })
      validate(XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]))
    } else validate(await f.text())
  }
  return (
    <div className="space-y-4">
      <Card title="Import CSV / Excel (Module 25 → 27 pipeline)">
        <p className="text-[12px] text-muted">Rows pass validation and identity resolution: an existing ID is a duplicate representation (never counted twice); a near match without ID is routed to review.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <label className="btn btn-primary cursor-pointer">
            Choose file (.csv, .xlsx)
            <input type="file" accept=".csv,.xlsx,.xls" className="sr-only" onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])} />
          </label>
          <button className="btn btn-ghost" onClick={() => validate(TEMPLATE_CSV)}>
            Load template rows
          </button>
          <a className="btn btn-ghost" download="thirvive-import-template.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE_CSV)}`}>
            Download template
          </a>
        </div>
        <textarea className="field mt-3 h-28 font-mono text-[11px]" value={text} onChange={(e) => validate(e.target.value)} placeholder="type,id,counterparty,amount_egp,date,kind,certainty,mandatory,target" aria-label="CSV text" />
        {rows.length > 0 && (
          <>
            <div className="mt-3 overflow-x-auto rounded-lg border border-line">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Line</th>
                    <th>Type</th>
                    <th>ID</th>
                    <th>Counterparty</th>
                    <th className="text-end">Amount</th>
                    <th>Day</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.line}>
                      <td className="num">{r.line}</td>
                      <td>{r.type}</td>
                      <td className="font-mono text-[11px]">{r.id}</td>
                      <td>{r.counterparty}</td>
                      <td className="num text-end">{isFinite(r.amountMinor) ? egp(r.amountMinor, lang) : '—'}</td>
                      <td className="num">{isFinite(r.day) ? r.day : '—'}</td>
                      <td>
                        <Pill color={ST[r.status]}>{r.status}</Pill> <span className="text-[11px] text-muted">{r.message}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              className="btn btn-primary mt-3"
              disabled={!rows.some((r) => r.status === 'valid')}
              onClick={() => {
                const n = rows.filter((r) => r.status === 'valid').length
                update(b.id, (x) => applyImport(x, rows), `CSV import: ${n} rows`)
                setMsg(`Imported ${n} valid rows. Duplicates, review items and errors were not imported.`)
                setRows([])
                setText('')
              }}
            >
              Import {rows.filter((r) => r.status === 'valid').length} valid rows
            </button>
          </>
        )}
        {msg && <p className="mt-2 text-[12px] text-safe">{msg}</p>}
      </Card>
      <Card title="Connectors">
        <Note tone="warn">Prototype equivalents only. No real bank, accounting, CRM or payment connection exists in this build; nothing is transmitted.</Note>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {[
            ['Manual / CSV / Excel', 'Active — working import above'],
            ['Bank feed', 'Simulated — synthetic settlements via Outcomes'],
            ['Accounting (e.g. QuickBooks/Xero)', 'Planned — production OAuth required'],
            ['CRM / payments', 'Planned — least-privilege scopes'],
          ].map(([n, s]) => (
            <div key={n} className="rounded-lg border border-line px-3 py-2 text-[12px]">
              <div className="font-semibold text-white">{n}</div>
              <div className="text-muted">{s}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
