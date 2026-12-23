import { useEffect, useState } from 'react'
import { useActive } from '../../state/derived'
import { useStore } from '../../state/store'
import { Card, Note } from '../kit'

export default function Privacy() {
  const b = useActive()
  const remove = useStore((s) => s.removeBusiness)
  const key = `thirvive-privacy-${b.id}`
  const [p, setP] = useState(() => JSON.parse(localStorage.getItem(key) ?? 'null') ?? { provider: true, engine: true, aiEvidence: true, retention: 365, voice: false })
  useEffect(() => localStorage.setItem(key, JSON.stringify(p)), [key, p])
  const row = (k: string, label: string, desc: string) => (
    <label className="flex items-start gap-3 rounded-lg border border-line px-3 py-2.5">
      <input type="checkbox" className="mt-0.5 accent-[#2f7bff]" checked={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.checked })} />
      <span>
        <span className="block text-[12.5px] font-semibold text-white">{label}</span>
        <span className="text-[11.5px] text-muted">{desc}</span>
      </span>
    </label>
  )
  return (
    <div className="space-y-4">
      <Note tone="warn">Browser-local prototype. Workspace separation here is per-browser storage only — it is NOT production tenant security. Production requires server-side tenant isolation, RBAC and encrypted storage.</Note>
      <Card title="Data controls (Module 26)">
        <div className="space-y-2">
          {row('provider', 'Provider access', 'Connected sources may deliver records into this workspace.')}
          {row('engine', 'Cash Engine use', 'Records may be used for forecasts and optimization.')}
          {row('aiEvidence', 'AI evidence access', 'AI specialists may read evidence via authorized tools (never raw database).')}
          {row('voice', 'Voice (opt-in, consent required)', 'Off by default. No recording without explicit consent and a visible microphone state.')}
        </div>
        <label className="mt-3 block text-[12px]">
          <span className="label">Retention (days)</span>
          <input type="number" className="field mt-1 max-w-[160px]" value={p.retention} onChange={(e) => setP({ ...p, retention: Number(e.target.value) })} />
        </label>
        <p className="mt-2 text-[11px] text-faint">Connected ≠ Shared ≠ Discoverable.</p>
      </Card>
      <Card title="Export & delete">
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-ghost" download={`${b.id}.json`} href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(b, null, 1))}`}>
            Export workspace JSON
          </a>
          <button className="btn btn-ghost text-critical" onClick={() => confirm(`Delete ${b.name} from this browser?`) && remove(b.id)}>
            Delete this workspace
          </button>
        </div>
      </Card>
    </div>
  )
}
