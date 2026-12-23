import { useMemo, useState } from 'react'
import { evaluate } from '../../core/cashpath'
import { buildSnapshot, type ScenarioAssumption } from '../../core/twin'
import { useActive, useSnapshot } from '../../state/derived'
import { useStore } from '../../state/store'
import { egp } from '../format'
import { Card, CashChart, Note, Pill, Section, useT } from '../kit'
import { cue } from '../sound'

export default function Scenarios() {
  const { t, lang } = useT()
  const b = useActive()
  const live = useSnapshot(b)
  const scen = useStore((s) => s.scenario[b.id]) ?? { assumptions: [], ids: [] }
  const setScenario = useStore((s) => s.setScenario)
  const saved = useStore((s) => s.saved).filter((x) => x.businessId === b.id)
  const squad = useStore((s) => s.squad[b.id]) ?? { mode: 'solo', members: [] }
  const set = useStore((s) => s.set)
  const sound = useStore((s) => s.sound)
  const [name, setName] = useState('')
  const [comment, setComment] = useState('')
  const get = (type: ScenarioAssumption['type']) => scen.assumptions.find((a) => a.type === type)
  const put = (a: ScenarioAssumption | null, type: ScenarioAssumption['type']) => setScenario(b.id, { ...scen, assumptions: [...scen.assumptions.filter((x) => x.type !== type), ...(a ? [a] : [])] })
  const s = useMemo(() => buildSnapshot(b, 91, scen.assumptions), [b, scen.assumptions])
  const ids = scen.ids.filter((id) => s.interventions.some((i) => i.id === id && i.eligibility === 'eligible'))
  const ev = useMemo(() => evaluate(s, ids), [s, ids])
  const base = useMemo(() => evaluate(live, []), [live])
  const shift = get('shift_event')
  const add = get('add_event')
  const movable = live.events.filter((e) => e.certainty !== 'actual')
  const toggle = (id: string) => setScenario(b.id, { ...scen, ids: scen.ids.includes(id) ? scen.ids.filter((x) => x !== id) : [...scen.ids, id] })
  return (
    <div className="space-y-4">
      <Note>Private hypothetical branch based on snapshot {live.hash.slice(0, 10)}. Scenarios never mutate actual data; the world shows them as a labeled ghost in Simulate mode.</Note>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Assumptions">
          <div className="space-y-3 text-[12px]">
            <label className="block">
              <span className="label">Customer receipts delayed: {get('delay_receivables')?.days ?? 0} days</span>
              <input type="range" min={0} max={45} step={1} value={get('delay_receivables')?.days ?? 0} onChange={(e) => put(Number(e.target.value) ? { type: 'delay_receivables', days: Number(e.target.value) } : null, 'delay_receivables')} className="w-full accent-[#65DDE6]" />
            </label>
            <label className="block">
              <span className="label">Revenue / inflows change: {get('scale_kind')?.pct ?? 0}% from day {get('scale_kind')?.fromDay ?? 1}</span>
              <input type="range" min={-60} max={40} step={5} value={get('scale_kind')?.pct ?? 0} onChange={(e) => put(Number(e.target.value) ? { type: 'scale_kind', kind: 'inflows', pct: Number(e.target.value), fromDay: get('scale_kind')?.fromDay ?? 1 } : null, 'scale_kind')} className="w-full accent-[#65DDE6]" />
            </label>
            <div className="grid grid-cols-[1fr_90px] gap-2">
              <label>
                <span className="label">Move an event</span>
                <select className="field mt-1" value={shift?.economicId ?? ''} onChange={(e) => put(e.target.value ? { type: 'shift_event', economicId: e.target.value, toDay: shift?.toDay ?? 60 } : null, 'shift_event')}>
                  <option value="">—</option>
                  {movable.slice(0, 80).map((e) => (
                    <option key={e.id} value={e.economicId}>
                      D{e.day} {e.label} {egp(e.amountMinor, lang, { compact: true })}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="label">to day</span>
                <input type="number" className="field mt-1" min={1} max={live.coverageDays} value={shift?.toDay ?? ''} disabled={!shift} onChange={(e) => shift && put({ ...shift, toDay: Number(e.target.value) }, 'shift_event')} />
              </label>
            </div>
            <div className="grid grid-cols-[1fr_90px_110px] gap-2">
              <label>
                <span className="label">Hypothetical event</span>
                <input className="field mt-1" placeholder="label" value={add?.label ?? ''} onChange={(e) => put({ type: 'add_event', label: e.target.value, day: add?.day ?? 30, amountMinor: add?.amountMinor ?? -1000000 }, 'add_event')} />
              </label>
              <label>
                <span className="label">day</span>
                <input type="number" className="field mt-1" value={add?.day ?? ''} onChange={(e) => put({ type: 'add_event', label: add?.label ?? 'Hypothetical', day: Number(e.target.value), amountMinor: add?.amountMinor ?? -1000000 }, 'add_event')} />
              </label>
              <label>
                <span className="label">EGP (±)</span>
                <input type="number" className="field mt-1" value={add ? add.amountMinor! / 100 : ''} onChange={(e) => put({ type: 'add_event', label: add?.label ?? 'Hypothetical', day: add?.day ?? 30, amountMinor: Math.round(Number(e.target.value) * 100) }, 'add_event')} />
              </label>
            </div>
          </div>
        </Card>
        <Card title="Conditional interventions in this branch">
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {s.interventions.filter((i) => !i.requiredGroup).length === 0 && <p className="text-[12px] text-muted">No interventions discovered.</p>}
            {s.interventions
              .filter((i) => !i.requiredGroup)
              .map((i) => (
                <label key={i.id} className={`flex items-start gap-2 rounded-lg px-2 py-1.5 text-[12px] ${i.eligibility === 'eligible' ? 'hover:bg-raised/40' : 'opacity-60'}`}>
                  <input type="checkbox" disabled={i.eligibility !== 'eligible'} checked={ids.includes(i.id)} onChange={() => toggle(i.id)} className="mt-0.5 accent-[#2f7bff]" />
                  <span className="min-w-0">
                    <b className="font-mono text-cyan">{i.code}</b> {i.label} <span className="text-faint">· {egp(i.costMinor, lang)}</span>
                    {i.eligibility !== 'eligible' && <span className="block text-[10.5px] text-violet">{i.reason}</span>}
                  </span>
                </label>
              ))}
          </div>
        </Card>
      </div>
      <Card
        title="Scenario vs live"
        action={
          <div className="flex gap-2">
            <button className="btn btn-ghost !py-1" onClick={() => setScenario(b.id, { assumptions: [], ids: [] })}>
              Reset
            </button>
            <button
              className="btn btn-primary !py-1"
              onClick={() => {
                set({ mode: 'simulate', panel: null })
                cue('simulate', sound)
              }}
            >
              Show in world
            </button>
          </div>
        }
      >
        <CashChart
          series={[
            { values: ev.path, color: '#F08B46', label: 'scenario' },
            { values: base.path, color: '#65DDE6', label: 'live', dashed: true, fill: false },
          ]}
          reserve={live.policy.reserveMinor}
          height={170}
          ariaLabel={`Scenario low ${egp(ev.minMinor)} vs live ${egp(base.minMinor)}`}
        />
        <div className="mt-3 grid grid-cols-2 gap-3 text-[12px] md:grid-cols-4">
          <div>
            <div className="label">Scenario low</div>
            <div className="num text-[16px] font-bold">{egp(ev.minMinor, lang)}</div>
          </div>
          <div>
            <div className="label">Live low</div>
            <div className="num text-[16px] font-bold">{egp(base.minMinor, lang)}</div>
          </div>
          <div>
            <div className="label">{t('firstBreach')}</div>
            <div className="num text-[16px] font-bold">{ev.firstBreachDay ? `D${ev.firstBreachDay}` : '—'}</div>
          </div>
          <div>
            <div className="label">{t('cost')}</div>
            <div className="num text-[16px] font-bold">{egp(ev.costMinor, lang)}</div>
          </div>
        </div>
      </Card>
      <Card title="Scenario comparison (Module 14)" pad={false}>
        <div className="flex flex-wrap items-end gap-2 px-4 pb-3">
          <input className="field max-w-xs" placeholder="Scenario name" value={name} onChange={(e) => setName(e.target.value)} />
          <button
            className="btn btn-ghost"
            onClick={() => {
              useStore.setState((st) => ({ saved: [...st.saved, { id: `SC-${Date.now().toString(36)}`, businessId: b.id, name: name || `Scenario ${saved.length + 1}`, baseHash: live.hash, assumptions: scen.assumptions, ids, author: b.owner, comments: [], votes: {} }] }))
              useStore.getState().log(b.id, 'scenario', name || 'scenario', live.hash, 'Scenario saved (hypothetical; actuals unchanged)')
              setName('')
            }}
          >
            Save current branch
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Scenario</th>
                <th className="text-end">{t('minCash')}</th>
                <th>{t('firstBreach')}</th>
                <th className="text-end">{t('cost')}</th>
                <th className="text-end">Ending</th>
                <th>Base</th>
                {squad.mode === 'squad' && <th>Advisory votes</th>}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="font-semibold">Baseline (live)</td>
                <td className="num text-end">{egp(base.minMinor, lang)}</td>
                <td>{base.firstBreachDay ? `D${base.firstBreachDay}` : '—'}</td>
                <td className="num text-end">—</td>
                <td className="num text-end">{egp(base.endingMinor, lang, { compact: true })}</td>
                <td className="font-mono text-[10.5px]">{live.hash.slice(0, 8)}</td>
                {squad.mode === 'squad' && <td />}
              </tr>
              {saved.map((sc) => {
                const ss = buildSnapshot(b, 91, sc.assumptions)
                const e = evaluate(ss, sc.ids.filter((id) => ss.interventions.some((i) => i.id === id)))
                const stale = sc.baseHash !== live.hash
                const votes = Object.values(sc.votes)
                return (
                  <tr key={sc.id}>
                    <td>
                      <button className="font-semibold text-white hover:text-cyan" onClick={() => setScenario(b.id, { assumptions: sc.assumptions, ids: sc.ids })}>
                        {sc.name}
                      </button>
                      <div className="text-[10.5px] text-faint">{sc.assumptions.map((a) => a.type).join(', ') || 'no assumptions'} · {sc.ids.length} interventions</div>
                    </td>
                    <td className="num text-end">{egp(e.minMinor, lang)}</td>
                    <td>{e.firstBreachDay ? `D${e.firstBreachDay}` : '—'}</td>
                    <td className="num text-end">{egp(e.costMinor, lang)}</td>
                    <td className="num text-end">{egp(e.endingMinor, lang, { compact: true })}</td>
                    <td>{stale ? <Pill color="#E8B75A">older base — re-evaluated on current data</Pill> : <span className="font-mono text-[10.5px]">{sc.baseHash.slice(0, 8)}</span>}</td>
                    {squad.mode === 'squad' && (
                      <td className="text-[11px]">
                        <button className="me-1 text-safe" onClick={() => useStore.setState((st) => ({ saved: st.saved.map((x) => (x.id === sc.id ? { ...x, votes: { ...x.votes, [b.owner]: 'support' } } : x)) }))}>
                          ▲
                        </button>
                        <button className="me-2 text-pressure" onClick={() => useStore.setState((st) => ({ saved: st.saved.map((x) => (x.id === sc.id ? { ...x, votes: { ...x.votes, [b.owner]: 'dissent' } } : x)) }))}>
                          ▼
                        </button>
                        {votes.filter((v) => v === 'support').length}/{votes.filter((v) => v === 'dissent').length} (advisory, never approval)
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
      {squad.mode === 'squad' && saved.length > 0 && (
        <Card title="Squad comments">
          <Section title={saved[saved.length - 1].name}>
            {saved[saved.length - 1].comments.map((c, i) => (
              <div key={i} className="text-[12px]">
                <b>{c.by}</b>: {c.text}
              </div>
            ))}
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const last = saved[saved.length - 1]
                useStore.setState((st) => ({ saved: st.saved.map((x) => (x.id === last.id ? { ...x, comments: [...x.comments, { by: b.owner, text: comment, at: Date.now() }] } : x)) }))
                setComment('')
              }}
            >
              <input className="field" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Comment or dissent…" />
              <button className="btn btn-ghost">Post</button>
            </form>
          </Section>
        </Card>
      )}
    </div>
  )
}
