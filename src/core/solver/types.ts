export type SolverStatus = 'OPTIMAL' | 'FEASIBLE' | 'INFEASIBLE' | 'UNKNOWN' | 'TIME_LIMIT' | 'ERROR'

export interface StageResult {
  name: string
  status: SolverStatus
  raw: string
  objective: number | null
}

export type ObjectiveStage = 'neg' | 'gap' | 'cost' | 'count' | 'tie' | 'disruption' | 'preference' | 'max_recovered' | 'max_savings' | 'max_ending' | 'effort'

export interface Problem {
  /** Days on which liquidity constraints apply (cash is piecewise constant between event days, so this is exact). */
  fromDay: number
  candidates: string[]
  excluded: { id: string; code: string; reason: string }[]
  reserve: boolean
  objective: ObjectiveStage[]
  /** diagnostic stages if strict is infeasible */
  diagnostic: ObjectiveStage[]
  maxDebtMinor?: number
  savingsTargetMinor?: number
  effortCapacityHours?: number
  /** groups requiring exactly one selection (growth decision under test) */
  requiredGroups: string[]
  timeLimitSec?: number
  injectStatus?: string
  /** no-good cuts: exclude exactly these selections (used for distinct alternatives) */
  cuts?: string[][]
}

export interface SolverRun {
  runId: string
  engine: string
  snapshotHash: string
  mode: 'strict' | 'diagnostic'
  status: SolverStatus
  targetMet: boolean | null
  partial: boolean
  selected: string[]
  selectedCodes: string[]
  stages: StageResult[]
  elapsedMs: number
  candidates: string[]
  excluded: { id: string; code: string; reason: string }[]
  constraints: string[]
  proof: string
  model?: string
  injected?: boolean
  gap?: number | null
}
