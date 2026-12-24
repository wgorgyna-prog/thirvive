import {proof} from '../../../src/foundation.mjs'
// One versioned business state for the whole app. Every view (KPIs, 3D world, solver, AI tools) derives
// from Business → buildSnapshot(). Browser-local persistence is a prototype convenience, NOT security.
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AgentId, AgentTask } from '../core/agents'
import { DATASETS, blankBusiness } from '../core/datasets'
import { appendAudit, approve as approveFn, draftAction, editAction as editFn, execute as executeFn, invalidateStale, planFromMission, type Action, type AuditEntry, type DecisionRecord, type Plan } from '../core/governance'
import { missionSpec, runMission, type MissionResult, type MissionType } from '../core/missions'
import { acceptRun } from '../core/governance'
import { buildSnapshot, type ScenarioAssumption } from '../core/twin'
import type { Business, Settlement } from '../core/types'
import type { Lang } from '../ui/i18n'
import { getHighs } from './highs'

export type Scene = 'city' | 'hq' | 'lab'
export type Panel =
  | 'cash-now'
  | 'cash-ahead'
  | 'outlook'
  | 'evidence'
  | 'data-health'
  | 'audit'
  | 'missions'
  | 'scenarios'
  | 'recovery'
  | 'protection'
  | 'optimize'
  | 'funding'
  | 'decisions'
  | 'actions'
  | 'outcomes'
  | 'connections'
  | 'privacy'
  | 'mcp'
  | 'workspace'
  | 'traceability'
export type Mode = 'live' | 'simulate' | 'replay'
export type DistrictId = 'core' | 'customers' | 'suppliers' | 'operations' | 'payroll' | 'funding' | 'recovery' | 'hq' | 'lab'
export type Selection = { kind: 'district'; id: DistrictId } | { kind: 'event'; id: string } | null

export interface HistoryEntry {
  hash: string
  revision: number
  at: number
  label: string
  business: Business
}
export interface SavedScenario {
  id: string
  businessId: string
  name: string
  baseHash: string
  assumptions: ScenarioAssumption[]
  ids: string[]
  author: string
  comments: { by: string; text: string; at: number }[]
  votes: Record<string, 'support' | 'dissent'>
}
export interface ChatMsg {
  id: string
  role: 'user' | 'agent'
  agent?: AgentId
  text: string
  tools?: { tool: string; ok: boolean; ms: number; citations: string[] }[]
  provider?: string
  at: number
}

interface State {
  businesses: Business[]
  activeId: string
  lang: Lang
  sound: 'off' | 'key' | 'interactive'
  reducedMotion: boolean
  quality: 'high' | 'balanced' | 'low'
  view: '3d' | 'list'
  railCollapsed: boolean
  analystOpen: boolean
  scene: Scene
  panel: Panel | null
  mode: Mode
  day: number
  playing: boolean
  selection: Selection
  missionOverride: Record<string, MissionType | undefined>
  scenario: Record<string, { assumptions: ScenarioAssumption[]; ids: string[] }>
  saved: SavedScenario[]
  plans: Plan[]
  actions: Action[]
  decisions: DecisionRecord[]
  audit: AuditEntry[]
  history: Record<string, HistoryEntry[]>
  replayIndex: number
  squad: Record<string, { mode: 'solo' | 'squad'; members: { name: string; role: string }[] }>
  reoptLog: { at: number; businessId: string; msg: string }[]
  chat: Record<string, ChatMsg[]>
  tasks: AgentTask[]
  boardSession: boolean
  labLeft: string
  labRight: string
  focusAgent: AgentId | null
  transcript: { agent: AgentId; text: string; kind: 'finding' | 'challenge'; tool?: string; ms?: number }[]
  results: Record<string, MissionResult>
  pending: Record<string, boolean>
  highsReady: boolean
  tourDone: boolean
  shockPct: Record<string, number | undefined>
  // actions
  set: (p: Partial<State>) => void
  navigate: (scene: Scene, panel?: Panel | null) => void
  openPanel: (p: Panel | null) => void
  select: (s: Selection) => void
  setActive: (id: string) => void
  addBusiness: (kind: 'blank' | number, name?: string) => void
  removeBusiness: (id: string) => void
  resetBusiness: (id: string) => void
  updateBusiness: (id: string, fn: (b: Business) => Business, label: string) => void
  recordSettlement: (id: string, s: Settlement) => void
  setScenario: (id: string, v: { assumptions: ScenarioAssumption[]; ids: string[] }) => void
  requestMission: (b: Business, type: MissionType) => Promise<void>
  choosePlan: (r: MissionResult) => void
  approveAction: (id: string) => void
  editAction: (id: string, patch: Partial<Pick<Action, 'recipient' | 'subject' | 'body' | 'amountMinor' | 'targetDate'>>) => void
  executeAction: (id: string) => void
  log: (businessId: string, kind: DecisionRecord['kind'], ref: string, snapshotHash: string, rationale: string, extra?: Partial<DecisionRecord>) => void
  pushChat: (businessId: string, m: ChatMsg) => void
}

