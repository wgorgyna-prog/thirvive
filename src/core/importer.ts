// Module 25 — CSV/Excel import with validation. Rows pass through identity resolution: an existing ID
// is a duplicate representation (not double-counted); a near match without ID is routed to review.
import { M, dayOfDate } from './money.ts'
import type { Business, Certainty, EventKind } from './types.ts'

export function parseCSV(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') ((cell += '"'), i++)
      else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === ',') (row.push(cell), (cell = ''))
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      if (row.some((x) => x.trim() !== '')) rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  row.push(cell)
  if (row.some((x) => x.trim() !== '')) rows.push(row)
  if (rows[0]?.[0]) rows[0][0] = rows[0][0].replace(/^\uFEFF/, '')
  return rows
}

export type ImportType = 'invoice' | 'bill' | 'event' | 'settlement'
export interface ImportRow {
  line: number
  type: ImportType
  id: string
  counterparty: string
  amountMinor: number
  day: number
  kind: EventKind
  certainty: Certainty
  mandatory: boolean
  target?: string
  status: 'valid' | 'duplicate' | 'review' | 'error'
  message: string
}

export const TEMPLATE_CSV = 'type,id,counterparty,amount_egp,date,kind,certainty,mandatory,target\ninvoice,INV-1001,Acme Co,45000,2027-02-15,receivable,confirmed,false,\nbill,BILL-77,Paper Supplier,12000,2027-02-01,payable,confirmed,false,\nevent,RENT-FEB,Landlord,-15000,2027-02-01,rent,confirmed,true,\nsettlement,SET-1,Acme Co,20000,2027-01-20,receipt,actual,false,INV-1001\n'

export function validateRows(b: Business, rows: string[][]): ImportRow[] {
  if (!rows.length) return []
  const h = rows[0].map((x) => x.trim().toLowerCase())
  const col = (r: string[], k: string) => (h.indexOf(k) >= 0 ? (r[h.indexOf(k)] ?? '').trim() : '')
  const existing = new Set([...b.invoices.map((i) => i.id), ...b.bills.map((i) => i.id), ...b.events.map((i) => i.id), ...b.settlements.map((s) => s.id)])
  const seen = new Set<string>()
  return rows.slice(1).map((r, k) => {
    const type = col(r, 'type') as ImportType
    const id = col(r, 'id')
    const amt = Number(col(r, 'amount_egp').replace(/[, ]/g, ''))
    const date = col(r, 'date')
    const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? dayOfDate(b.startDate, date) : NaN
    const base: ImportRow = { line: k + 2, type, id, counterparty: col(r, 'counterparty'), amountMinor: M(amt), day, kind: (col(r, 'kind') || 'operating') as EventKind, certainty: (col(r, 'certainty') || 'confirmed') as Certainty, mandatory: col(r, 'mandatory') === 'true', target: col(r, 'target') || undefined, status: 'valid', message: 'OK' }
    if (!['invoice', 'bill', 'event', 'settlement'].includes(type)) return { ...base, status: 'error', message: `Unknown type "${type}"` }
    if (!id) return { ...base, status: 'error', message: 'Missing id' }
    if (!isFinite(amt) || amt === 0) return { ...base, status: 'error', message: 'Amount must be a non-zero number' }
    if (!isFinite(day)) return { ...base, status: 'error', message: 'Date must be YYYY-MM-DD' }
    if ((type === 'invoice' || type === 'bill' || type === 'settlement') && amt < 0) return { ...base, status: 'error', message: 'Invoice/bill/settlement amounts must be positive' }
    if (type === 'settlement' && !base.target) return { ...base, status: 'error', message: 'Settlement needs target invoice/bill id' }
    if (type === 'settlement' && base.target && !b.invoices.some((i) => i.id === base.target) && !b.bills.some((x) => x.id === base.target) && !rows.some((rr) => col(rr, 'id') === base.target)) return { ...base, status: 'error', message: `Target ${base.target} not found` }
    if (existing.has(id) || seen.has(id)) return { ...base, status: 'duplicate', message: 'Same ID already exists — duplicate representation, not counted twice' }
    seen.add(id)
    const near = type === 'invoice' ? b.invoices.find((i) => i.customer === base.counterparty && i.amountMinor === base.amountMinor && Math.abs(i.dueDay - day) <= 10) : type === 'bill' ? b.bills.find((i) => i.supplier === base.counterparty && i.amountMinor === base.amountMinor && Math.abs(i.dueDay - day) <= 10) : undefined
    if (near) return { ...base, status: 'review', message: `Possible duplicate of ${near.id} — routed to review, not imported` }
    return base
  })
}

export function applyImport(b: Business, rows: ImportRow[]): Business {
  const ok = rows.filter((r) => r.status === 'valid')
  const evId = `EV-IMPORT-${b.revision + 1}`
  const n: Business = { ...b, revision: b.revision + 1, evidence: [...b.evidence, { id: evId, label: `CSV import (${ok.length} rows)`, source: 'csv', tier: 'documented', receivedDay: b.asOfDay, rawHash: `csv-${b.revision + 1}` }] }
  for (const r of ok) {
    if (r.type === 'invoice') n.invoices = [...n.invoices, { id: r.id, customer: r.counterparty, amountMinor: r.amountMinor, issueDay: Math.min(r.day, b.asOfDay), dueDay: r.day, certainty: r.certainty === 'expected' ? 'expected' : 'confirmed', evidenceIds: [evId] }]
    if (r.type === 'bill') n.bills = [...n.bills, { id: r.id, supplier: r.counterparty, amountMinor: r.amountMinor, dueDay: r.day, mandatory: r.mandatory, evidenceIds: [evId] }]
    if (r.type === 'event') n.events = [...n.events, { id: r.id, label: r.counterparty || r.kind, day: r.day, amountMinor: r.amountMinor, kind: r.kind, certainty: r.certainty, mandatory: r.mandatory, counterparty: r.counterparty, evidenceIds: [evId] }]
    if (r.type === 'settlement' && r.target) n.settlements = [...n.settlements, { id: r.id, target: { type: n.bills.some((x) => x.id === r.target) ? 'bill' : 'invoice', id: r.target }, day: r.day, amountMinor: r.amountMinor, evidenceIds: [evId], verified: true }]
  }
  return n
}
