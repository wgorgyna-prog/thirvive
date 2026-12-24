import { useState } from 'react'
import { DATASETS } from '../../core/datasets'
import { M } from '../../core/money'
import { useActive } from '../../state/derived'
import { useStore } from '../../state/store'
import { NAV } from '../shell/nav'
import { go } from '../shell/Rail'
import { egp } from '../format'
import { Card, Note, Pill, Tabs, useT } from '../kit'

function Num({ value, onCommit, label }: { value: number; onCommit: (v: number) => void; label: string }) {
  const [v, setV] = useState(String(value))
  return <input aria-label={label} className="field !w-28 !py-1 text-end" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => Number(v) !== value && isFinite(Number(v)) && onCommit(Number(v))} />
}

export default function Workspace() {
  const { t, lang } = useT()
  const b = useActive()
  const st = useStore()
  const [tab, setTab] = useState<'biz' | 'data' | 'team' | 'settings' | 'nav'>('biz')
  const [name, setName] = useState('')
  const up = (fn: Parameters<typeof st.updateBusiness>[1], label: string) => st.updateBusiness(b.id, fn, label)
  const squad = st.squad[b.id] ?? { mode: 'solo' as const, members: [] }
  return (
    <div className="space-y-4">
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: 'biz', label: 'Businesses' },
          { id: 'data', label: 'Data & policy' },
          { id: 'team', label: 'Solo / Squad' },
          { id: 'settings', label: 'Settings' },
          { id: 'nav', label: 'All sections' },
        ]}
      />
      {tab === 'biz' && (
        <>
          <Card title="Workspaces in this browser">
            <div className="space-y-2">
              {st.businesses.map((x) => (
                <div key={x.id} className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 ${x.id === b.id ? 'border-blue bg-blue/10' : 'border-line'}`}>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold text-white">{lang === 'ar' ? x.nameAr : x.name}</div>
                    <div className="text-[11px] text-muted">
                      {x.industry} · rev {x.revision} · {x.fixtureId ?? 'synthetic dataset'}
                    </div>
                  </div>
                  {x.id !== b.id && (
                    <button className="btn btn-ghost !py-1" onClick={() => st.setActive(x.id)}>
                      Open
                    </button>
                  )}
                  {DATASETS.some((f) => f().id === x.id) && (
                    <button className="btn btn-ghost !py-1" onClick={() => st.resetBusiness(x.id)}>
                      Reset
                    </button>
                  )}
                </div>
              ))}
            </div>
          </Card>
          <Card title={t('newBusiness')}>
            <div className="flex flex-wrap gap-2">
              <input className="field max-w-xs" placeholder="Business name" value={name} onChange={(e) => setName(e.target.value)} />
              <button className="btn btn-primary" onClick={() => (st.addBusiness('blank', name), setName(''))}>
                Create blank
              </button>
              <select className="field !w-auto" defaultValue="" onChange={(e) => e.target.value && st.addBusiness(Number(e.target.value))} aria-label="Copy from dataset">
                <option value="">Copy a synthetic dataset…</option>
                {DATASETS.map((f, i) => (
                  <option key={i} value={i}>
                    {f().name}
                  </option>
                ))}
              </select>
            </div>
            <p className="mt-2 text-[11px] text-faint">Then add data in “Data & policy” or import CSV/Excel in Connections.</p>
          </Card>
        </>
      )}
      {tab === 'data' && (
        <>
          <Card title="Opening position & policy">
            <div className="grid gap-3 text-[12px] sm:grid-cols-2">
              <label className="flex items-center justify-between gap-2">
                Opening cash (EGP) <Num label="Opening cash" value={b.openingCashMinor / 100} onCommit={(v) => up((x) => ({ ...x, openingCashMinor: M(v) }), `Opening cash → ${v}`)} />
              </label>
              <label className="flex items-center justify-between gap-2">
                Required reserve (EGP) <Num label="Reserve" value={b.policy.reserveMinor / 100} onCommit={(v) => up((x) => ({ ...x, policy: { ...x.policy, reserveMinor: M(v) } }), `Reserve policy → ${v}`)} />
              </label>
              <label className="flex items-center justify-between gap-2">
                12-month savings target (EGP) <Num label="Savings target" value={(b.policy.savingsTargetMinor ?? 0) / 100} onCommit={(v) => up((x) => ({ ...x, policy: { ...x.policy, savingsTargetMinor: v ? M(v) : undefined } }), `Savings target → ${v}`)} />
              </label>
              <label className="flex items-center justify-between gap-2">
                Team recovery capacity (hours) <Num label="Capacity" value={b.policy.effortCapacityHours ?? 0} onCommit={(v) => up((x) => ({ ...x, policy: { ...x.policy, effortCapacityHours: v || undefined } }), `Capacity → ${v}h`)} />
              </label>
              <label className="flex items-center justify-between gap-2">
                Modeled coverage (days) <Num label="Coverage" value={b.coverageDays} onCommit={(v) => up((x) => ({ ...x, coverageDays: Math.max(1, Math.min(1095, Math.round(v))) }), `Coverage → ${v} days`)} />
              </label>
              <label className="flex items-center justify-between gap-2">
                Growth intention
                <select className="field !w-36 !py-1" value={b.policy.growthIntent ?? ''} onChange={(e) => up((x) => ({ ...x, policy: { ...x.policy, growthIntent: (e.target.value || undefined) as 'hire' | 'expand' | undefined } }), `Growth intent → ${e.target.value || 'none'}`)}>
                  <option value="">none</option>
                  <option value="hire">hire</option>
                  <option value="expand">expand</option>
                </select>
              </label>
            </div>
          </Card>
          <Card title={`Invoices (${b.invoices.length})`} pad={false}>
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Customer</th>
                    <th className="text-end">Amount</th>
                    <th className="text-end">Due day</th>
                    <th>Early timing</th>
                  </tr>
                </thead>
                <tbody>
                  {b.invoices.map((i) => (
                    <tr key={i.id}>
                      <td className="font-mono text-[11px]">
                        {i.alias && <b className="text-cyan">{i.alias} </b>}
                        {i.id}
                      </td>
                      <td>{i.customer}</td>
                      <td className="text-end">
                        <Num label="Amount" value={i.amountMinor / 100} onCommit={(v) => up((x) => ({ ...x, invoices: x.invoices.map((y) => (y.id === i.id ? { ...y, amountMinor: M(v) } : y)) }), `Invoice ${i.id} amount → ${v}`)} />
                      </td>
                      <td className="text-end">
                        <Num label="Due day" value={i.dueDay} onCommit={(v) => up((x) => ({ ...x, invoices: x.invoices.map((y) => (y.id === i.id ? { ...y, dueDay: Math.round(v) } : y)) }), `Invoice ${i.id} due → D${v}`)} />
                      </td>
                      <td>
                        {i.accel ? (
                          <select className="field !w-auto !py-1" value={i.accel.status} onChange={(e) => up((x) => ({ ...x, invoices: x.invoices.map((y) => (y.id === i.id ? { ...y, accel: { ...y.accel!, status: e.target.value as 'confirmed' } } : y)) }), `Invoice ${i.id} early timing → ${e.target.value}`)}>
                            <option value="confirmed">confirmed</option>
                            <option value="requested">requested</option>
                            <option value="none">none / unavailable</option>
                          </select>
                        ) : (
                          <span className="text-faint">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title={`Supplier bills (${b.bills.length})`} pad={false}>
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Supplier</th>
                    <th className="text-end">Amount</th>
                    <th className="text-end">Due day</th>
                    <th>Deferral agreement</th>
                  </tr>
                </thead>
                <tbody>
                  {b.bills.map((i) => (
                    <tr key={i.id}>
                      <td className="font-mono text-[11px]">
                        {i.alias && <b className="text-cyan">{i.alias} </b>}
                        {i.id}
                      </td>
                      <td>{i.supplier}</td>
                      <td className="text-end">
                        <Num label="Amount" value={i.amountMinor / 100} onCommit={(v) => up((x) => ({ ...x, bills: x.bills.map((y) => (y.id === i.id ? { ...y, amountMinor: M(v) } : y)) }), `Bill ${i.id} amount → ${v}`)} />
                      </td>
                      <td className="text-end">
                        <Num label="Due day" value={i.dueDay} onCommit={(v) => up((x) => ({ ...x, bills: x.bills.map((y) => (y.id === i.id ? { ...y, dueDay: Math.round(v) } : y)) }), `Bill ${i.id} due → D${v}`)} />
                      </td>
                      <td>
                        {i.deferral ? (
                          <select className="field !w-auto !py-1" value={i.deferral.status} onChange={(e) => up((x) => ({ ...x, bills: x.bills.map((y) => (y.id === i.id ? { ...y, deferral: { ...y.deferral!, status: e.target.value as 'confirmed' } } : y)) }), `Bill ${i.id} deferral → ${e.target.value}`)}>
                            <option value="confirmed">valid agreement</option>
                            <option value="requested">requested</option>
                            <option value="none">none / unavailable</option>
                          </select>
                        ) : (
                          <span className="text-faint">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title={`Dated events (${b.events.length})`} pad={false}>
            <div className="max-h-72 overflow-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Label</th>
                    <th className="text-end">Amount</th>
                    <th className="text-end">Day</th>
                    <th>Type</th>
                  </tr>
                </thead>
                <tbody>
                  {b.events.map((i) => (
                    <tr key={i.id}>
                      <td className="font-mono text-[11px]">{i.id}</td>
                      <td>{i.label}</td>
                      <td className="text-end">
                        <Num label="Amount" value={i.amountMinor / 100} onCommit={(v) => up((x) => ({ ...x, events: x.events.map((y) => (y.id === i.id ? { ...y, amountMinor: M(v) } : y)) }), `Event ${i.id} amount → ${v}`)} />
                      </td>
                      <td className="text-end">
                        <Num label="Day" value={i.day} onCommit={(v) => up((x) => ({ ...x, events: x.events.map((y) => (y.id === i.id ? { ...y, day: Math.round(v) } : y)) }), `Event ${i.id} → D${v}`)} />
                      </td>
                      <td>
                        {i.kind} {i.mandatory && <Pill color="#E8B75A">mandatory</Pill>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title={`Recurring rules (${b.recurring.length})`}>
            <div className="space-y-1 text-[12px]">
              {b.recurring.length === 0 && <p className="text-muted">None — months beyond one-off data stay unknown.</p>}
              {b.recurring.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-cyan">{r.id}</span> {r.label} · {r.cadence} · <span className="num">{egp(r.amountMinor, lang)}</span> {r.mandatory && <Pill color="#E8B75A">mandatory</Pill>} {r.reducible && <Pill color="#9B8CFF">reducible {r.reducible.pct}%</Pill>}
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
      {tab === 'team' && (
        <Card title="Solo / Squad">
          <div className="flex gap-2">
            {(['solo', 'squad'] as const).map((m) => (
              <button key={m} className={`btn ${squad.mode === m ? 'btn-primary' : 'btn-ghost'}`} onClick={() => useStore.setState((s) => ({ squad: { ...s.squad, [b.id]: { ...squad, mode: m } } }))}>
                {m === 'solo' ? 'Solo (private)' : 'Squad (permissioned)'}
              </button>
            ))}
          </div>
          {squad.mode === 'squad' && (
            <div className="mt-3 space-y-2 text-[12px]">
              {squad.members.map((m, i) => (
                <div key={i}>
                  {m.name} · <Pill>{m.role}</Pill>
                </div>
              ))}
              <form
                className="flex flex-wrap gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  const f = new FormData(e.currentTarget)
                  useStore.setState((s) => ({ squad: { ...s.squad, [b.id]: { ...squad, members: [...squad.members, { name: String(f.get('n')), role: String(f.get('r')) }] } } }))
                  e.currentTarget.reset()
                }}
              >
                <input name="n" className="field max-w-[180px]" placeholder="Name" required />
                <select name="r" className="field !w-auto">
                  {['finance', 'accountant', 'operations', 'advisor'].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                <button className="btn btn-ghost">Invite (simulated)</button>
              </form>
              <Note>Squad members share versioned scenarios, comments and advisory votes. Votes are never approvals and never establish mathematical truth. Invitations are simulated — no messages are sent.</Note>
            </div>
          )}
        </Card>
      )}
      {tab === 'settings' && (
        <Card title="Language, sound, accessibility">
          <div className="grid gap-3 text-[12.5px] sm:grid-cols-2">
            <label className="flex items-center justify-between gap-2">
              {t('language')}
              <select className="field !w-36" value={st.lang} onChange={(e) => st.set({ lang: e.target.value as 'en' | 'ar' })}>
                <option value="en">English</option>
                <option value="ar">العربية</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-2">
              {t('sound')}
              <select className="field !w-36" value={st.sound} onChange={(e) => st.set({ sound: e.target.value as 'off' })}>
                <option value="off">Off (default)</option>
                <option value="key">Key moments</option>
                <option value="interactive">Interactive</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-2">
              {t('reduceMotion')}
              <input type="checkbox" checked={st.reducedMotion} onChange={(e) => st.set({ reducedMotion: e.target.checked })} className="accent-[#2f7bff]" />
            </label>
            <label className="flex items-center justify-between gap-2">
              3D quality
              <select className="field !w-36" value={st.quality} onChange={(e) => st.set({ quality: e.target.value as 'high' })}>
                <option value="high">High</option>
                <option value="balanced">Balanced</option>
                <option value="low">Low (no post-processing)</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-2">
              World view
              <select className="field !w-36" value={st.view} onChange={(e) => st.set({ view: e.target.value as '3d' })}>
                <option value="3d">{t('view3d')}</option>
                <option value="list">{t('viewList')}</option>
              </select>
            </label>
            <button className="btn btn-ghost" onClick={() => st.set({ tourDone: false, panel: null })}>
              Replay guided tour
            </button>
          </div>
        </Card>
      )}
      {tab === 'nav' && (
        <div className="grid gap-2 sm:grid-cols-2">
          {NAV.flatMap((g) => g.items).map((it) => (
            <button key={it.key} onClick={() => go(it)} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-start text-[13px] hover:border-blue">
              <it.icon size={16} className="text-cyan" /> {t(it.key)} <span className="ms-auto font-mono text-[10px] text-faint">{it.module}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
