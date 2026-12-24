// Derived view models. Every number shown anywhere comes from these functions over the canonical snapshot.
import { useEffect, useMemo } from 'react'
import { evaluate, type Evaluation } from '../core/cashpath'
import { assessState, type MissionResult, type MissionType } from '../core/missions'
import { buildSnapshot } from '../core/twin'
import type { Business, CashEvent, Intervention, Snapshot } from '../core/types'
import { levelOf, type Level } from '../ui/format'
import { resultKey, useStore, type DistrictId } from './store'

export function useActive(): Business {
  const id = useStore((s) => s.activeId)
  const list = useStore((s) => s.businesses)
  return list.find((b) => b.id === id) ?? list[0]
}

export function useSnapshot(b: Business, horizon = 91): Snapshot {
  return useMemo(() => buildSnapshot(b, horizon), [b, horizon])
}

/** The snapshot the world is currently showing: live, private scenario branch, or frozen replay version. */
export function useViewState() {
  const b = useActive()
  const mode = useStore((s) => s.mode)
  const scen = useStore((s) => s.scenario[b.id])
  const hist = useStore((s) => s.history[b.id])
  const replayIndex = useStore((s) => s.replayIndex)
  const live = useSnapshot(b)
  return useMemo(() => {
    if (mode === 'replay' && hist && hist.length) {
      const h = hist[Math.min(replayIndex, hist.length - 1)]
      return { b: h.business, s: buildSnapshot(h.business, 91), ids: [] as string[], label: `Replay · rev ${h.revision} · ${h.label}`, live, frozen: true }
    }
    if (mode === 'simulate' && scen) {
      const s = buildSnapshot(b, 91, scen.assumptions)
      const ids = scen.ids.filter((id) => s.interventions.some((i) => i.id === id))
      return { b, s, ids, label: 'Private scenario branch', live, frozen: false }
    }
    return { b, s: live, ids: [] as string[], label: 'Live · actual + expected', live, frozen: false }
  }, [b, mode, scen, hist, replayIndex, live])
}

export function useAssessment() {
  const b = useActive()
  const s = useSnapshot(b)
  return useMemo(() => assessState(b, s), [b, s])
}

export function useActiveMissionType(): MissionType {
  const b = useActive()
  const o = useStore((s) => s.missionOverride[b.id])
  const a = useAssessment()
  return o ?? a.objective
}

export function useMission(type: MissionType, bArg?: Business): MissionResult | null {
  const active = useActive()
  const b = bArg ?? active
  const shock = useStore((s) => s.shockPct[b.id])
  const key = resultKey(b, type, shock)
  const r = useStore((s) => s.results[key])
  const req = useStore((s) => s.requestMission)
  useEffect(() => {
    if (!r) void req(b, type)
  }, [key, r, req, b, type])
  return r ?? null
}

export function districtOfEvent(e: Pick<CashEvent, 'kind'>): DistrictId {
  switch (e.kind) {
    case 'receivable':
    case 'revenue':
    case 'receipt':
      return 'customers'
    case 'payable':
      return 'suppliers'
    case 'payroll':
    case 'tax':
      return 'payroll'
    case 'financing_draw':
    case 'financing_repayment':
    case 'fee':
      return 'funding'
    default:
      return 'operations'
  }
}

export function districtOfIntervention(i: Intervention): DistrictId {
  switch (i.lever) {
    case 'accelerate':
      return 'customers'
    case 'bill_work':
      return 'recovery'
    case 'defer_payable':
      return 'suppliers'
    case 'draw_facility':
      return 'funding'
    default:
      return 'operations'
  }
}

export interface DistrictModel {
  id: DistrictId
  level: Level
  amountMinor: number | null
  count: number
  atRisk: number
  sub: string
  events: CashEvent[]
  uncertain: number
}

export interface Packet {
  key: string
  eventId: string
  district: DistrictId
  amountMinor: number
  day: number
  t: number
  opacity: number
  certainty: CashEvent['certainty']
  label: string
  intervention?: string
}

export interface WorldModel {
  day: number
  cash: number
  reserve: number
  level: Level
  ev: Evaluation
  scaleMax: number
  districts: Record<DistrictId, DistrictModel>
  packets: Packet[]
  hash: string
}

const WINDOW_AHEAD = 12

