import { useState } from 'react'
import { verifyAuditChain } from '../../core/governance'
import { useStore } from '../../state/store'
import { Card, Note } from '../kit'

export default function Audit() {
  const audit = useStore((s) => s.audit)
  const [res, setRes] = useState<boolean | null>(null)
  return (
    <div className="space-y-4">
      <Note>Append-only, hash-chained audit log (SHA-256 over seq, time, actor, action, ref and previous hash). Browser-local: tamper-evident within this prototype, not production-grade anchored storage.</Note>
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" onClick={() => setRes(verifyAuditChain(audit))}>
          Verify chain ({audit.length} entries)
        </button>
        {res !== null && <span className={res ? 'text-safe' : 'text-critical'}>{res ? '✓ Chain intact' : '✗ Chain broken'}</span>}
      </div>
      <Card title="Entries" pad={false}>
        <div className="max-h-[60vh] overflow-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>#</th>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Ref</th>
                <th>Hash</th>
              </tr>
            </thead>
            <tbody>
              {audit.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-muted">
                    No entries yet — select a plan, approve an action or change data.
                  </td>
                </tr>
              )}
              {[...audit].reverse().map((a) => (
                <tr key={a.seq}>
                  <td className="num">{a.seq}</td>
                  <td className="num text-[11px]">{new Date(a.at).toLocaleTimeString()}</td>
                  <td>{a.actor}</td>
                  <td>{a.action}</td>
                  <td className="max-w-[220px] truncate text-[11px]">{a.ref}</td>
                  <td className="font-mono text-[10.5px] text-cyan">{a.hash.slice(0, 12)}…</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
