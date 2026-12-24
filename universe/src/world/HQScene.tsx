// Premium AI Headquarters (after the supplied executive boardroom reference): curved floor-to-ceiling glass,
// dusk skyline, geometric cove ceiling, oval holo boardroom table, six specialist workstations.
import { CameraControls, Environment, Html, Lightformer } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { AGENTS, type AgentId } from '../core/agents'
import { prng } from '../core/hash'
import { agentState } from '../state/board'
import { useWorld } from '../state/derived'
import { useStore } from '../state/store'
import { LEVEL_COLOR } from '../ui/format'
import { Sky } from './Atmosphere'
import { chartCanvas, drawChart } from './chartTexture'
import { glassFacade, woodTex } from './textures'
import { LOOKS, Person, type Pose } from './Person'

const STATE_COLOR = { idle: '#8ea7c8', queued: '#E8B75A', running: '#65DDE6', completed: '#35CDA2', error: '#EF6969' }
const TABLE_Z = -1.2
const DESKS: [number, number, number][] = [
  [-9.6, -5, Math.PI / 2],
  [-9.6, -1, Math.PI / 2],
  [-9.6, 3, Math.PI / 2],
  [9.6, -5, -Math.PI / 2],
  [9.6, -1, -Math.PI / 2],
  [9.6, 3, -Math.PI / 2],
]
const boardSeat = (i: number): [number, number, number] => {
  const th = (i / 6) * Math.PI * 2 + Math.PI / 6
  const x = Math.cos(th) * 3.95
  const z = TABLE_Z + Math.sin(th) * 1.95
  return [x, z, Math.atan2(-x, TABLE_Z - z)]
}

function Skyline() {
  const mesh = useMemo(() => {
    const rnd = prng(77)
    const [m, e] = glassFacade('blue')
    const tex = m.clone()
    const etex = e.clone()
    tex.repeat.set(2, 6)
    etex.repeat.set(2, 6)
    tex.needsUpdate = etex.needsUpdate = true
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: etex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1.6, metalness: 0.6, roughness: 0.25 })
    const n = 160
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n)
    const o = new THREE.Object3D()
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.95 + rnd() * 1.1)
      const r = 28 + rnd() * 60
      const h = 6 + rnd() * rnd() * 46
      o.position.set(Math.cos(a) * r, h / 2 - 14, Math.sin(a) * r)
      o.scale.set(3 + rnd() * 5, h, 3 + rnd() * 5)
      o.rotation.y = rnd() * Math.PI
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    }
    return im
  }, [])
  return <primitive object={mesh} />
}

function Chair({ p, rot }: { p: [number, number, number]; rot: number }) {
  return (
    <group position={p} rotation-y={rot}>
      <mesh position={[0, 0.46, 0]} castShadow>
        <boxGeometry args={[0.52, 0.09, 0.5]} />
        <meshStandardMaterial color="#f4f2ee" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.82, -0.24]} rotation-x={-0.12} castShadow>
        <boxGeometry args={[0.5, 0.62, 0.08]} />
        <meshStandardMaterial color="#f4f2ee" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.42, 8]} />
        <meshStandardMaterial color="#c8ccd2" metalness={0.95} roughness={0.15} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.28, 5]} />
        <meshStandardMaterial color="#c8ccd2" metalness={0.95} roughness={0.15} />
      </mesh>
    </group>
  )
}

function Desk({ p, rot, color, name }: { p: [number, number, number]; rot: number; color: string; name: string }) {
  return (
    <group position={p} rotation-y={rot}>
      <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.8, 0.05, 0.85]} />
        <meshStandardMaterial color="#f2efe9" roughness={0.35} />
      </mesh>
      {[-0.82, 0.82].map((x) => (
        <mesh key={x} position={[x, 0.37, 0]}>
          <boxGeometry args={[0.05, 0.74, 0.75]} />
          <meshStandardMaterial color="#d4d7dc" metalness={0.7} roughness={0.25} />
        </mesh>
      ))}
      {[-0.42, 0.42].map((x, i) => (
        <group key={x} position={[x, 1.08, -0.22]} rotation-y={i ? -0.18 : 0.18}>
          <mesh>
            <boxGeometry args={[0.72, 0.44, 0.03]} />
            <meshStandardMaterial color="#111722" metalness={0.5} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.017]}>
            <planeGeometry args={[0.68, 0.4]} />
            <meshStandardMaterial color="#000" emissive={color} emissiveIntensity={0.9} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.775, 0.15]}>
        <boxGeometry args={[0.45, 0.015, 0.14]} />
        <meshStandardMaterial color="#2a2f38" />
      </mesh>
      <mesh position={[0, 0.02, 0.9]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.9, 40]} />
        <meshStandardMaterial color="#e9e3d8" roughness={0.9} />
      </mesh>
      <Html position={[0, 1.5, -0.22]} center transform={false} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div className="rounded-md bg-[#0b1b33]/85 px-2 py-0.5 text-[10.5px] font-semibold whitespace-nowrap text-white" style={{ boxShadow: `inset 0 0 0 1px ${color}` }}>
          {name}
        </div>
      </Html>
    </group>
  )
}

