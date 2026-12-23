// Module 24 — six specialists sharing ONE tool registry. Narration here is DETERMINISTIC (template over
// tool results). An LLM provider can be plugged in through AIProvider; none is configured in this build.
import { callTool, type ToolCtx, type ToolResult } from './tools.ts'
import type { MissionType } from './missions.ts'

export type AgentId = 'cfo' | 'guardian' | 'recovery' | 'risk' | 'strategy' | 'operations'

export interface AgentDef {
  id: AgentId
  name: string
  nameAr: string
  role: string
  roleAr: string
  color: string
  plan: (mission: MissionType) => { tool: string; args?: Record<string, unknown> }[]
  challenge: (results: ToolResult[]) => string | null
}

export const AGENTS: AgentDef[] = [
  { id: 'cfo', name: 'AI CFO', nameAr: 'المدير المالي الذكي', role: 'Objective, trade-offs and decision', roleAr: 'الهدف والمفاضلات والقرار', color: '#65DDE6', plan: (m) => [{ tool: 'get_cash_now' }, { tool: 'optimize_plan', args: { mission: m } }], challenge: (r) => (r.some((x) => /partial plan/.test(x.summary)) ? 'The plan is partial: the reserve target is not met. We should not declare success.' : null) },
  { id: 'guardian', name: 'Cash Guardian', nameAr: 'حارس النقد', role: 'Reserve, outflows and policy', roleAr: 'الاحتياطي والمدفوعات والسياسة', color: '#35CDA2', plan: () => [{ tool: 'get_cash_pressure' }, { tool: 'explain_cash_period', args: {} }], challenge: () => 'Mandatory payroll and tax stay fixed — only eligible levers can move.' },
  { id: 'recovery', name: 'Recovery Specialist', nameAr: 'أخصائي التحصيل', role: 'Receivables, eligibility and timing', roleAr: 'المستحقات والأهلية والتوقيت', color: '#8BE38F', plan: () => [{ tool: 'list_recoverable_items' }], challenge: (r) => (r.some((x) => /need evidence/.test(x.summary) && !/0 need evidence/.test(x.summary)) ? 'Some recovery items lack evidence; they stay conditional and are excluded from the solve.' : null) },
  { id: 'risk', name: 'Risk Detective', nameAr: 'محقق المخاطر', role: 'Evidence, data health and stress', roleAr: 'الأدلة وجودة البيانات والضغط', color: '#E8B75A', plan: () => [{ tool: 'get_data_health' }, { tool: 'stress_test', args: { ids: [] } }], challenge: (r) => (r.some((x) => /breach reserve/.test(x.summary) && !/^0\//.test(x.summary)) ? 'Baseline fails under stress; any plan must be re-tested with late receipts.' : null) },
  { id: 'strategy', name: 'Strategy Architect', nameAr: 'مهندس الاستراتيجية', role: 'Scenarios, optimization and challenge', roleAr: 'السيناريوهات والتحسين والتحدي', color: '#9B8CFF', plan: (m) => [{ tool: 'optimize_plan', args: { mission: m } }], challenge: () => 'The solver is optimal only for the modeled interventions and dates — new levers need evidence before they count.' },
  { id: 'operations', name: 'Operations Partner', nameAr: 'شريك العمليات', role: 'Continuity, suppliers and feasibility', roleAr: 'الاستمرارية والموردون والجدوى', color: '#F08B46', plan: () => [{ tool: 'request_supplier_change', args: {} }], challenge: () => 'Supplier deferrals are only modeled where an agreement exists; nothing is assumed.' },
]

export type TaskState = 'idle' | 'queued' | 'running' | 'completed' | 'error'

export interface AgentTask {
  id: string
  agent: AgentId
  tool: string
  args: Record<string, unknown>
  state: TaskState
  result?: ToolResult
  startedAt?: number
  endedAt?: number
}

export interface AIProvider {
  id: string
  label: string
  isLLM: boolean
  available: boolean
  respond(input: { question: string; results: ToolResult[]; lang: 'en' | 'ar' }): Promise<string>
}

/** Default provider: deterministic narration over tool results (clearly labeled, not an LLM). */
export const deterministicProvider: AIProvider = {
  id: 'deterministic',
  label: 'Deterministic tool narration (no LLM)',
  isLLM: false,
  available: true,
  async respond({ results }) {
    return results.map((r) => r.summary).join('\n\n')
  },
}

/** Route free text to authorized tools (keyword router, EN + AR). */
export function routeQuestion(q: string, mission: MissionType): { tool: string; args: Record<string, unknown> }[] {
  const t = q.toLowerCase()
  const day = Number((t.match(/day\s*(\d+)/) ?? t.match(/يوم\s*(\d+)/) ?? [])[1])
  const out: { tool: string; args: Record<string, unknown> }[] = []
  if (/why|explain|cause|لماذا|اشرح|سبب/.test(t)) out.push({ tool: 'explain_cash_period', args: day ? { day } : {} })
  if (/optimi|best|plan|solve|recommend|أفضل|خطة|حل|توصية/.test(t)) out.push({ tool: 'optimize_plan', args: { mission } })
  if (/evidence|proof|source|دليل|مصدر/.test(t)) out.push({ tool: 'get_data_health', args: {} })
  if (/risk|stress|fail|worst|مخاطر|ضغط|أسوأ/.test(t)) out.push({ tool: 'stress_test', args: { ids: [] } })
  if (/recover|collect|overdue|invoice|تحصيل|متأخر|فاتورة/.test(t)) out.push({ tool: 'list_recoverable_items', args: {} })
  if (/supplier|defer|مورد|تأجيل/.test(t)) out.push({ tool: 'request_supplier_change', args: {} })
  if (/hire|hiring|توظيف/.test(t)) out.push({ tool: 'optimize_plan', args: { mission: 'hire' } })
  if (/expan|توسع/.test(t)) out.push({ tool: 'optimize_plan', args: { mission: 'expand' } })
  if (/cash|balance|now|نقد|رصيد/.test(t) || out.length === 0) out.push({ tool: 'get_cash_now', args: {} })
  return out.slice(0, 3)
}

export function runAgentPlan(ctx: ToolCtx, agent: AgentDef, mission: MissionType): ToolResult[] {
  return agent.plan(mission).map((p) => callTool(ctx, p.tool, p.args ?? {}))
}
