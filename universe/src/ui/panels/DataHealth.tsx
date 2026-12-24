import { useWorld } from '../../state/derived'
import { useStore } from '../../state/store'
import { egp } from '../format'
import { Card, Pill, useT } from '../kit'

const SEV: Record<string, string> = { critical: '#EF6969', pressure: '#F08B46', watch: '#E8B75A' }

export default function DataHealth() {
  const { lang } = useT()
  const { s, b } = useWorld()
  const select = useStore((st) => st.select)
  const openPanel = useStore((st) => st.openPanel)
  const total = s.events.reduce((a, e) => a + Math.abs(e.amountMinor), 0) || 1
  const evMap = new Map(b.evidence.map((e) => [e.id, e]))
  const bucket = { known: 0, missing: 0, estimated: 0, conflicting: 0 }
  for (const e of s.events) {
    const tiers = e.evidenceIds.map((id) => evMap.get(id))
    const amt = Math.abs(e.amountMinor)
    if (!tiers.length || tiers.every((x) => !x || x.tier === 'missing')) bucket.missing += amt
    else if (tiers.some((x) => x?.conflict)) bucket.conflicting += amt
    else if (tiers.every((x) => x?.tier === 'estimated') || e.certainty === 'expected') bucket.estimated += amt
    else bucket.known += amt
  }
  const parts = [
    { k: 'Known', v: bucket.known, c: '#35CDA2' },
    { k: 'Estimated / expected', v: bucket.estimated, c: '#E8B75A' },
    { k: 'Missing', v: bucket.missing, c: '#65DDE6' },
    { k: 'Conflicting', v: bucket.conflicting, c: '#EF6969' },
  ]
  let acc = 0
  const score = bucket.known / total
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        <Card title="Cash health (by amount)">
          <svg viewBox="0 0 120 120" className="mx-auto h-36 w-36" role="img" aria-label={`Known ${(score * 100).toFixed(0)}%`}>
            {parts.map((p) => {
              const f = p.v / total
              const el = <circle key={p.k} cx="60" cy="60" r="46" fill="none" stroke={p.c} strokeWidth="14" strokeDasharray={`${f * 289} 289`} strokeDashoffset={-acc * 289} transform="rotate(-90 60 60)" />
              acc += f
              return el
            })}
            <text x="60" y="58" textAnchor="middle" fontSize="18" fontWeight="700" fill="#fff">
              {(score * 100).toFixed(0)}%
            </text>
            <text x="60" y="74" textAnchor="middle" fontSize="9" fill="#8ea7c8">
              known
            </text>
          </svg>
          <div className="mt-2 space-y-1 text-[11.5px]">
            {parts.map((p) => (
              <div key={p.k} className="flex justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: p.c }} />
                  {p.k}
                </span>
                <span className="num">{((p.v / total) * 100).toFixed(0)}%</span>
              </div>
            ))}
          </div>
        </Card>
        <Card title={`Issues ranked by decision impact (${s.issues.length})`} pad={false}>
          <ul className="divide-y divide-line/60">
            {s.issues.length === 0 && <li className="px-4 py-3 text-[12px] text-muted">No issues detected.</li>}
            {s.issues.map((i) => (
              <li key={i.id} className="flex items-start gap-3 px-4 py-2.5">
                <Pill color={SEV[i.severity]}>{i.severity}</Pill>
                <div className="min-w-0 flex-1 text-[12.5px]">
                  <div className="text-white">{i.message}</div>
                  <div className="text-[11px] text-muted">
                    {i.type} · ref {i.refId}
                    {i.impactMinor ? ` · impact ${egp(i.impactMinor, lang)}` : ''}
                  </div>
                </div>
                <button
                  className="btn btn-ghost !py-1 text-[11.5px]"
                  onClick={() => {
                    const e = s.events.find((x) => x.economicId === i.refId)
                    if (e) {
                      openPanel(null)
                      select({ kind: 'event', id: e.id })
                    } else openPanel(i.type === 'ambiguous' || i.type === 'duplicate' ? 'evidence' : 'recovery')
                  }}
                >
                  Inspect
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <p className="text-[11px] text-faint">Missing or conflicting evidence restricts recommendation status: affected interventions stay conditional and are excluded from strict solves until confirmed.</p>
    </div>
  )
}