function Agent({ id, i }: { id: AgentId; i: number }) {
  const def = AGENTS.find((a) => a.id === id)!
  const tasks = useStore((s) => s.tasks)
  const board = useStore((s) => s.boardSession)
  const focus = useStore((s) => s.focusAgent)
  const lang = useStore((s) => s.lang)
  const state = agentState(tasks, id)
  const [dx, dz, drot] = DESKS[i]
  const desk: [number, number, number] = [dx + (dx < 0 ? 0.95 : -0.95), dz, drot + Math.PI]
  const seat = boardSeat(i)
  const target = board ? seat : desk
  const grp = useRef<THREE.Group>(null)
  const pos = useRef(new THREE.Vector3(target[0], 0, target[1]))
  const [moving, setMoving] = useState(false)
  useFrame((_s, dt) => {
    const tgt = new THREE.Vector3(target[0], 0, target[1])
    const d = tgt.clone().sub(pos.current)
    const dist = d.length()
    const reduce = useStore.getState().reducedMotion
    if (dist > 0.03) {
      const step = reduce ? dist : Math.min(dist, dt * 2.2)
      pos.current.add(d.normalize().multiplyScalar(step))
      if (grp.current) grp.current.rotation.y = Math.atan2(d.x, d.z)
      if (!moving) setMoving(true)
    } else {
      if (moving) setMoving(false)
      if (grp.current) grp.current.rotation.y += (target[2] - grp.current.rotation.y) * 0.2
    }
    grp.current?.position.copy(pos.current)
  })
  const pose: Pose = moving ? 'walk' : state === 'running' ? (board ? 'gesture' : 'type') : state === 'error' ? 'think' : board ? 'sit' : state === 'queued' ? 'think' : 'sit'
  return (
    <group ref={grp}>
      <Person look={LOOKS[i]} pose={pose} position={[0, 0, 0]} seed={i} highlight={focus === id ? def.color : state === 'running' ? STATE_COLOR.running : undefined} onClick={() => useStore.setState({ focusAgent: id })} />
      <Html position={[0, 2.05, 0]} center zIndexRange={[20, 0]}>
        <button onClick={() => useStore.setState({ focusAgent: id })} className="glass flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-semibold whitespace-nowrap text-white">
          <span className="h-2 w-2 rounded-full" style={{ background: STATE_COLOR[state], boxShadow: `0 0 8px ${STATE_COLOR[state]}` }} />
          {lang === 'ar' ? def.nameAr : def.name} · {state}
        </button>
      </Html>
    </group>
  )
}

function HoloTable() {
  const { world, s } = useWorld()
  const ring = useRef<THREE.Group>(null)
  useFrame((_s, dt) => {
    if (ring.current && !useStore.getState().reducedMotion) ring.current.rotation.y += dt * 0.4
  })
  const c = LEVEL_COLOR[world.level]
  const h = Math.max(0.02, Math.min(1, world.cash / world.scaleMax)) * 0.9
  return (
    <group position={[0, 0, TABLE_Z]}>
      <mesh position={[0, 0.74, 0]} scale={[3.25, 1, 1.42]} castShadow receiveShadow>
        <cylinderGeometry args={[1, 1, 0.06, 64]} />
        <meshPhysicalMaterial color="#f7f8fa" roughness={0.12} metalness={0.05} clearcoat={1} clearcoatRoughness={0.08} />
      </mesh>
      <mesh position={[0, 0.775, 0]} scale={[2.0, 1, 0.75]}>
        <cylinderGeometry args={[1, 1, 0.012, 64]} />
        <meshStandardMaterial color="#04101f" emissive="#0d3a66" emissiveIntensity={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.784, 0]} scale={[2.0, 0.75, 1]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.97, 1, 96]} />
        <meshBasicMaterial color="#65DDE6" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.37, 0]}>
        <cylinderGeometry args={[0.35, 0.55, 0.72, 32]} />
        <meshStandardMaterial color="#e9ebee" roughness={0.3} />
      </mesh>
      <group position={[0, 0.8, 0]}>
        <mesh position={[0, h / 2, 0]}>
          <cylinderGeometry args={[0.16, 0.16, h, 24]} />
          <meshStandardMaterial color="#000" emissive={c} emissiveIntensity={2.4} transparent opacity={0.85} toneMapped={false} />
        </mesh>
        <mesh position={[0, Math.min(1, world.reserve / world.scaleMax) * 0.9, 0]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.28, 0.008, 6, 48]} />
          <meshBasicMaterial color="#E8B75A" toneMapped={false} />
        </mesh>
        <group ref={ring}>
          {[0.25, 0.55].map((y, k) => (
            <mesh key={y} position={[0, y, 0]} rotation-x={Math.PI / 2 + (k ? 0.25 : -0.2)}>
              <torusGeometry args={[0.5 + k * 0.12, 0.006, 6, 64]} />
              <meshBasicMaterial color="#65DDE6" toneMapped={false} transparent opacity={0.8} />
            </mesh>
          ))}
        </group>
      </group>
      <Html position={[0, 1.95, 0]} center zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
        <div className="glass rounded-lg px-2.5 py-1 text-center text-[11px] whitespace-nowrap text-white">
          <div className="font-semibold">Cash Core · D{world.day}</div>
          <div className="num" style={{ color: c }}>
            EGP {(world.cash / 100).toLocaleString('en-US')} · snap {s.hash.slice(0, 6)}
          </div>
        </div>
      </Html>
    </group>
  )
}

