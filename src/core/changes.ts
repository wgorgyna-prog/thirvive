// Module 30 — Change Intelligence: explain differences between snapshot versions.
import { evaluate } from './cashpath.ts'
import type { Snapshot } from './types.ts'

export interface ChangeReport {
  fromHash: string
  toHash: string
  added: { id: string; label: string; day: number; amountMinor: number }[]
  removed: { id: string; label: string; day: number; amountMinor: number }[]
  changed: { id: string; label: string; from: string; to: string }[]
  eligibility: { code: string; from: string; to: string }[]
  minDelta: number
  breachShift: string
  material: boolean
}

export function diffSnapshots(a: Snapshot, b: Snapshot): ChangeReport {
  const ma = new Map(a.events.map((e) => [e.id, e]))
  const mb = new Map(b.events.map((e) => [e.id, e]))
  const added = [...mb.values()].filter((e) => !ma.has(e.id)).map((e) => ({ id: e.id, label: e.label, day: e.day, amountMinor: e.amountMinor }))
  const removed = [...ma.values()].filter((e) => !mb.has(e.id)).map((e) => ({ id: e.id, label: e.label, day: e.day, amountMinor: e.amountMinor }))
  const changed: ChangeReport['changed'] = []
  for (const [id, e] of mb) {
    const o = ma.get(id)
    if (o && (o.day !== e.day || o.amountMinor !== e.amountMinor || o.certainty !== e.certainty)) changed.push({ id, label: e.label, from: `D${o.day} ${o.amountMinor / 100} ${o.certainty}`, to: `D${e.day} ${e.amountMinor / 100} ${e.certainty}` })
  }
  const ia = new Map(a.interventions.map((i) => [i.id, i]))
  const eligibility: ChangeReport['eligibility'] = []
  for (const i of b.interventions) {
    const o = ia.get(i.id)
    if (!o) eligibility.push({ code: i.code, from: '—', to: i.eligibility })
    else if (o.eligibility !== i.eligibility) eligibility.push({ code: i.code, from: o.eligibility, to: i.eligibility })
  }
  for (const o of a.interventions) if (!b.interventions.find((i) => i.id === o.id)) eligibility.push({ code: o.code, from: o.eligibility, to: 'removed' })
  const ea = evaluate(a, [])
  const eb = evaluate(b, [])
  const breachShift = ea.firstBreachDay === eb.firstBreachDay ? 'unchanged' : `D${ea.firstBreachDay ?? '—'} → D${eb.firstBreachDay ?? '—'}`
  return { fromHash: a.hash, toHash: b.hash, added, removed, changed, eligibility, minDelta: eb.minMinor - ea.minMinor, breachShift, material: a.hash !== b.hash }
}
