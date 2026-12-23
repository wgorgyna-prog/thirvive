// District landmark architecture. Each group is a REAL selectable 3D object bound to a financial district.
import { useCursor } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import type { DistrictModel } from '../state/derived'
import type { DistrictId } from '../state/store'
import { LEVEL_COLOR } from '../ui/format'
import { GeoBuilder } from './geo'
import { HUBS } from './layout'
import { M } from './materials'

function Walls({ x, z, w, d, y0 = 0, y1, rot = 0, mat, u = 0 }: { x: number; z: number; w: number; d: number; y0?: number; y1: number; rot?: number; mat: THREE.Material; u?: number }) {
  const g = useMemo(() => new GeoBuilder().walls(x, z, w, d, y0, y1, rot, u).build(), [x, z, w, d, y0, y1, rot, u])
  return <mesh geometry={g} material={mat} castShadow receiveShadow />
}
function Roof({ x, z, w, d, y, rot = 0 }: { x: number; z: number; w: number; d: number; y: number; rot?: number }) {
  const g = useMemo(() => new GeoBuilder().roof(x, z, w, d, y, rot).build(), [x, z, w, d, y, rot])
  return <mesh geometry={g} material={M.roof()} receiveShadow />
}
function Box({ p, s, mat, rot = 0, cast = true }: { p: [number, number, number]; s: [number, number, number]; mat: THREE.Material; rot?: number; cast?: boolean }) {
  return (
    <mesh position={p} rotation-y={rot} material={mat} castShadow={cast} receiveShadow>
      <boxGeometry args={s} />
    </mesh>
  )
}
function Tower({ x, z, w, d, h, variant = 'blue', crown, tiers = 2 }: { x: number; z: number; w: number; d: number; h: number; variant?: 'blue' | 'teal' | 'warm'; crown: string; tiers?: number }) {
  const parts: ReactNode[] = []
  let y = 0.5
  let ww = w
  let dd = d
  parts.push(<Box key="pod" p={[x, 0.25, z]} s={[w + 0.4, 0.5, d + 0.4]} mat={M.trim()} />)
  for (let t = 0; t < tiers; t++) {
    const top = t === tiers - 1 ? h : y + (h - 0.5) * (t === 0 ? 0.62 : 0.24)
    parts.push(<Walls key={'w' + t} x={x} z={z} w={ww} d={dd} y0={y} y1={top} mat={M.glass(variant)} u={x * 0.13 + t} />)
    parts.push(<Roof key={'r' + t} x={x} z={z} w={ww} d={dd} y={top} />)
    parts.push(<Box key={'c' + t} p={[x, top + 0.04, z]} s={[ww + 0.06, 0.08, dd + 0.06]} mat={M.glow(crown, 1.8)} cast={false} />)
    y = top
    ww *= 0.8
    dd *= 0.8
  }
  // corner light fins
  for (const [sx, sz] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ])
    parts.push(<Box key={`f${sx}${sz}`} p={[x + (sx * w) / 2, 0.5 + (h * 0.62) / 2, z + (sz * d) / 2]} s={[0.05, h * 0.62 - 0.2, 0.05]} mat={M.glow(crown, 1.2)} cast={false} />)
  return <group>{parts}</group>
}

function Truck({ p, rot, color }: { p: [number, number, number]; rot: number; color: string }) {
  return (
    <group position={p} rotation-y={rot}>
      <Box p={[0, 0.2, -0.35]} s={[0.36, 0.3, 0.32]} mat={M.paint(color, 0.4, 0.4)} />
      <Box p={[0, 0.27, 0.22]} s={[0.4, 0.42, 0.85]} mat={M.paint('#e9edf2', 0.5, 0.2)} />
      <Box p={[0, 0.27, -0.52]} s={[0.3, 0.12, 0.02]} mat={M.glow('#fff4d6', 1.5)} cast={false} />
    </group>
  )
}

function Columns({ x, z, w, n, h, r = 0.13 }: { x: number; z: number; w: number; n: number; h: number; r?: number }) {
  return (
    <group>
      {Array.from({ length: n }, (_v, i) => (
        <mesh key={i} position={[x - w / 2 + (i * w) / (n - 1), 0.45 + h / 2, z]} material={M.marble()} castShadow>
          <cylinderGeometry args={[r, r * 1.08, h, 12]} />
        </mesh>
      ))}
    </group>
  )
}

