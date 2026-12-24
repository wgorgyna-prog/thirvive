// AI Board orchestration. Every task is a REAL authorized tool call on the canonical snapshot; the only
// artificial element is a short visual pacing delay so state transitions are perceivable (labeled in UI).
import { AGENTS, deterministicProvider, routeQuestion, type AgentId, type AgentTask } from '../core/agents'
import type { MissionType } from '../core/missions'
import { callTool } from '../core/tools'
import type { Business } from '../core/types'
import { makeCtx } from './toolctx'
import { useStore } from './store'

export const PACING_MS = 450
const sleep = (ms: number) => new Promise((r) => setTimeout(r, useStore.getState().reducedMotion ? 0 : ms))

function patchTask(id: string, p: Partial<AgentTask>) {
  useStore.setState((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...p } : t)) }))
}

export async function conveneBoard(b: Business, mission: MissionType) {
  const st = useStore.getState()
  if (st.boardSession && st.tasks.some((t) => t.state === 'running' || t.state === 'queued')) return
  const tasks: AgentTask[] = AGENTS.flatMap((a) => a.plan(mission).map((p, k) => ({ id: `${a.id}-${k}-${Date.now()}`, agent: a.id, tool: p.tool, args: p.args ?? {}, state: 'queued' as const })))
  useStore.setState({ boardSession: true, transcript: [], tasks })
  await sleep(1400) // specialists walk to the boardroom
  const ctx = makeCtx(b)
  for (const t of tasks) {
    patchTask(t.id, { state: 'running', startedAt: Date.now() })
    await sleep(PACING_MS)
    const r = callTool(ctx, t.tool, t.args)
    patchTask(t.id, { state: r.ok ? 'completed' : 'error', result: r, endedAt: Date.now() })
    useStore.setState((s) => ({ transcript: [...s.transcript, { agent: t.agent, text: r.summary, kind: 'finding', tool: t.tool, ms: r.ms }] }))
  }
  for (const a of AGENTS) {
    const results = useStore.getState().tasks.filter((t) => t.agent === a.id && t.result).map((t) => t.result!)
    const c = a.challenge(results)
    if (c) useStore.setState((s) => ({ transcript: [...s.transcript, { agent: a.id, text: c, kind: 'challenge' }] }))
  }
  useStore.getState().log(b.id, 'reoptimized', `AI Board ${mission}`, ctx.s.hash, `AI Board consulted (${tasks.length} tool calls). Advisory only — solver results, not votes, determine feasibility.`)
}

export function dismissBoard() {
  useStore.setState({ boardSession: false })
}

export async function askAgent(b: Business, agent: AgentId, question: string, mission: MissionType) {
  const ctx = makeCtx(b)
  const plan = routeQuestion(question, mission)
  const ids = plan.map((p, k) => ({ id: `${agent}-q${k}-${Date.now()}`, agent, tool: p.tool, args: p.args, state: 'queued' as const }))
  useStore.setState((s) => ({ tasks: [...s.tasks.filter((t) => t.state !== 'queued'), ...ids] }))
  const results = []
  for (const t of ids) {
    patchTask(t.id, { state: 'running', startedAt: Date.now() })
    await sleep(PACING_MS)
    const r = callTool(ctx, t.tool, t.args)
    results.push(r)
    patchTask(t.id, { state: r.ok ? 'completed' : 'error', result: r, endedAt: Date.now() })
  }
  const text = await deterministicProvider.respond({ question, results, lang: useStore.getState().lang })
  useStore.getState().pushChat(b.id, { id: 'q' + Date.now(), role: 'user', text: question, at: Date.now(), agent })
  useStore.getState().pushChat(b.id, { id: 'a' + Date.now(), role: 'agent', agent, text, provider: deterministicProvider.label, tools: results.map((r) => ({ tool: r.tool, ok: r.ok, ms: r.ms, citations: r.citations.slice(0, 6) })), at: Date.now() })
}

export function agentState(tasks: AgentTask[], id: AgentId): AgentTask['state'] {
  const mine = tasks.filter((t) => t.agent === id)
  if (!mine.length) return 'idle'
  if (mine.some((t) => t.state === 'running')) return 'running'
  if (mine.some((t) => t.state === 'error')) return 'error'
  if (mine.some((t) => t.state === 'queued')) return 'queued'
  return 'completed'
}
