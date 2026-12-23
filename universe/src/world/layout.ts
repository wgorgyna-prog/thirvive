// City plan: Cash Core plaza at the centre, an 8-way boulevard star (one boulevard per district, so
// financial pathways follow real streets), a square ring boulevard and dense procedural lots.
import { prng } from '../core/hash'
import type { DistrictId } from '../state/store'

export const ISLAND = { w: 84, d: 62 }
export const HX = ISLAND.w / 2
export const HZ = ISLAND.d / 2
export const RING = { inner: 7.4, outer: 9.6 }
export const ROAD_W = 2.3

export const HUBS: Record<DistrictId, [number, number]> = {
  core: [0, 0],
  customers: [-29, -21],
  suppliers: [29, -21],
  operations: [-29, 21],
  payroll: [0, 23.5],
  funding: [29, 21],
  recovery: [-34.5, 0],
  hq: [0, -23.5],
  lab: [33.5, 0],
}

export const RESERVED: { x: number; z: number; r: number }[] = [
  { x: -29, z: -21, r: 8.5 },
  { x: 29, z: -21, r: 9 },
  { x: -29, z: 21, r: 8 },
  { x: 0, z: 24, r: 6.2 },
  { x: 29, z: 21, r: 7.5 },
  { x: -36, z: 0, r: 7.5 },
  { x: 0, z: -24, r: 6.2 },
  { x: 34, z: 0, r: 7 },
]

export interface Seg {
  a: [number, number]
  b: [number, number]
  w: number
  kind: 'radial' | 'boulevard' | 'street'
}

function toEdge(dx: number, dz: number): [number, number] {
  const tx = dx === 0 ? Infinity : (HX - 0.2) / Math.abs(dx)
  const tz = dz === 0 ? Infinity : (HZ - 0.2) / Math.abs(dz)
  const t = Math.min(tx, tz)
  return [dx * t, dz * t]
}

export const RADIAL_DIRS: Record<Exclude<DistrictId, 'core'>, [number, number]> = (() => {
  const o = {} as Record<Exclude<DistrictId, 'core'>, [number, number]>
  for (const k of Object.keys(HUBS) as DistrictId[]) {
    if (k === 'core') continue
    const [x, z] = HUBS[k]
    const L = Math.hypot(x, z)
    o[k] = [x / L, z / L]
  }
  return o
})()

export const SEGMENTS: Seg[] = (() => {
  const s: Seg[] = []
  for (const k of Object.keys(RADIAL_DIRS) as (keyof typeof RADIAL_DIRS)[]) {
    const [dx, dz] = RADIAL_DIRS[k]
    const [hx, hz] = HUBS[k]
    const L = Math.hypot(hx, hz)
    const end = k === 'recovery' || k === 'lab' || k === 'hq' || k === 'payroll' ? L - 5.6 : L - 6.4
    void toEdge
    s.push({ a: [dx * (RING.outer - 0.3), dz * (RING.outer - 0.3)], b: [dx * end, dz * end], w: ROAD_W, kind: 'radial' })
  }
  for (const x of [-20, 20]) s.push({ a: [x, -HZ + 0.2], b: [x, HZ - 0.2], w: ROAD_W * 0.9, kind: 'boulevard' })
  for (const z of [-15, 15]) s.push({ a: [-HX + 0.2, z], b: [HX - 0.2, z], w: ROAD_W * 0.9, kind: 'boulevard' })
  // local streets for texture/detail
  for (const x of [-11, 11]) s.push({ a: [x, -HZ + 0.2], b: [x, HZ - 0.2], w: 1.5, kind: 'street' })
  for (const z of [-24.5, 24.5]) s.push({ a: [-HX + 0.2, z], b: [-8, z], w: 1.5, kind: 'street' }, { a: [8, z], b: [HX - 0.2, z], w: 1.5, kind: 'street' })
  for (const x of [-32, 32]) s.push({ a: [x, -9], b: [x, 9], w: 1.5, kind: 'street' })
  return s
})()

export function distToSeg(x: number, z: number, s: Seg) {
  const [ax, az] = s.a
  const [bx, bz] = s.b
  const vx = bx - ax
  const vz = bz - az
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)))
  return Math.hypot(x - (ax + t * vx), z - (az + t * vz))
}

export function onRoad(x: number, z: number, margin = 0.3) {
  const r = Math.hypot(x, z)
  if (r < RING.outer + margin) return true
  return SEGMENTS.some((s) => distToSeg(x, z, s) < s.w / 2 + 0.5 + margin)
}

export const inReserved = (x: number, z: number, pad = 0) => RESERVED.some((q) => Math.hypot(x - q.x, z - q.z) < q.r + pad)

export type LotType = 'tower' | 'office' | 'resi' | 'house' | 'park' | 'parking'
export interface Lot {
  x: number
  z: number
  w: number
  d: number
  h: number
  type: LotType
  rot: number
  seed: number
}

export function generateLots(): Lot[] {
  const rnd = prng(20270104)
  const lots: Lot[] = []
  const step = 2.75
  for (let x = -HX + 2.2; x <= HX - 2.2; x += step) {
    for (let z = -HZ + 2.2; z <= HZ - 2.2; z += step) {
      const jx = x + (rnd() - 0.5) * 0.35
      const jz = z + (rnd() - 0.5) * 0.35
      const r = Math.hypot(jx, jz)
      const edge = Math.min(HX - Math.abs(jx), HZ - Math.abs(jz))
      let type: LotType
      const u = rnd()
      if (r < 17) type = u < 0.08 ? 'park' : u < 0.62 ? 'tower' : 'office'
      else if (r < 27) type = u < 0.12 ? 'park' : u < 0.2 ? 'parking' : u < 0.55 ? 'office' : u < 0.62 ? 'tower' : 'resi'
      else type = u < 0.2 ? 'park' : u < 0.28 ? 'parking' : u < 0.45 ? 'resi' : 'house'
      if (edge < 3.2 && type === 'tower') type = 'office'
      const big = type === 'tower' || type === 'office'
      const w = type === 'house' ? 1.05 + rnd() * 0.35 : big ? 1.55 + rnd() * 0.75 : 1.5 + rnd() * 0.6
      const d = type === 'house' ? 0.95 + rnd() * 0.35 : big ? 1.45 + rnd() * 0.75 : 1.3 + rnd() * 0.6
      const half = Math.max(w, d) / 2 + 0.15
      const corners: [number, number][] = [
        [jx - half, jz - half],
        [jx + half, jz - half],
        [jx - half, jz + half],
        [jx + half, jz + half],
        [jx, jz],
      ]
      if (corners.some(([cx, cz]) => onRoad(cx, cz, 0.05))) continue
      if (inReserved(jx, jz, half)) continue
      const centrality = Math.max(0, 1 - r / 19)
      let h = 0
      if (type === 'tower') h = 3.6 + centrality * 9 * (0.55 + rnd() * 0.75) + rnd() * 1.6
      else if (type === 'office') h = 1.8 + rnd() * 2.8 + centrality * 2.5
      else if (type === 'resi') h = 1.4 + rnd() * 1.6
      else if (type === 'house') h = 0.55 + rnd() * 0.18
      lots.push({ x: jx, z: jz, w, d, h, type, rot: 0, seed: Math.floor(rnd() * 1e9) })
    }
  }
  return lots
}