function Pediment({ x, z, w, d, y }: { x: number; z: number; w: number; d: number; y: number }) {
  const g = useMemo(() => new GeoBuilder().gable(x, z, d, w, y, 0.75, Math.PI / 2, 0.12).build(), [x, z, w, d, y])
  return <mesh geometry={g} material={M.marble()} castShadow />
}

function CivicHall({ accent }: { accent: string }) {
  // front faces north (towards the Cash Core)
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <Box key={i} p={[0, 0.075 + i * 0.15, -0.3 + i * 0.12]} s={[8.4 - i * 0.4, 0.15, 6.2 - i * 0.24]} mat={M.stone()} />
      ))}
      <Walls x={0} z={0.6} w={6.8} d={3.6} y0={0.45} y1={2.9} mat={M.stone()} />
      <Roof x={0} z={0.6} w={6.8} d={3.6} y={2.9} />
      {Array.from({ length: 9 }, (_v, i) => (
        <Box key={'win' + i} p={[-3 + i * 0.75, 1.6, -1.22]} s={[0.22, 1.3, 0.04]} mat={M.glow('#ffd29a', 1.1)} cast={false} />
      ))}
      <Columns x={0} z={-1.65} w={6.2} n={8} h={2.3} />
      <Box p={[0, 2.85, -1.2]} s={[6.9, 0.22, 1.2]} mat={M.marble()} />
      <Pediment x={0} z={-1.2} w={6.9} d={1.2} y={2.96} />
      <mesh position={[0, 3.25, 0.7]} material={M.stone()} castShadow>
        <cylinderGeometry args={[1.55, 1.65, 0.7, 32]} />
      </mesh>
      <mesh position={[0, 3.6, 0.7]} castShadow>
        <sphereGeometry args={[1.45, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#b98f4e" metalness={0.75} roughness={0.28} emissive={accent} emissiveIntensity={0.12} />
      </mesh>
      <Box p={[0, 5.15, 0.7]} s={[0.06, 0.5, 0.06]} mat={M.glow(accent, 2.5)} cast={false} />
    </group>
  )
}

