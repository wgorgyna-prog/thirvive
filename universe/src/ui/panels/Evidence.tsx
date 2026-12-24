import {proof,switchTo} from '../../../../src/foundation.mjs'
import { useMemo } from 'react'
import { explainDay } from '../../core/explain'
import { resolveSources } from '../../core/twin'
import { useWorld } from '../../state/derived'
import { useStore } from '../../state/store'
import { egp } from '../format'
import { Card, Pill, Section, useT } from '../kit'

const TIER: Record<string, string> = { verified: '#35CDA2', confirmed: '#65DDE6', documented: '#9B8CFF', estimated: '#E8B75A', missing: '#EF6969' }

export default function Evidence() {
  const { t, lang } = useT()
  const { b, s, ids, world } = useWorld()
  const c=proof.contract
  const day=c.day
  const tr=(en:string,ar:string)=>lang==='ar'?ar:en
  const exact=(v:number)=>new Intl.NumberFormat(lang==='ar'?'ar-EG':'en-GB',{style:'currency',currency:'EGP'}).format(v/100)
  const why = useMemo(() => explainDay(s, ids, day), [s, ids, day])
  const links = useMemo(() => resolveSources(b), [b])
  const usage = useMemo(() => {
    const m = new Map<string, string[]>()
    s.events.forEach((e) => e.evidenceIds.forEach((id) => m.set(id, [...(m.get(id) ?? []), e.id])))
    return m
  }, [s])
  return (
    <div className="space-y-4">
      <Card title={tr('Invoice trail · Synthetic evaluation','تتبّع الفاتورة · تجربة ببيانات اصطناعية')}>
        <div data-testid="record" data-cash={world.cash} data-customers={world.districts.customers.amountMinor} data-snapshot={s.hash} data-record={JSON.stringify(c)} className="grid gap-3 text-sm md:grid-cols-2">
          <Section title={tr('Customers','العملاء')}>
            <b className="text-cyan">{c.id} · {c.customer} · {exact(c.amount)}</b>
            <div>{tr('Outstanding','المتبقي')} · {exact(c.outstanding)}</div>
            {proof.outcome?.evidence?.length>0&&<div>{proof.outcome.evidence.join(' · ')}</div>}
            <div className="mt-2 break-words">{tr('Evidence','الدليل')} · <bdi>{c.source}</bdi></div>
            <div>{tr('Due from this date','المستحق من هذا التاريخ')} · {exact(c.district)}</div>
            <small className="break-all text-muted">CORE · v{s.revision} · {s.hash}</small>
          </Section>
          <Section title={c.date}>
            <div>{tr('Expected','المتوقع')} · <bdi>{exact(c.expected)}</bdi></div>
            <div>{tr('Safety','مسار الأمان')} · <bdi>{exact(c.safety)}</bdi></div>
            <div>{tr('Week 13 close','رصيد نهاية الأسبوع ١٣')} · <b className="text-safe">{exact(c.closing)}</b></div>
          </Section>
          <button className="btn btn-primary" onClick={()=>switchTo('universe',lang,true)}>{tr('Decision Lab','مختبر القرار')}</button>
          <button className="rounded-xl border border-cyan/40 bg-cyan/10 px-3 py-2 text-cyan" onClick={()=>switchTo('professional',lang)}>← THIRVIVE Professional</button>
        </div>
      </Card>
      <Card title={`Why — day ${day} (result → drivers → events → evidence → assumptions)`}>
        <div className="grid gap-4 md:grid-cols-2">
          <Section title="Reconciliation">
            <div className="num space-y-1 text-[12.5px]">
              <div className="flex justify-between">
                <span>{t('opening')}</span>
                <span>{exact(why.opening)}</span>
              </div>
              {why.byKind.map((k) => (
                <div key={k.kind} className="flex justify-between">
                  <span className="text-muted">{k.kind}</span>
                  <span style={{ color: k.amountMinor < 0 ? '#ff9c8a' : '#5ff0c0' }}>{exact(k.amountMinor)}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-line pt-1 font-semibold">
                <span>{t('closing')}</span>
                <span><bdi data-testid="reconciled">{exact(why.closing)}</bdi></span>
              </div>
              <div className={why.reconciles ? 'text-safe' : 'text-critical'}>{why.reconciles ? '✓ Reconciles exactly' : '✗ Does not reconcile'}</div>
            </div>
          </Section>
          <Section title="Largest events → evidence">
            {why.topEvents.map((e) => (
              <div key={e.id} className="text-[12px]">
                <span className="font-mono text-cyan">{e.id}</span> {exact(e.amountMinor)} · {e.evidenceIds.map((id) => b.evidence.find((x) => x.id === id)?.label ?? `${id} (missing)`).join(', ') || 'no evidence'}
              </div>
            ))}
            <div className="pt-2 text-[11px] text-faint">{why.assumptions.join(' ')}</div>
          </Section>
        </div>
        <p className="mt-3 text-[11px] text-faint">Accounting attribution of the modeled cash path — not proof of real-world causation.</p>
      </Card>
      <Card title="Evidence register (provenance & freshness)" pad={false}>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>ID</th>
                <th>Evidence</th>
                <th>Source</th>
                <th>Tier</th>
                <th>Received</th>
                <th>Supports</th>
              </tr>
            </thead>
            <tbody>
              {b.evidence.map((e) => (
                <tr key={e.id}>
                  <td className="font-mono text-[11px] text-cyan">{e.id}</td>
                  <td>
                    {e.label}
                    {e.conflict && <div className="text-critical">{e.conflict}</div>}
                  </td>
                  <td>{e.source}</td>
                  <td>
                    <Pill color={TIER[e.tier]}>{e.tier}</Pill>
                  </td>
                  <td className="num">D{e.receivedDay}</td>
                  <td className="text-[11px] text-muted">{(usage.get(e.id) ?? []).slice(0, 4).join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Economic event identity (Module 27) — source records → one economic event" pad={false}>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Source record</th>
                <th>System</th>
                <th>Counterparty</th>
                <th className="text-end">Amount</th>
                <th>Resolution</th>
              </tr>
            </thead>
            <tbody>
              {b.sources.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-muted">
                    No raw source records for this business.
                  </td>
                </tr>
              )}
              {b.sources.map((r) => {
                const l = links.find((x) => x.sourceId === r.id)!
                const c = { matched: '#35CDA2', duplicate: '#65DDE6', ambiguous: '#E8B75A', unmatched: '#8ea7c8' }[l.status]
                return (
                  <tr key={r.id}>
                    <td className="font-mono text-[11px]">{r.id}</td>
                    <td>{r.source}</td>
                    <td>{r.counterparty}</td>
                    <td className="num text-end">{exact(r.amountMinor)}</td>
                    <td>
                      <Pill color={c}>{l.status}</Pill> <span className="text-[11px] text-muted">{l.status === 'duplicate' ? `same economic event ${l.economicId} — counted once` : l.status === 'matched' ? `→ ${l.economicId}` : l.status === 'ambiguous' ? `possible ${l.candidate} — review, not counted` : 'not linked'}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