function WallScreen() {
  const { world, s, b } = useWorld()
  const { c, t } = useMemo(() => chartCanvas(1280, 720), [])
  useEffect(() => {
    drawChart(c, { title: `Strategic forecast — ${b.name}`, sub: `Canonical snapshot ${s.hash.slice(0, 10)} · ${s.coverageDays}-day daily path · reserve dashed`, series: [{ values: world.ev.path, color: '#65DDE6' }], reserve: s.policy.reserveMinor, marker: world.day - 1 })
    t.needsUpdate = true
  }, [c, t, world, s, b])
  return (
    <group position={[0, 2.15, -8.7]}>
      <mesh>
        <boxGeometry args={[4.6, 2.7, 0.08]} />
        <meshStandardMaterial color="#d9dde3" metalness={0.6} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[4.4, 2.5]} />
        <meshBasicMaterial map={t} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Room() {
  const wood = useMemo(() => {
    const w = woodTex().clone()
    w.repeat.set(6, 4)
    w.needsUpdate = true
    return w
  }, [])
  const mullions = useMemo(() => {
    const out: [number, number, number, number][] = []
    for (let x = -12; x <= 12; x += 2) out.push([x, -9, 0, 0])
    for (let z = -9; z <= 7; z += 2) out.push([-12, z, 1, 0], [12, z, 1, 0])
    return out
  }, [])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[24, 17]} />
        <meshStandardMaterial map={wood} roughness={0.38} metalness={0.05} envMapIntensity={0.8} />
      </mesh>
      <mesh position={[0, 3.7, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[24, 17]} />
        <meshStandardMaterial color="#f3f2ef" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.66, TABLE_Z]} scale={[1.75, 1, 0.95]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[3, 0.07, 8, 96]} />
        <meshStandardMaterial color="#000" emissive="#fff3df" emissiveIntensity={3} toneMapped={false} />
      </mesh>
      {Array.from({ length: 18 }, (_v, k) => (
        <mesh key={k} position={[-10 + (k % 6) * 4, 3.68, -7 + Math.floor(k / 6) * 6.5]} rotation-x={Math.PI / 2}>
          <circleGeometry args={[0.12, 16]} />
          <meshStandardMaterial color="#000" emissive="#fff6e6" emissiveIntensity={4} toneMapped={false} />
        </mesh>
      ))}
      {/* glass walls */}
      <mesh position={[0, 1.85, -9]}>
        <planeGeometry args={[24, 3.7]} />
        <meshPhysicalMaterial color="#b9d4ee" transparent opacity={0.12} roughness={0.02} metalness={0.1} />
      </mesh>
      {[-12, 12].map((x) => (
        <mesh key={x} position={[x, 1.85, -1]} rotation-y={Math.PI / 2}>
          <planeGeometry args={[16, 3.7]} />
          <meshPhysicalMaterial color="#b9d4ee" transparent opacity={0.12} roughness={0.02} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {mullions.map(([x, z, side], k) => (
        <mesh key={k} position={[x, 1.85, z]} rotation-y={side ? Math.PI / 2 : 0}>
          <boxGeometry args={[0.06, 3.7, 0.08]} />
          <meshStandardMaterial color="#cfd5dc" metalness={0.9} roughness={0.2} />
        </mesh>
      ))}
      <mesh position={[0, 0.5, 8.5]}>
        <boxGeometry args={[24, 1.0, 0.2]} />
        <meshStandardMaterial color="#e8e6e1" roughness={0.8} />
      </mesh>
      {/* reception */}
      <group position={[0, 0, 6.4]}>
        <mesh position={[0, 0.55, 0]} scale={[1, 1, 0.45]}>
          <cylinderGeometry args={[2.2, 2.2, 1.1, 48, 1, false, Math.PI * 0.15, Math.PI * 0.7]} />
          <meshStandardMaterial color="#f5f3ef" roughness={0.35} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 1.6, 1.85]}>
          <boxGeometry args={[3.4, 0.5, 0.05]} />
          <meshStandardMaterial color="#0b1830" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.6, 1.82]}>
          <boxGeometry args={[3.2, 0.06, 0.02]} />
          <meshStandardMaterial color="#000" emissive="#65DDE6" emissiveIntensity={2.5} toneMapped={false} />
        </mesh>
        <Html position={[0, 1.95, 1.8]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div className="text-[11px] font-semibold tracking-[0.2em] whitespace-nowrap text-[#0b1830] uppercase">THIRVIVE · AI Headquarters · Reception</div>
        </Html>
      </group>
      {[
        [-11, -8.2],
        [11, -8.2],
        [-11, 7.4],
        [11, 7.4],
        [-4.5, 7.6],
        [4.5, 7.6],
      ].map(([x, z], k) => (
        <group key={k} position={[x, 0, z]}>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.32, 0.26, 0.6, 20]} />
            <meshStandardMaterial color="#e6e2da" roughness={0.6} />
          </mesh>
          {[0, 1, 2].map((j) => (
            <mesh key={j} position={[Math.sin(j * 2.1) * 0.18, 0.95 + j * 0.28, Math.cos(j * 2.1) * 0.18]}>
              <icosahedronGeometry args={[0.38 - j * 0.07, 1]} />
              <meshStandardMaterial color={['#2f5a2c', '#3d6e35', '#4b7f3e'][j]} roughness={0.9} flatShading />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

export default function HQScene() {
  const quality = useStore((s) => s.quality)
  const ctl = useRef<CameraControls>(null)
  const focus = useStore((s) => s.focusAgent)
  useEffect(() => {
    const id = setTimeout(() => void ctl.current?.setLookAt(-3.2, 7.2, 13.2, -3.2, 0.6, -1.6, false), 30)
    return () => clearTimeout(id)
  }, [])
  useEffect(() => {
    if (!focus || !ctl.current) return
    const i = AGENTS.findIndex((a) => a.id === focus)
    const board = useStore.getState().boardSession
    const [x, z] = board ? boardSeat(i) : [DESKS[i][0] + (DESKS[i][0] < 0 ? 0.95 : -0.95), DESKS[i][1]]
    void ctl.current.setLookAt(x * 0.55, 3.4, z + 5.2, x, 1.1, z, !useStore.getState().reducedMotion)
  }, [focus])
  return (
    <>
      <Sky />
      <Skyline />
      <hemisphereLight args={['#fff4e6', '#7d6a58', 1.0]} />
      <directionalLight position={[-18, 9, -22]} intensity={2.6} color="#ffb47a" castShadow={quality === 'high'} shadow-mapSize={[2048, 2048]} shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={10} shadow-camera-bottom={-10} />
      <pointLight position={[0, 3.2, TABLE_Z]} intensity={18} distance={12} color="#fff1dc" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.5} color="#ffb07a" position={[0, 4, -20]} scale={[40, 8, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.4} color="#ffffff" position={[0, 12, 0]} scale={[30, 30, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={0.8} color="#5d82d6" position={[20, 4, 0]} scale={[20, 6, 1]} target={[0, 0, 0]} />
      </Environment>
      <Room />
      <WallScreen />
      <HoloTable />
      {Array.from({ length: 6 }, (_v, i) => {
        const [x, z, r] = boardSeat(i)
        return <Chair key={'bc' + i} p={[x * 1.0, 0, z]} rot={r} />
      })}
      {[[-1.6, 1.0], [1.6, 1.0], [-1.6, -3.4], [1.6, -3.4]].map(([x, z], k) => (
        <Chair key={'ex' + k} p={[x, 0, z]} rot={z > TABLE_Z ? Math.PI : 0} />
      ))}
      {DESKS.map(([x, z, r], i) => (
        <group key={i}>
          <Desk p={[x, 0, z]} rot={r} color={AGENTS[i].color} name={AGENTS[i].role} />
          <Chair p={[x + (x < 0 ? 0.95 : -0.95), 0, z]} rot={r + Math.PI} />
        </group>
      ))}
      {AGENTS.map((a, i) => (
        <Agent key={a.id} id={a.id} i={i} />
      ))}
      <CameraControls ref={ctl} makeDefault minDistance={3} maxDistance={24} maxPolarAngle={1.4} smoothTime={0.5} />
      {quality !== 'low' && (
        <EffectComposer multisampling={quality === 'high' ? 4 : 0}>
          <Bloom mipmapBlur intensity={0.6} luminanceThreshold={0.9} />
          <Vignette offset={0.35} darkness={0.4} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </>
  )
}
