// Static environment of the Cash World diorama (decorative — never encodes financial data).
import { useMemo } from 'react'
import * as THREE from 'three'
import { prng } from '../core/hash'
import { GeoBuilder } from './geo'
import { HX, HZ, RING, SEGMENTS, generateLots, inReserved, onRoad, type Lot } from './layout'
import { corrugated, glassFacade, groundTexture, houseFacade, officeFacade, resiFacade, roofTex, strataTex } from './textures'

export function useLots() {
  return useMemo(() => generateLots(), [])
}

function Island({ lots, ppu }: { lots: Lot[]; ppu: number }) {
  const ground = useMemo(() => groundTexture(ppu, lots), [lots, ppu])
  const strata = useMemo(() => {
    const t = strataTex().clone()
    t.needsUpdate = true
    t.repeat.set(8, 1)
    return t
  }, [])
  const depth = 4.2
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[HX * 2, HZ * 2]} />
        <meshStandardMaterial map={ground} roughness={0.92} metalness={0.02} />
      </mesh>
      <mesh position={[0, -depth / 2 - 0.01, 0]}>
        <boxGeometry args={[HX * 2, depth, HZ * 2]} />
        <meshStandardMaterial map={strata} roughness={1} color="#b8a898" />
      </mesh>
      {/* lower plinth + soft underglow (diorama on a pedestal) */}
      <mesh position={[0, -depth - 0.6, 0]}>
        <boxGeometry args={[HX * 2 - 3, 1.2, HZ * 2 - 3]} />
        <meshStandardMaterial color="#0a1426" roughness={0.6} metalness={0.4} />
      </mesh>
      <mesh position={[0, -depth - 1.25, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[HX * 2 + 20, HZ * 2 + 20]} />
        <meshBasicMaterial color="#2f7bff" transparent opacity={0.06} />
      </mesh>
      {/* marina water */}
      <mesh position={[-HX + 2.75, 0.03, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[5.5, 14]} />
        <meshStandardMaterial color="#0c3352" metalness={0.85} roughness={0.12} transparent opacity={0.92} />
      </mesh>
    </group>
  )
}