export const resultKey = (b: Business, t: MissionType, shock?: number) => `${b.id}:${b.revision}:${t}:${shock ?? ''}:${b.facilities.map((f) => +f.enabled).join('')}`

/** Hash of the CURRENT snapshot for a mission (used to detect stale plans/approvals). */
export function currentMissionHash(b: Business, type: MissionType, shock?: number) {
  const spec = missionSpec(b, type, { shockPct: shock })
  return buildSnapshot(b, spec.horizon, spec.assumptions).hash
}

const initial: Business[] = [proof.book.b]
const outsideProof = ():never => { throw Error('Use the shared ledger for financial changes') }

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      businesses: initial,
      activeId: initial[0].id,
      lang: proof.contract.lang,
      sound: 'off',
      reducedMotion: typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      quality: typeof window !== 'undefined' && window.innerWidth < 800 ? 'low' : 'high',
      view: '3d',
      railCollapsed: typeof window !== 'undefined' && window.innerWidth < 1520,
      analystOpen: typeof window !== 'undefined' && window.innerWidth >= 1100,
      scene: 'city',
      panel: null,
      mode: 'live',
      day: proof.contract.day,
      playing: false,
      selection: null,
      missionOverride: {},
      scenario: {},
      saved: [],
      plans: [],
      actions: [],
      decisions: [],
      audit: [],
      history: {},
      replayIndex: 0,
      squad: {},
      reoptLog: [],
      chat: {},
      tasks: [],
      boardSession: false,
      labLeft: 'baseline',
      labRight: 'recommended',
      focusAgent: null,
      transcript: [],
      results: {},
      pending: {},
      highsReady: false,
      tourDone: true,
      shockPct: {},
      set: (p) => set(p),
      navigate: (scene, panel = null) => {
        set({ scene, panel, selection: null })
        syncUrl(scene, panel)
      },
      openPanel: (panel) => {
        set({ panel })
        syncUrl(get().scene, panel)
      },
      select: (selection) => set({ selection }),
      setActive: outsideProof,
      addBusiness: outsideProof,
      resetBusiness: outsideProof,
      removeBusiness: outsideProof,
      updateBusiness: outsideProof,
      recordSettlement: outsideProof,
      setScenario: outsideProof,
      // The synthetic routes only consume the verified decision service.
      requestMission: async () => {},
      choosePlan: outsideProof,
      approveAction: outsideProof,
      editAction: outsideProof,
      executeAction: outsideProof,
      log: (businessId, kind, ref, snapshotHash, rationale, extra = {}) => {
        const at = Date.now()
        set({ decisions: [...get().decisions, { id: `DEC-${get().decisions.length + 1}`, at, actor: 'Owner (synthetic)', kind, ref, snapshotHash, rationale, ...extra }].slice(-300), audit: appendAudit(get().audit, 'Owner (synthetic)', `${kind}:${businessId}`, ref, at).slice(-400) })
      },
      pushChat: (businessId, m) => set({ chat: { ...get().chat, [businessId]: [...(get().chat[businessId] ?? []), m].slice(-60) } }),
    }),
    {
      name: 'thirvive-proof-view',
      skipHydration:true,
      partialize: () => ({}),
    },
  ),
)

export const PANELS: Panel[] = ['cash-now', 'cash-ahead', 'outlook', 'evidence', 'data-health', 'audit', 'missions', 'scenarios', 'recovery', 'protection', 'optimize', 'funding', 'decisions', 'actions', 'outcomes', 'connections', 'privacy', 'mcp', 'workspace', 'traceability']

export function parseUrl(path: string): { scene: Scene; panel: Panel | null } {
  const seg = path.replace(/^\/+|\/+$/g, '').split('/')
  let scene: Scene = 'city'
  let panel: Panel | null = null
  for (const s of seg) {
    if (s === 'hq') scene = 'hq'
    else if (s === 'lab') scene = 'lab'
    else if ((PANELS as string[]).includes(s)) panel = s as Panel
  }
  return { scene, panel }
}

function syncUrl(scene: Scene, panel: Panel | null) {
  if (typeof window === 'undefined') return
  const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/$/, '')
  const path = base + '/' + [scene === 'city' ? '' : scene, panel ?? ''].filter(Boolean).join('/')
  if (window.location.pathname !== path) window.history.pushState({}, '', path + window.location.search)
}