function TwistTower({ accent }: { accent: string }) {
  const floors = 22
  return (
    <group>
      <Walls x={0} z={0} w={6.4} d={4.2} y0={0} y1={1.3} mat={M.glass('teal')} />
      <Roof x={0} z={0} w={6.4} d={4.2} y={1.3} />
      <Box p={[0, 1.38, -2.5]} s={[3, 0.08, 1.2]} mat={M.trim()} />
      {Array.from({ length: floors }, (_v, i) => {
        const y = 1.3 + i * 0.62
        const s = 3.1 - Math.max(0, i - 14) * 0.12
        return (
          <group key={i} position={[0, y, 0]} rotation-y={(i * Math.PI) / 70}>
            <Walls x={0} z={0} w={s} d={s} y0={0} y1={0.56} mat={M.glass('blue')} u={i * 0.4} />
            <Box p={[0, 0.59, 0]} s={[s + 0.14, 0.06, s + 0.14]} mat={i % 4 === 3 ? M.glow(accent, 1.6) : M.trim()} cast={false} />
          </group>
        )
      })}
      <mesh position={[0, 1.3 + floors * 0.62 + 0.35, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[1.5, 0.06, 8, 48]} />
        <meshStandardMaterial color="#000" emissive={accent} emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <Box p={[0, 1.3 + floors * 0.62 + 1.2, 0]} s={[0.06, 1.8, 0.06]} mat={M.metal()} />
    </group>
  )
}

function LabDome({ accent }: { accent: string }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame((_s, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.15
  })
  return (
    <group>
      <mesh position={[0, 0.3, 0]} material={M.trim()} receiveShadow>
        <cylinderGeometry args={[4.3, 4.5, 0.6, 48]} />
      </mesh>
      <mesh position={[0, 0.6, 0]} castShadow>
        <sphereGeometry args={[3.7, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#14284a" metalness={0.85} roughness={0.12} transparent opacity={0.82} envMapIntensity={1.8} />
      </mesh>
      <mesh ref={ref} position={[0, 0.6, 0]}>
        <sphereGeometry args={[3.74, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshBasicMaterial color={accent} wireframe transparent opacity={0.55} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.62, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[3.85, 0.07, 8, 96]} />
        <meshStandardMaterial color="#000" emissive={accent} emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <mesh position={[0, 2.2, 0]}>
        <icosahedronGeometry args={[0.9, 1]} />
        <meshStandardMaterial color="#000" emissive="#65DDE6" emissiveIntensity={2.2} wireframe toneMapped={false} />
      </mesh>
      {/* entrance */}
      <Walls x={-3.6} z={0} w={1.6} d={2.4} y0={0} y1={1.1} mat={M.glass('teal')} />
      <Roof x={-3.6} z={0} w={1.6} d={2.4} y={1.1} />
    </group>
  )
}

function Marina({ accent }: { accent: string }) {
  return (
    <group>
      <Walls x={2.4} z={-2.6} w={3.6} d={2.4} y0={0} y1={1.7} mat={M.office()} />
      <Roof x={2.4} z={-2.6} w={3.6} d={2.4} y={1.7} />
      <Box p={[2.4, 1.75, -2.6]} s={[3.7, 0.08, 2.5]} mat={M.glow(accent, 1.6)} cast={false} />
      <Walls x={2.6} z={2.6} w={2.8} d={3.2} y0={0} y1={1.2} mat={M.corr('#9fb6c8')} />
      <Roof x={2.6} z={2.6} w={2.8} d={3.2} y={1.2} />
      {[-4, 0, 4].map((z) => (
        <Box key={z} p={[-4.6, 0.12, z]} s={[4.4, 0.08, 0.6]} mat={M.wood()} />
      ))}
      {[-2.2, 2.2].map((z, i) => (
        <group key={i} position={[-2.6, 0, z]}>
          {[
            [-0.9, -0.5],
            [0.9, -0.5],
            [-0.9, 0.5],
            [0.9, 0.5],
          ].map(([a, b], k) => (
            <Box key={k} p={[a, 1.1, b]} s={[0.12, 2.2, 0.12]} mat={M.paint('#e8b75a', 0.5, 0.5)} />
          ))}
          <Box p={[-1.2, 2.25, 0]} s={[4.2, 0.18, 1.2]} mat={M.paint('#e8b75a', 0.5, 0.5)} />
          <Box p={[-2.4, 2.05, 0]} s={[0.4, 0.3, 0.4]} mat={M.paint('#20384f', 0.4, 0.4)} />
        </group>
      ))}
      {[
        [-5.5, -2],
        [-6.2, 1.9],
        [-5.2, 5.2],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0.08, z]}>
          <mesh scale={[1.3, 0.35, 0.5]} castShadow>
            <capsuleGeometry args={[0.3, 0.6, 4, 12]} />
            <meshStandardMaterial color={i === 1 ? '#e9eef3' : '#d8dee6'} roughness={0.4} />
          </mesh>
          <Box p={[0.05, 0.16, 0]} s={[0.4, 0.14, 0.26]} mat={M.paint('#2b4462')} />
        </group>
      ))}
    </group>
  )
}

function Warehouses({ accent }: { accent: string }) {
  const containers = ['#d9622b', '#2f6db5', '#b9312f', '#2a8f86', '#c99a2e', '#5a6b7f']
  return (
    <group>
      <Walls x={-1.5} z={-3.4} w={7.4} d={3.4} y0={0} y1={1.7} mat={M.corr('#cfd4da')} />
      <Roof x={-1.5} z={-3.4} w={7.4} d={3.4} y={1.7} />
      <Walls x={-1} z={1.3} w={6.4} d={3} y0={0} y1={1.5} mat={M.corr('#bcc3cb')} />
      <Roof x={-1} z={1.3} w={6.4} d={3} y={1.5} />
      <Walls x={5.2} z={-0.6} w={2.6} d={5.6} y0={0} y1={2} mat={M.corr('#d8dce1')} />
      <Roof x={5.2} z={-0.6} w={2.6} d={5.6} y={2} />
      {Array.from({ length: 6 }, (_v, i) => (
        <Box key={'d' + i} p={[-4.4 + i * 1.15, 0.45, -1.69]} s={[0.7, 0.85, 0.04]} mat={M.dark()} cast={false} />
      ))}
      {Array.from({ length: 6 }, (_v, i) => (
        <Box key={'s' + i} p={[-4.4 + i * 1.15, 1.72, -3.4]} s={[0.5, 0.04, 2.6]} mat={M.glow('#fff1dc', 0.6)} cast={false} />
      ))}
      <Box p={[-1.5, 1.78, -1.7]} s={[7.4, 0.06, 0.06]} mat={M.glow(accent, 2)} cast={false} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Truck key={i} p={[-4.4 + i * 1.6, 0, -0.75]} rot={0} color={i % 2 ? '#c8352f' : '#e2e6ea'} />
      ))}
      {containers.map((c, i) => (
        <Box key={'c' + i} p={[1.6 + (i % 3) * 0.9, 0.22 + Math.floor(i / 3) * 0.44, 4.3]} s={[0.8, 0.42, 1.8]} mat={M.paint(c, 0.6, 0.4)} />
      ))}
      <Walls x={-5.6} z={4.2} w={2} d={2} y0={0} y1={2.4} mat={M.office()} />
      <Roof x={-5.6} z={4.2} w={2} d={2} y={2.4} />
    </group>
  )
}