export function worldModel(b: Business, s: Snapshot, ids: string[], day: number): WorldModel {
  const ev = evaluate(s, ids)
  const d = Math.max(1, Math.min(s.coverageDays, Math.round(day)))
  const cash = ev.path[d - 1] ?? s.opening
  const R = s.policy.reserveMinor
  const ivs = ids.map((id) => s.interventions.find((i) => i.id === id)!).filter(Boolean)
  const horizonEnd = s.coverageDays
  const mk = (id: DistrictId): DistrictModel => ({ id, level: 'safe', amountMinor: 0, count: 0, atRisk: 0, sub: '', events: [], uncertain: 0 })
  const districts = Object.fromEntries((['core', 'customers', 'suppliers', 'operations', 'payroll', 'funding', 'recovery', 'hq', 'lab'] as DistrictId[]).map((x) => [x, mk(x)])) as Record<DistrictId, DistrictModel>
  const evIds = new Set(b.evidence.filter((e) => e.tier === 'missing' || e.tier === 'estimated').map((e) => e.id))
  for (const e of s.events) {
    if (e.day < d || e.day > horizonEnd) continue
    const dm = districts[districtOfEvent(e)]
    dm.events.push(e)
    if (e.certainty !== 'conditional') dm.amountMinor! += e.amountMinor
    dm.count++
    const uncertain = e.certainty === 'expected' || e.certainty === 'conditional' || e.certainty === 'hypothetical' || e.evidenceIds.length === 0 || e.evidenceIds.every((x) => evIds.has(x))
    if (uncertain) dm.uncertain += Math.abs(e.amountMinor)
    if (e.mandatory && e.amountMinor < 0 && (ev.path[e.day - 1] ?? 0) < R) dm.atRisk++
  }
  // district risk levels from the model
  for (const id of ['suppliers', 'operations', 'payroll'] as DistrictId[]) {
    const dm = districts[id]
    const worst = dm.events.filter((e) => e.amountMinor < 0).reduce((m, e) => Math.min(m, ev.path[e.day - 1] ?? Infinity), Infinity)
    dm.level = isFinite(worst) ? levelOf(worst, R) : 'safe'
  }
  const overdue = s.issues.filter((i) => i.id.startsWith('OVD:') || i.id.startsWith('DSP:'))
  districts.customers.atRisk = overdue.length
  districts.customers.level = overdue.length ? 'watch' : 'safe'
  if (districts.customers.events.some((e) => e.certainty === 'conditional')) districts.customers.level = 'watch'
  const rec = s.interventions.filter((i) => i.lever === 'bill_work')
  districts.recovery.amountMinor = rec.filter((i) => i.eligibility === 'eligible').reduce((a, i) => a + i.recoveredMinor, 0) + overdue.reduce((a, i) => a + i.impactMinor, 0)
  districts.recovery.count = rec.length + overdue.length
  districts.recovery.level = districts.recovery.count ? 'watch' : 'safe'
  districts.recovery.uncertain = rec.filter((i) => i.eligibility !== 'eligible').reduce((a, i) => a + i.recoveredMinor, 0)
  const fac = s.interventions.filter((i) => i.lever === 'draw_facility')
  districts.funding.amountMinor = fac.length ? fac.reduce((a, i) => a + i.debtMinor, 0) : districts.funding.amountMinor
  districts.funding.count = fac.length
  districts.funding.level = fac.some((f) => f.eligibility === 'eligible') ? 'safe' : fac.length ? 'watch' : 'safe'
  districts.funding.uncertain = fac.filter((f) => f.eligibility !== 'eligible').reduce((a, i) => a + i.debtMinor, 0)
  districts.core.level = levelOf(cash, R)
  districts.core.amountMinor = cash
  // packets: dated events approaching (inflow → core) or leaving (core → district); position depends on chosen day
  const packets: Packet[] = []
  const push = (key: string, eventId: string, district: DistrictId, amountMinor: number, eday: number, certainty: CashEvent['certainty'], label: string, intervention?: string) => {
    const dt = eday - d
    if (dt > WINDOW_AHEAD || dt < -2) return
    const t = Math.max(0, Math.min(1, 1 - dt / WINDOW_AHEAD))
    packets.push({ key, eventId, district, amountMinor, day: eday, t, opacity: dt < 0 ? Math.max(0, 1 + dt / 2.5) : 1, certainty, label, intervention })
  }
  for (const e of s.events) push(e.id, e.id, districtOfEvent(e), e.amountMinor, e.day, e.certainty, e.label)
  for (const iv of ivs) iv.effects.forEach((ef, k) => push(`${iv.id}#${k}`, iv.id, districtOfIntervention(iv), ef.amountMinor, ef.day, 'conditional', iv.label, iv.code))
  const scaleMax = Math.max(s.opening, ...ev.path, R * 2, 1)
  return { day: d, cash, reserve: R, level: levelOf(cash, R), ev, scaleMax, districts, packets, hash: s.hash }
}

export function useWorld() {
  const v = useViewState()
  const day = useStore((s) => s.day)
  return useMemo(() => ({ ...v, world: worldModel(v.b, v.s, v.ids, day) }), [v, day])
}
