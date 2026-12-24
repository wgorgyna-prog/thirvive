import { TRACE } from '../../core/traceability'
import { Note, Pill } from '../kit'

export default function Traceability() {
  const c = { Implemented: '#35CDA2', 'Implemented (prototype equivalent)': '#E8B75A', 'Planned (production-only)': '#8ea7c8' }
  return (
    <div className="space-y-3">
      <Note>All 31 original modules (1–30 and 36; 31–35 do not exist) and extensions N01–N10. “Prototype equivalent” marks browser-local or simulated substitutes for production infrastructure. Test IDs refer to tests/core.check.ts and tests/verify_missions.py.</Note>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="tbl">
          <thead>
            <tr>
              <th>ID</th>
              <th>Capability</th>
              <th>Status</th>
              <th>Where</th>
              <th>Source</th>
              <th>Evidence</th>
            </tr>
          </thead>
          <tbody>
            {TRACE.map((r) => (
              <tr key={r.id}>
                <td className="font-mono font-bold text-cyan">{r.id}</td>
                <td className="text-white">{r.name}</td>
                <td>
                  <Pill color={c[r.status]}>{r.status}</Pill>
                </td>
                <td className="text-[11.5px]">{r.where}</td>
                <td className="font-mono text-[10.5px] text-muted">{r.source}</td>
                <td className="text-[11px] text-muted">{r.tests}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
