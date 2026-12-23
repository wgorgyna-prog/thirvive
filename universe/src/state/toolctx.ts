import { useMemo } from 'react'
import { deterministicProvider, routeQuestion } from '../core/agents'
import { runMission, type MissionType } from '../core/missions'
import { callTool, type ToolCtx } from '../core/tools'
import type { Business } from '../core/types'
import { buildSnapshot } from '../core/twin'
import { highsInstance } from './highs'
import { resultKey, useStore } from './store'

export function makeCtx(b: Business): ToolCtx {
  const s = buildSnapshot(b, 91)
  return {
    b,
    s,
    mission: (t: MissionType) => {
      const st = useStore.getState()
      const key = resultKey(b, t, st.shockPct[b.id])
      if (st.results[key]) return st.results[key]
      if (!highsInstance) return null
      return runMission(highsInstance, b, t, { shockPct: st.shockPct[b.id] })
    },
  }
}

export function useToolCtx(b: Business) {
  return useMemo(() => makeCtx(b), [b])
}

export async function ask(b: Business, question: string, mission: MissionType) {
  const ctx = makeCtx(b)
  const plan = routeQuestion(question, mission)
  const results = plan.map((p) => callTool(ctx, p.tool, p.args))
  const text = await deterministicProvider.respond({ question, results, lang: useStore.getState().lang })
  return { text, results, provider: deterministicProvider.label }
}
