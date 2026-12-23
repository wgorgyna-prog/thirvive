import { ArrowLeft, Send, Users } from 'lucide-react'
import { useState } from 'react'
import { AGENTS } from '../../core/agents'
import { PACING_MS, agentState, askAgent, conveneBoard, dismissBoard } from '../../state/board'
import { useActive, useActiveMissionType } from '../../state/derived'
import { useStore } from '../../state/store'
import { MISSION_KEY } from '../i18n'
import { useT } from '../kit'

const SC: Record<string, string> = { idle: '#8ea7c8', queued: '#E8B75A', running: '#65DDE6', completed: '#35CDA2', error: '#EF6969' }

export function HQOverlay({ mobile }: { mobile: boolean }) {
  const { t, lang } = useT()
  const b = useActive()
  const mission = useActiveMissionType()
  const tasks = useStore((s) => s.tasks)
  const board = useStore((s) => s.boardSession)
  const transcript = useStore((s) => s.transcript)
  const focus = useStore((s) => s.focusAgent)
  const chat = (useStore((s) => s.chat[b.id]) ?? []).filter((m) => m.agent && m.agent === focus)
  const navigate = useStore((s) => s.navigate)
  const [q, setQ] = useState('')
  const busy = tasks.some((x) => x.state === 'running' || x.state === 'queued')
  const fa = AGENTS.find((a) => a.id === focus)
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col gap-3 p-2.5 md:flex-row md:p-4">
      <div className={`pointer-events-auto glass flex flex-col rounded-xl p-3 md:p-4 ${mobile ? 'max-h-[42vh]' : 'w-[360px]'}`}>
        <div className="flex items-center gap-2">
          <button className="text-muted hover:text-white" aria-label={t('backToCity')} onClick={() => navigate('city')}>
            <ArrowLeft size={17} className="rtl:rotate-180" />
          </button>
          <h2 className="text-[15px] font-semibold text-white">{t('hq')}</h2>
        </div>
        <p className="mt-1 text-[11px] text-muted">
          {t('deterministic')} · tool calls are real on snapshot data; a {PACING_MS} ms pacing delay per call is visual only.
        </p>
        <ul className="mt-3 space-y-1.5 overflow-y-auto">
          {AGENTS.map((a) => {
            const st = agentState(tasks, a.id)
            const last = [...tasks].reverse().find((x) => x.agent === a.id && x.result)
            return (
              <li key={a.id}>
                <button onClick={() => useStore.setState({ focusAgent: a.id })} className={`flex w-full items-start gap-2.5 rounded-lg p-2 text-start transition hover:bg-raised/50 ${focus === a.id ? 'bg-raised/60 ring-1 ring-blue' : ''}`}>
                  <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: SC[st], boxShadow: `0 0 8px ${SC[st]}` }} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[12.5px] font-semibold text-white">
                      {lang === 'ar' ? a.nameAr : a.name}
                      <span className="text-[10px] font-normal text-muted">{st}</span>
                    </span>
                    <span className="block truncate text-[11px] text-muted">{last?.result?.summary ?? (lang === 'ar' ? a.roleAr : a.role)}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        <div className="mt-3 flex gap-2">
          <button className="btn btn-primary flex-1" disabled={busy} onClick={() => void conveneBoard(b, mission)}>
            <Users size={15} /> {t('conveneBoard')}
          </button>
          {board && (
            <button className="btn btn-ghost" disabled={busy} onClick={dismissBoard}>
              Return to desks
            </button>
          )}
        </div>
        <p className="mt-2 text-[10.5px] text-faint">Mission: {t(MISSION_KEY[mission])}. The AI Board is advisory — the formal solver, not votes, determines feasibility.</p>
      </div>
      <div className="flex-1" />
      {(transcript.length > 0 || fa) && (
        <div className={`pointer-events-auto glass flex flex-col rounded-xl p-3 md:p-4 ${mobile ? 'max-h-[40vh]' : 'w-[380px]'}`}>
          {fa ? (
            <>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ background: fa.color }} />
                <h3 className="text-[14px] font-semibold text-white">{lang === 'ar' ? fa.nameAr : fa.name}</h3>
                <button className="ms-auto text-[11px] text-muted hover:text-white" onClick={() => useStore.setState({ focusAgent: null })}>
                  {t('close')}
                </button>
              </div>
              <p className="text-[11px] text-muted">{lang === 'ar' ? fa.roleAr : fa.role} · shared authorized tools</p>
              <div className="mt-2 min-h-0 flex-1 space-y-2 overflow-y-auto">
                {transcript
                  .filter((x) => x.agent === fa.id)
                  .map((x, i) => (
                    <div key={i} className={`rounded-lg px-3 py-2 text-[12px] ${x.kind === 'challenge' ? 'bg-watch/10 text-[#f5d9a8]' : 'bg-raised/50 text-[#d8e5f6]'}`}>
                      {x.kind === 'challenge' ? '⚑ ' : ''}
                      {x.text}
                      {x.tool && <div className="mt-1 font-mono text-[10px] text-cyan">{x.tool} · {x.ms?.toFixed(1)} ms</div>}
                    </div>
                  ))}
                {chat.map((m) => (
                  <div key={m.id} className={`rounded-lg px-3 py-2 text-[12px] whitespace-pre-line ${m.role === 'user' ? 'ms-6 bg-blue/20 text-white' : 'bg-raised/50 text-[#d8e5f6]'}`}>
                    {m.text}
                    {m.tools && <div className="mt-1 font-mono text-[10px] text-cyan">{m.tools.map((x) => x.tool).join(' · ')}</div>}
                  </div>
                ))}
              </div>
              <form
                className="mt-2 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (q.trim()) void askAgent(b, fa.id, q, mission)
                  setQ('')
                }}
              >
                <input className="field flex-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('askPlaceholder')} aria-label="Ask specialist" />
                <button className="btn btn-primary !px-3" disabled={busy} aria-label="Send">
                  <Send size={14} className="rtl:rotate-180" />
                </button>
              </form>
            </>
          ) : (
            <>
              <h3 className="text-[14px] font-semibold text-white">AI Board transcript</h3>
              <div className="mt-2 min-h-0 flex-1 space-y-2 overflow-y-auto">
                {transcript.map((x, i) => {
                  const a = AGENTS.find((y) => y.id === x.agent)!
                  return (
                    <div key={i} className={`rounded-lg px-3 py-2 text-[12px] ${x.kind === 'challenge' ? 'bg-watch/10 text-[#f5d9a8]' : 'bg-raised/50 text-[#d8e5f6]'}`}>
                      <b style={{ color: a.color }}>{lang === 'ar' ? a.nameAr : a.name}</b> {x.kind === 'challenge' ? '· challenge' : `· ${x.tool}`}
                      <div className="mt-0.5">{x.text}</div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
