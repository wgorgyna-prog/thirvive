// Financial pathways along the district boulevards and dated event packets. One packet per stable event ID;
// position depends on the chosen day (arrives at its destination on the event date), not real execution.
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { DistrictModel, Packet } from '../state/derived'
import type { DistrictId } from '../state/store'
import { k } from '../ui/format'
import { HUBS, RING } from './layout'

const FLOW_IDS: DistrictId[] = ['customers', 'suppliers', 'operations', 'payroll', 'funding', 'recovery']

export function laneCurve(id: DistrictId, lane: 1 | -1): THREE.CatmullRomCurve3 {
  const [hx, hz] = HUBS[id]
  const L = Math.hypot(hx, hz)
  const dx = hx / L
  const dz = hz / L
  const nx = -dz * 0.42 * lane
  const nz = dx * 0.42 * lane
  const at = (r: number, y: number) => new THREE.Vector3(dx * r + nx, y, dz * r + nz)
  const start = L - 4.4
  return new THREE.CatmullRomCurve3([at(start, 0.55), at(start - 1.6, 0.32), at((start + RING.outer) / 2, 0.36), at(RING.outer + 0.4, 0.32), at(RING.inner - 0.6, 0.42), at(3.6, 0.95)], false, 'catmullrom', 0.3)
}

const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }'
const frag = [
  'uniform float uTime; uniform float uIntensity; uniform float uDir; uniform float uLen; uniform vec3 uColor; uniform float uGlow; varying vec2 vUv;',
  'void main(){ float s = vUv.x * uLen; float d = fract(s * 0.55 - uTime * uDir * 0.8); float dash = smoothstep(0.0, 0.12, d) * smoothstep(0.6, 0.3, d);',
  'float edge = 1.0 - abs(vUv.y - 0.5) * 2.0; float a = (uGlow > 0.5 ? 0.16 * edge : (0.32 + dash * 0.85)) * uIntensity;',
  'gl_FragColor = vec4(uColor * (1.3 + dash * 2.2), a); }',
].join('\n')

function Lane({ id, lane, color, intensity, motion }: { id: DistrictId; lane: 1 | -1; color: string; intensity: number; motion: boolean }) {
  const curve = useMemo(() => laneCurve(id, lane), [id, lane])
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 140, 0.075, 8, false), [curve])
  const glow = useMemo(() => new THREE.TubeGeometry(curve, 140, 0.3, 8, false), [curve])
  const [mat, gmat] = useMemo(
    () =>
      [0, 1].map(
        (g) =>
          new THREE.ShaderMaterial({
            vertexShader: vert,
            fragmentShader: frag,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
            uniforms: { uTime: { value: 0 }, uIntensity: { value: 0.5 }, uDir: { value: lane }, uLen: { value: curve.getLength() }, uColor: { value: new THREE.Color('#35CDA2') }, uGlow: { value: g } },
          }),
      ),
    [curve, lane],
  )
  useFrame((_s, dt) => {
    for (const m of [mat, gmat]) {
      if (motion) m.uniforms.uTime.value += dt
      m.uniforms.uIntensity.value += (intensity - m.uniforms.uIntensity.value) * 0.1
      m.uniforms.uColor.value.set(color)
    }
  })
  return (
    <group>
      <mesh geometry={geo} material={mat} />
      <mesh geometry={glow} material={gmat} />
    </group>
  )
}

export function Pathways({ districts, motion }: { districts: Record<DistrictId, DistrictModel>; motion: boolean }) {
  return (
    <group>
      {FLOW_IDS.map((id) => {
        const ev = districts[id].events
        const inflow = ev.filter((e) => e.amountMinor > 0).reduce((a, e) => a + e.amountMinor, 0)
        const outflow = -ev.filter((e) => e.amountMinor < 0).reduce((a, e) => a + e.amountMinor, 0)
        const total = Math.max(1, inflow + outflow)
        const scale = (v: number) => (v <= 0 ? 0.12 : 0.35 + Math.min(1, v / total) * 0.75)
        return (
          <group key={id}>
            <Lane id={id} lane={1} color="#35CDA2" intensity={scale(inflow)} motion={motion} />
            <Lane id={id} lane={-1} color={districts[id].level === 'critical' ? '#EF6969' : '#F08B46'} intensity={scale(outflow)} motion={motion} />
          </group>
        )
      })}
    </group>
  )
}

const curves = new Map<string, THREE.CatmullRomCurve3>()
const curveFor = (id: DistrictId, lane: 1 | -1) => {
  const key = id + lane
  if (!curves.has(key)) curves.set(key, laneCurve(id === 'core' || id === 'hq' || id === 'lab' ? 'operations' : id, lane))
  return curves.get(key)!
}

export function Packets({ packets, selectedEvent, onSelect, scaleMax, showLabels }: { packets: Packet[]; selectedEvent: string | null; onSelect: (id: string) => void; scaleMax: number; showLabels: boolean }) {
  const labeled = useMemo(() => new Set([...packets].filter((p) => p.opacity > 0.4).sort((a, b) => Math.abs(b.amountMinor) - Math.abs(a.amountMinor)).slice(0, 9).map((p) => p.key)), [packets])
  return (
    <group>
      {packets.map((p) => {
        const inflow = p.amountMinor > 0
        const curve = curveFor(p.district, inflow ? 1 : -1)
        const pos = curve.getPointAt(inflow ? p.t : 1 - p.t)
        const r = 0.16 + Math.min(0.32, Math.sqrt(Math.abs(p.amountMinor) / scaleMax) * 0.55)
        const color = p.certainty === 'actual' ? '#65DDE6' : inflow ? '#35CDA2' : p.district === 'payroll' ? '#E8B75A' : '#F08B46'
        const dashed = p.certainty === 'conditional' || p.certainty === 'hypothetical' || p.certainty === 'expected'
        const sel = selectedEvent === p.eventId
        return (
          <group key={p.key} position={pos}>
            <mesh
              onClick={(e) => {
                e.stopPropagation()
                onSelect(p.eventId)
              }}
            >
              <sphereGeometry args={[r, 18, 12]} />
              {dashed ? <meshBasicMaterial color={color} wireframe transparent opacity={0.9 * p.opacity} toneMapped={false} /> : <meshStandardMaterial color="#000" emissive={color} emissiveIntensity={sel ? 5 : 2.6} transparent opacity={p.opacity} toneMapped={false} />}
            </mesh>
            {sel && (
              <mesh rotation-x={-Math.PI / 2}>
                <ringGeometry args={[r + 0.12, r + 0.2, 32]} />
                <meshBasicMaterial color="#fff" toneMapped={false} />
              </mesh>
            )}
            {showLabels && (labeled.has(p.key) || sel) && (
              <Html center position={[0, r + 0.55, 0]} zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
                <div className="num rounded-md px-1.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap shadow-lg" style={{ background: inflow ? 'rgba(14,90,66,0.92)' : 'rgba(120,52,18,0.92)', color: inflow ? '#9ff5d6' : '#ffd0ad', border: `1px ${dashed ? 'dashed' : 'solid'} ${inflow ? '#35CDA2' : '#F08B46'}`, opacity: p.opacity }}>
                  {inflow ? '+' : '−'}
                  {k(Math.abs(p.amountMinor)).replace('EGP ', '')}
                  {p.intervention ? ` · ${p.intervention}` : ''}
                </div>
              </Html>
            )}
          </group>
        )
      })}
    </group>
  )
}