function Buildings({ lots }: { lots: Lot[] }) {
  const meshes = useMemo(() => {
    const glassB = new GeoBuilder()
    const glassT = new GeoBuilder()
    const office = new GeoBuilder()
    const resi = new GeoBuilder()
    const house = new GeoBuilder()
    const roofs = new GeoBuilder()
    const houseRoof = new GeoBuilder()
    const trim = new GeoBuilder()
    const crown = new GeoBuilder()
    for (const l of lots) {
      const rnd = prng(l.seed)
      const u = rnd() * 3
      if (l.type === 'tower') {
        const gb = rnd() < 0.55 ? glassB : glassT
        const podH = 0.5 + rnd() * 0.4
        trim.box(l.x, l.z, l.w + 0.25, l.d + 0.25, 0, podH)
        let w = l.w
        let d = l.d
        let y = podH
        const tiers = l.h > 9 ? 3 : l.h > 6 ? 2 : 1
        for (let t = 0; t < tiers; t++) {
          const top = t === tiers - 1 ? l.h : y + (l.h - podH) * (t === 0 ? 0.6 : 0.25)
          gb.walls(l.x, l.z, w, d, y, top, 0, u + t)
          roofs.roof(l.x, l.z, w, d, top)
          trim.walls(l.x, l.z, w + 0.04, d + 0.04, top - 0.06, top + 0.08, 0, 0, 1, 1)
          y = top
          w *= 0.78
          d *= 0.78
        }
        crown.walls(l.x, l.z, w / 0.78 + 0.05, d / 0.78 + 0.05, l.h + 0.08, l.h + 0.14, 0, 0, 1, 1)
        if (rnd() < 0.6) trim.box(l.x + (rnd() - 0.5) * w * 0.4, l.z + (rnd() - 0.5) * d * 0.4, w * 0.35, d * 0.3, l.h, l.h + 0.35)
        if (l.h > 10 && rnd() < 0.5) trim.box(l.x, l.z, 0.06, 0.06, l.h, l.h + 1.6)
      } else if (l.type === 'office') {
        office.walls(l.x, l.z, l.w, l.d, 0, l.h, 0, u)
        roofs.roof(l.x, l.z, l.w, l.d, l.h)
        trim.walls(l.x, l.z, l.w + 0.06, l.d + 0.06, l.h, l.h + 0.12, 0, 0, 1, 1)
        trim.box(l.x + (rnd() - 0.5) * 0.4, l.z + (rnd() - 0.5) * 0.4, l.w * 0.3, l.d * 0.25, l.h, l.h + 0.28)
      } else if (l.type === 'resi') {
        resi.walls(l.x, l.z, l.w, l.d, 0, l.h, 0, u, 0.55 * 4, 0.36 * 4)
        roofs.roof(l.x, l.z, l.w, l.d, l.h)
        trim.walls(l.x, l.z, l.w + 0.06, l.d + 0.06, l.h, l.h + 0.1, 0, 0, 1, 1)
      } else if (l.type === 'house') {
        const rot = rnd() < 0.5 ? 0 : Math.PI / 2
        house.walls(l.x, l.z, l.w * 0.8, l.d * 0.8, 0, l.h, rot, 0, 0.9, 0.62)
        houseRoof.gable(l.x, l.z, l.w * 0.8, l.d * 0.8, l.h, 0.38, rot)
      }
    }
    return { glassB: glassB.build(), glassT: glassT.build(), office: office.build(), resi: resi.build(), house: house.build(), roofs: roofs.build(), houseRoof: houseRoof.build(), trim: trim.build(), crown: crown.build() }
  }, [lots])
  const mats = useMemo(() => {
    const [gb, gbe] = glassFacade('blue')
    const [gt, gte] = glassFacade('teal')
    const [of, ofe] = officeFacade()
    const [rs, rse] = resiFacade()
    const [hs, hse] = houseFacade()
    return {
      glassB: new THREE.MeshStandardMaterial({ map: gb, emissiveMap: gbe, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1.5, metalness: 0.75, roughness: 0.16, envMapIntensity: 1.4 }),
      glassT: new THREE.MeshStandardMaterial({ map: gt, emissiveMap: gte, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1.1, metalness: 0.7, roughness: 0.2, envMapIntensity: 1.3 }),
      office: new THREE.MeshStandardMaterial({ map: of, emissiveMap: ofe, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1.1, metalness: 0.25, roughness: 0.55 }),
      resi: new THREE.MeshStandardMaterial({ map: rs, emissiveMap: rse, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1.0, roughness: 0.8 }),
      house: new THREE.MeshStandardMaterial({ map: hs, emissiveMap: hse, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.9, roughness: 0.85 }),
      roofs: new THREE.MeshStandardMaterial({ map: roofTex(), roughness: 0.85, metalness: 0.1 }),
      houseRoof: new THREE.MeshStandardMaterial({ color: '#5b3a32', roughness: 0.7 }),
      trim: new THREE.MeshStandardMaterial({ color: '#c9cfd6', roughness: 0.5, metalness: 0.35 }),
      crown: new THREE.MeshStandardMaterial({ color: '#0b1220', emissive: new THREE.Color('#9fd8ff'), emissiveIntensity: 1.6 }),
    }
  }, [])
  return (
    <group>
      {(Object.keys(meshes) as (keyof typeof meshes)[]).map((k) => (
        <mesh key={k} geometry={meshes[k]} material={mats[k]} castShadow={k !== 'crown'} receiveShadow />
      ))}
    </group>
  )
}

