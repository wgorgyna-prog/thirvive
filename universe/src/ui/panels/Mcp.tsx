import { useState } from 'react'
import { callTool, TOOLS, type ToolResult } from '../../core/tools'
import { useActive } from '../../state/derived'
import { useToolCtx } from '../../state/toolctx'
import { Card, Note } from '../kit'

export default function Mcp() {
  const b = useActive()
  const ctx = useToolCtx(b)
  const [tool, setTool] = useState(TOOLS[0].name)
  const [args, setArgs] = useState('{}')
  const [res, setRes] = useState<ToolResult | null>(null)
  const def = TOOLS.find((t) => t.name === tool)!
  return (
    <div className="space-y-4">
      <Note>Governed tool catalog shared by Ask THIRVIVE, all six AI specialists and external AI access. Strict schemas, validated per call, read-only over the canonical snapshot; draft tools never send. A production MCP endpoint needs authentication and server-side authorization (not included).</Note>
      <Card title="Try a tool">
        <div className="grid gap-2 sm:grid-cols-[220px_1fr_auto]">
          <select className="field" value={tool} onChange={(e) => setTool(e.target.value)} aria-label="Tool">
            {TOOLS.map((t) => (
              <option key={t.name}>{t.name}</option>
            ))}
          </select>
          <input className="field font-mono text-[11.5px]" value={args} onChange={(e) => setArgs(e.target.value)} aria-label="Arguments JSON" />
          <button
            className="btn btn-primary"
            onClick={() => {
              try {
                setRes(callTool(ctx, tool, JSON.parse(args || '{}')))
              } catch {
                setRes({ tool, args: {}, ok: false, summary: 'Arguments are not valid JSON.', data: null, citations: [], snapshotHash: ctx.s.hash, ms: 0 })
              }
            }}
          >
            Call
          </button>
        </div>
        <p className="mt-2 text-[11.5px] text-muted">
          {def.description} Params: <code className="font-mono">{JSON.stringify(def.params)}</code>
        </p>
        {res && (
          <div className="mt-3 rounded-lg bg-ink p-3 text-[12px]">
            <div className={res.ok ? 'text-safe' : 'text-critical'}>
              {res.ok ? 'OK' : 'DENIED'} · {res.ms.toFixed(1)} ms · snapshot {res.snapshotHash.slice(0, 10)}
            </div>
            <p className="mt-1 text-[#d6e4f6]">{res.summary}</p>
            {res.citations.length > 0 && <p className="mt-1 font-mono text-[10.5px] text-cyan">cites: {res.citations.slice(0, 12).join(', ')}</p>}
          </div>
        )}
      </Card>
      <Card title={`Catalog (${TOOLS.length} tools)`} pad={false}>
        <table className="tbl">
          <tbody>
            {TOOLS.map((t) => (
              <tr key={t.name}>
                <td className="font-mono text-[11.5px] text-cyan">{t.name}</td>
                <td className="text-[12px]">{t.description}</td>
                <td className="font-mono text-[10.5px] text-faint">{Object.keys(t.params).join(', ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}