function OperationsCampus({ accent }: { accent: string }) {
  const saw = useMemo(() => {
    const b = new GeoBuilder()
    for (let i = 0; i < 4; i++) b.gable(-2.4 + i * 1.3, 2.4, 1.3, 4, 1.5, 0.5, Math.PI / 2, 0)
    return b.build()
  }, [])
  return (
    <group>
      <Walls x={-1.6} z={-2.4} w={5} d={3} y0={0} y1={4.2} mat={M.office()} />
      <Roof x={-1.6} z={-2.4} w={5} d={3} y={4.2} />
      <Box p={[-1.6, 4.27, -2.4]} s={[5.08, 0.12, 3.08]} mat={M.glow(accent, 1.4)} cast={false} />
      {[-2.8, -1.6, -0.4].map((x) => (
        <Box key={x} p={[x, 4.5, -2.4]} s={[0.7, 0.45, 0.9]} mat={M.metal()} />
      ))}
      <Walls x={-0.45} z={2.4} w={5.2} d={4} y0={0} y1={1.5} mat={M.corr('#c3c9cf')} />
      <mesh geometry={saw} material={M.paint('#7f8a96', 0.5, 0.5)} castShadow />
      <Walls x={4} z={-1.5} w={2.2} d={2.2} y0={0} y1={3.4} mat={M.resi()} u={1} />
      <Roof x={4} z={-1.5} w={2.2} d={2.2} y={3.4} />
      <Walls x={4} z={2.2} w={2.2} d={2.6} y0={0} y1={2.6} mat={M.resi()} u={2} />
      <Roof x={4} z={2.2} w={2.2} d={2.6} y={2.6} />
    </group>
  )
}

function CustomerCampus({ accent }: { accent: string }) {
  return (
    <group>
      <Tower x={-2.2} z={-1.6} w={3} d={3} h={10} variant="teal" crown={accent} tiers={3} />
      <Tower x={2.6} z={-2.4} w={2.5} d={2.5} h={7} variant="blue" crown={accent} />
      <Walls x={1.8} z={2.8} w={4} d={2} y0={0} y1={3.2} mat={M.office()} />
      <Roof x={1.8} z={2.8} w={4} d={2} y={3.2} />
      <mesh position={[-2.6, 0.12, 3]} material={M.stone()}>
        <cylinderGeometry args={[1.2, 1.25, 0.24, 32]} />
      </mesh>
      <mesh position={[-2.6, 0.25, 3]} material={M.water()}>
        <cylinderGeometry args={[1.0, 1.0, 0.04, 32]} />
      </mesh>
    </group>
  )
}

function BankCampus({ accent }: { accent: string }) {
  return (
    <group>
      <group position={[-1.8, 0, 0.8]}>
        {[0, 1].map((i) => (
          <Box key={i} p={[0, 0.1 + i * 0.2, -0.2 + i * 0.1]} s={[5.6 - i * 0.3, 0.2, 4.4 - i * 0.2]} mat={M.stone()} />
        ))}
        <Walls x={0} z={0.4} w={4.8} d={2.8} y0={0.4} y1={2.6} mat={M.stone()} />
        <Roof x={0} z={0.4} w={4.8} d={2.8} y={2.6} />
        <Columns x={0} z={-1.3} w={4.2} n={6} h={2.05} r={0.12} />
        <Box p={[0, 2.6, -1.0]} s={[4.9, 0.2, 1]} mat={M.marble()} />
        <Pediment x={0} z={-1.0} w={4.9} d={1} y={2.7} />
        {Array.from({ length: 5 }, (_v, i) => (
          <Box key={i} p={[-1.8 + i * 0.9, 1.5, -0.98]} s={[0.24, 1.0, 0.04]} mat={M.glow('#ffd29a', 1)} cast={false} />
        ))}
      </group>
      <Tower x={3.2} z={-1} w={2.8} d={2.8} h={12} variant="blue" crown={accent} tiers={3} />
    </group>
  )
}

