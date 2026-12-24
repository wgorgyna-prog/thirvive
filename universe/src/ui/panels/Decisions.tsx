import { useMemo, useState } from 'react'
import { diffSnapshots } from '../../core/changes'
import { learning, reconcile } from '../../core/governance'
import { buildSnapshot } from '../../core/twin'
import { useActive } from '../../state/derived'
import { useStore } from '../../state/store'
import { egp } from '../format'
import { Card, Note, Pill, useT } from '../kit'

export default function Decisions() {
  const { t, lang } = useT()
  const b = useActive()
  const plans = useStore((s) => s.plans).filter((p) => p.businessId === b.id)
  const decisions = useStore((s) => s.decisions).filter((d) => d.ref.includes(b.id) || plans.some((p) => d.ref.includes(p.id)) || true)
  const reopt = useStore((s) => s.reoptLog).filter((r) => r.businessId === b.id)
  const hist = useStore((s) => s.history[b.id]) ?? []
  const actions = useStore((s) => s.actions).filter((a) => a.businessId === b.id)
  const [a, setA] = useState(Math.max(0, hist.length - 2))
  const [c, setC] = useState(Math.max(0, hist.length - 1))
  const change = useMemo(() => (hist.length >= 2 ? diffSnapshots(buildSnapshot(hist[a].business, 91), buildSnapshot(hist[c].business, 91)) : null), [hist, a, c])
  const learn = useMemo(() => learning(actions, actions.map((x) => reconcile(x, b, undefined))), [actions, b])
  return (
    <div className="space-y-4">
      <Card title="Plans (version-bound)" pad={false}>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Plan</th>
                <th>Mission</th>
                <th>Status</th>
                <th className="text-end">Expected low</th>
                <th className="text-end">Gap</th>
                <th>Snapshot</th>
              </tr>
            </thead>
            <tbody>
              {plans.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-muted">
                    No plans yet.
                  </td>
                </tr>
              )}
              {plans.map((p) => (
                <tr key={p.id}>
                  <td className="font-mono text-[11px] text-cyan">{p.codes.join('+') || '∅'}</td>
                  <td>
                    {p.mission} · {p.mode} {p.partial && <Pill color="#E8B75A">partial</Pill>}
                  </td>
                  <td>
                    <Pill color={p.status === 'selected' ? '#35CDA2' : p.status === 'needs_refresh' ? '#E8B75A' : '#5d7699'}>{p.status === 'needs_refresh' ? t('needsRefresh') : p.status}</Pill>
                  </td>
                  <td className="num text-end">{egp(p.expectedMinMinor, lang)}</td>
                  <td className="num text-end">{egp(p.reserveGapMinor, lang)}</td>
                  <td className="font-mono text-[10.5px]">{p.snapshotHash.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="N09 Continuous re-optimization log">
        <ul className="max-h-48 space-y-1 overflow-y-auto font-mono text-[11px] text-[#bcd0ea]">
          {reopt.length === 0 && <li className="text-muted">No solver runs yet.</li>}
          {[...reopt].reverse().map((r, i) => (
            <li key={i}>
              <span className="text-faint">{new Date(r.at).toLocaleTimeString()}</span> {r.msg}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Module 30 · Change Intelligence">
        {hist.length < 2 ? (
          <p className="text-[12px] text-muted">Change data (edit, import, record a settlement) to create versions; differences between versions are explained here and replayable in the Time Machine.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 text-[12px]">
              <select className="field !w-auto" value={a} onChange={(e) => setA(Number(e.target.value))}>
                {hist.map((h, i) => (
                  <option key={i} value={i}>
                    from rev {h.revision} · {h.label.slice(0, 36)}
                  </option>
                ))}
              </select>
              <select className="field !w-auto" value={c} onChange={(e) => setC(Number(e.target.value))}>
                {hist.map((h, i) => (
                  <option key={i} value={i}>
                    to rev {h.revision} · {h.label.slice(0, 36)}
                  </option>
                ))}
              </select>
            </div>
            {change && (
              <div className="mt-3 space-y-1 text-[12px]">
                <div>
                  Lowest cash change <b className="num">{egp(change.minDelta, lang, { sign: true })}</b> · first breach {change.breachShift} · {change.material ? 'material change' : 'no change'}
                </div>
                {change.added.map((x) => (
                  <div key={x.id} className="text-safe">
                    + {x.id} D{x.day} {egp(x.amountMinor, lang, { sign: true })}
                  </div>
                ))}
                {change.removed.map((x) => (
                  <div key={x.id} className="text-critical">
                    − {x.id} D{x.day} {egp(x.amountMinor, lang, { sign: true })}
                  </div>
                ))}
                {change.changed.map((x) => (
                  <div key={x.id} className="text-watch">
                    ~ {x.id}: {x.from} → {x.to}
                  </div>
                ))}
                {change.eligibility.map((x) => (
                  <div key={x.code} className="text-violet">
                    eligibility {x.code}: {x.from} → {x.to}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </Card>
      <Card title="Decision register & N10 verified decision memory" pad={false}>
        <div className="max-h-72 overflow-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Time</th>
                <th>Kind</th>
                <th>Ref</th>
                <th>Rationale / expected</th>
              </tr>
            </thead>
            <tbody>
              {[...decisions].reverse().slice(0, 80).map((d) => (
                <tr key={d.id}>
                  <td className="num text-[11px]">{new Date(d.at).toLocaleTimeString()}</td>
                  <td>
                    <Pill color="#65DDE6">{d.kind}</Pill>
                  </td>
                  <td className="max-w-[160px] truncate text-[11px]">{d.ref}</td>
                  <td className="text-[11.5px]">
                    {d.rationale}
                    {d.expected && <div className="text-faint">expected: {d.expected}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Module 22 · Learning loop">
        {learn.length === 0 ? <p className="text-[12px] text-muted">No verified outcomes yet — learning only uses independently verified history.</p> : learn.map((l) => <div key={l.type} className="text-[12px]">{l.type}: {l.n} outcome(s), realization {l.realization === null ? '—' : `${(l.realization * 100).toFixed(0)}%`} of expected</div>)}
        <Note>Learned realization rates are reported to the owner; they are never silently fed into the solver.</Note>
      </Card>
    </div>
  )
}