function Trees({ lots, count }: { lots: Lot[]; count: number }) {
  const data = useMemo(() => {
    const rnd = prng(314)
    const pts: [number, number, number][] = []
    for (const l of lots) {
      if (l.type === 'park') for (let k = 0; k < 7; k++) pts.push([l.x + (rnd() - 0.5) * l.w * 1.1, l.z + (rnd() - 0.5) * l.d * 1.1, 0.75 + rnd() * 0.5])
      if (l.type === 'house') pts.push([l.x + l.w * 0.55, l.z + (rnd() - 0.5) * l.d, 0.7 + rnd() * 0.4])
    }
    // boulevard trees
    for (const s of SEGMENTS) {
      if (s.kind === 'street') continue
      const [ax, az] = s.a
      const [bx, bz] = s.b
      const L = Math.hypot(bx - ax, bz - az)
      const nx = -(bz - az) / L
      const nz = (bx - ax) / L
      for (let t = 1.2; t < L; t += 2.1)
        for (const side of [-1, 1]) {
          const x = ax + ((bx - ax) * t) / L + nx * side * (s.w / 2 + 0.75)
          const z = az + ((bz - az) * t) / L + nz * side * (s.w / 2 + 0.75)
          if (Math.hypot(x, z) < RING.outer + 1 || inReserved(x, z, -1.5)) continue
          if (SEGMENTS.some((o) => o !== s && onRoadSeg(x, z, o))) continue
          pts.push([x, z, 0.55 + rnd() * 0.2])
        }
    }
    // island fringe greenery
    for (let i = 0; i < 220; i++) {
      const side = Math.floor(rnd() * 4)
      const t = rnd() * 2 - 1
      const x = side < 2 ? t * (HX - 1) : (side === 2 ? -1 : 1) * (HX - 0.7 - rnd() * 0.8)
      const z = side < 2 ? (side === 0 ? -1 : 1) * (HZ - 0.7 - rnd() * 0.8) : t * (HZ - 1)
      if (onRoad(x, z, 0) || (x < -HX + 6 && Math.abs(z) < 7.5)) continue
      pts.push([x, z, 0.6 + rnd() * 0.5])
    }
    return pts.slice(0, count)
  }, [lots, count])
  const { trunk, crown, crownGeo, trunkGeo } = useMemo(() => {
    const crownGeo = new THREE.IcosahedronGeometry(0.42, 1)
    const trunkGeo = new THREE.CylinderGeometry(0.035, 0.05, 0.4, 5)
    const rnd = prng(7)
    const crown = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), data.length)
    const trunk = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: '#4a3526', roughness: 1 }), data.length)
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const col = new THREE.Color()
    data.forEach(([x, z, s], i) => {
      m.compose(new THREE.Vector3(x, 0.2 * s, z), q, new THREE.Vector3(s, s, s))
      trunk.setMatrixAt(i, m)
      m.compose(new THREE.Vector3(x, 0.58 * s, z), q.setFromEuler(new THREE.Euler(0, rnd() * 6, 0)), new THREE.Vector3(s, s * (0.9 + rnd() * 0.4), s))
      crown.setMatrixAt(i, m)
      crown.setColorAt(i, col.setHSL(0.26 + rnd() * 0.08, 0.45 + rnd() * 0.2, 0.22 + rnd() * 0.12))
    })
    crown.castShadow = true
    crown.receiveShadow = true
    return { trunk, crown, crownGeo, trunkGeo }
  }, [data])
  void crownGeo
  void trunkGeo
  return (
    <group>
      <primitive object={trunk} />
      <primitive object={crown} />
    </group>
  )
}

function onRoadSeg(x: number, z: number, s: (typeof SEGMENTS)[number]) {
  const [ax, az] = s.a
  const [bx, bz] = s.b
  const vx = bx - ax
  const vz = bz - az
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)))
  return Math.hypot(x - (ax + t * vx), z - (az + t * vz)) < s.w / 2 + 0.4
}

function StreetLights() {
  const { poles, heads } = useMemo(() => {
    const pts: [number, number][] = []
    for (const s of SEGMENTS) {
      if (s.kind === 'street') continue
      const [ax, az] = s.a
      const [bx, bz] = s.b
      const L = Math.hypot(bx - ax, bz - az)
      const nx = -(bz - az) / L
      const nz = (bx - ax) / L
      for (let t = 0.8; t < L; t += 3.2)
        for (const side of [-1, 1]) {
          const x = ax + ((bx - ax) * t) / L + nx * side * (s.w / 2 + 0.3)
          const z = az + ((bz - az) * t) / L + nz * side * (s.w / 2 + 0.3)
          if (Math.hypot(x, z) < RING.outer + 0.5) continue
          pts.push([x, z])
        }
    }
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 14) pts.push([Math.cos(a) * (RING.outer + 0.35), Math.sin(a) * (RING.outer + 0.35)])
    const poleGeo = new THREE.CylinderGeometry(0.018, 0.024, 0.75, 5)
    const headGeo = new THREE.BoxGeometry(0.12, 0.04, 0.07)
    const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: '#59616c', metalness: 0.6, roughness: 0.4 }), pts.length)
    const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ color: '#fff', emissive: new THREE.Color('#ffd49a'), emissiveIntensity: 3.2 }), pts.length)
    const m = new THREE.Matrix4()
    pts.forEach(([x, z], i) => {
      m.makeTranslation(x, 0.375, z)
      poles.setMatrixAt(i, m)
      m.makeTranslation(x, 0.76, z)
      heads.setMatrixAt(i, m)
    })
    return { poles, heads }
  }, [])
  return (
    <group>
      <primitive object={poles} />
      <primitive object={heads} />
    </group>
  )
}

export function CityEnvironment({ quality }: { quality: 'high' | 'balanced' | 'low' }) {
  const lots = useLots()
  return (
    <group>
      <Island lots={lots} ppu={quality === 'low' ? 22 : quality === 'balanced' ? 34 : 46} />
      <Buildings lots={lots} />
      <Trees lots={lots} count={quality === 'low' ? 500 : 1400} />
      <StreetLights />
    </group>
  )
}

export const corrTex = corrugated