export const DISTRICT_ACCENT: Record<DistrictId, string> = {
  core: '#65DDE6',
  customers: '#35CDA2',
  suppliers: '#F08B46',
  operations: '#65DDE6',
  payroll: '#E8B75A',
  funding: '#9B8CFF',
  recovery: '#5CC8FF',
  hq: '#65DDE6',
  lab: '#9B8CFF',
}

export const LANDMARK_HEIGHT: Record<DistrictId, number> = { core: 14, customers: 11, suppliers: 3, operations: 5.2, payroll: 5.6, funding: 12.6, recovery: 3, hq: 17, lab: 5 }

function DistrictGroup({ id, model, selected, onSelect, children }: { id: DistrictId; model?: DistrictModel; selected: boolean; onSelect: (id: DistrictId) => void; children: ReactNode }) {
  const [hover, setHover] = useState(false)
  useCursor(hover)
  const ring = useRef<THREE.Mesh>(null)
  const level = model?.level ?? 'safe'
  const color = id === 'hq' || id === 'lab' ? DISTRICT_ACCENT[id] : LEVEL_COLOR[level]
  useFrame(({ clock }) => {
    if (!ring.current) return
    const m = ring.current.material as THREE.MeshBasicMaterial
    const pulse = level === 'critical' || level === 'pressure' ? 0.35 + 0.25 * Math.sin(clock.elapsedTime * 3) : 0.22
    m.opacity = selected ? 0.85 : hover ? 0.6 : pulse
  })
  const [x, z] = HUBS[id]
  return (
    <group
      position={[x, 0, z]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHover(true)
      }}
      onPointerOut={() => setHover(false)}
    >
      {children}
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.06, 0]}>
        <ringGeometry args={[5.4, 5.75, 96]} />
        <meshBasicMaterial color={color} transparent opacity={0.3} toneMapped={false} depthWrite={false} />
      </mesh>
      {model && model.uncertain > 0 && (
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.07, 0]}>
          <ringGeometry args={[6.0, 6.12, 64, 1, 0, Math.PI * 2]} />
          <meshBasicMaterial color="#9fb3cf" transparent opacity={0.35} toneMapped={false} depthWrite={false} wireframe />
        </mesh>
      )}
    </group>
  )
}

export function Landmarks({ districts, selected, onSelect }: { districts: Record<DistrictId, DistrictModel>; selected: DistrictId | null; onSelect: (id: DistrictId) => void }) {
  const A = DISTRICT_ACCENT
  return (
    <group>
      <DistrictGroup id="customers" model={districts.customers} selected={selected === 'customers'} onSelect={onSelect}>
        <CustomerCampus accent={A.customers} />
      </DistrictGroup>
      <DistrictGroup id="suppliers" model={districts.suppliers} selected={selected === 'suppliers'} onSelect={onSelect}>
        <Warehouses accent={A.suppliers} />
      </DistrictGroup>
      <DistrictGroup id="operations" model={districts.operations} selected={selected === 'operations'} onSelect={onSelect}>
        <OperationsCampus accent={A.operations} />
      </DistrictGroup>
      <DistrictGroup id="payroll" model={districts.payroll} selected={selected === 'payroll'} onSelect={onSelect}>
        <CivicHall accent={A.payroll} />
      </DistrictGroup>
      <DistrictGroup id="funding" model={districts.funding} selected={selected === 'funding'} onSelect={onSelect}>
        <BankCampus accent={A.funding} />
      </DistrictGroup>
      <DistrictGroup id="recovery" model={districts.recovery} selected={selected === 'recovery'} onSelect={onSelect}>
        <Marina accent={A.recovery} />
      </DistrictGroup>
      <DistrictGroup id="hq" model={districts.hq} selected={selected === 'hq'} onSelect={onSelect}>
        <TwistTower accent={A.hq} />
      </DistrictGroup>
      <DistrictGroup id="lab" model={districts.lab} selected={selected === 'lab'} onSelect={onSelect}>
        <LabDome accent={A.lab} />
      </DistrictGroup>
    </group>
  )
}
