// Decision Lab — dark operations command centre (after the supplied reference): circular holo table with two
// synchronized Parallel Financial Worlds. Same snapshot, same day, one camera. Visual differences = calculated differences.
import { CameraControls, Environment, Html, Lightformer } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Alternative } from '../core/missions'
import { prng } from '../core/hash'
import { useLabWorlds } from '../state/lab'
import { useStore } from '../state/store'
import { LEVEL_COLOR, egp, levelOf } from '../ui/format'
import { chartCanvas, drawChart } from './chartTexture'
import { LOOKS, Person } from './Person'

const R_WORLD = 1.25

function MiniWorld({ alt, day, reserve, scaleMax, x, title }: { alt: Alternative; day: number; reserve: number; scaleMax: number; x: number; title: string }) {
  const cash = alt.eval.path[day - 1] ?? 0
  const level = levelOf(cash, reserve)
  const color = LEVEL_COLOR[level]
  const towers = useMemo(() => {
    const rnd = prng(42)
    const out: [number, number, number, number][] = []
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2
      const r = 0.35 + Math.sqrt(rnd()) * (R_WORLD - 0.45)
      out.push([Math.cos(a) * r, Math.sin(a) * r, 0.05 + rnd() * rnd() * 0.42 * (1.2 - r / R_WORLD), 0.07 + rnd() * 0.07])
    }
    return out
  }, [])
  const im = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#0a1a30', emissive: new THREE.Color('#65DDE6'), emissiveIntensity: 1.2, transparent: true, opacity: 0.78, toneMapped: false }), towers.length)
    const o = new THREE.Object3D()
    towers.forEach(([tx, tz, h, w], i) => {
      o.position.set(tx, h / 2, tz)
      o.scale.set(w, h, w)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    return m
  }, [towers])
  useEffect(() => {
    const mm = im.material as THREE.MeshStandardMaterial
    mm.emissive.set(level === 'safe' ? '#65DDE6' : color)
    mm.opacity = cash < 0 ? 0.45 : 0.8
  }, [im, level, color, cash])
  const h = Math.max(0.015, Math.min(1, cash / scaleMax)) * 0.85
  const spin = useRef<THREE.Group>(null)
  useFrame((_s, dt) => {
    if (spin.current && !useStore.getState().reducedMotion) spin.current.rotation.y += dt * 0.12
  })
  return (
    <group position={[x, 1.02, 0]}>
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[R_WORLD, 64]} />
        <meshBasicMaterial color="#0a2a4a" transparent opacity={0.55} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.003, 0]}>
        <ringGeometry args={[R_WORLD - 0.02, R_WORLD, 96]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      {[0.45, 0.8].map((r) => (
        <mesh key={r} rotation-x={-Math.PI / 2} position={[0, 0.002, 0]}>
          <ringGeometry args={[r - 0.004, r, 64]} />
          <meshBasicMaterial color="#65DDE6" transparent opacity={0.3} toneMapped={false} />
        </mesh>
      ))}
      <group ref={spin}>
        <primitive object={im} />
      </group>
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[0.1, 0.1, h, 24]} />
        <meshStandardMaterial color="#000" emissive={color} emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <mesh position={[0, Math.min(1, reserve / scaleMax) * 0.85, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.2, 0.006, 6, 48]} />
        <meshBasicMaterial color="#E8B75A" toneMapped={false} />
      </mesh>
      {cash < 0 && (
        <mesh position={[0, -0.12, 0]}>
          <cylinderGeometry args={[R_WORLD * 0.95, R_WORLD * 0.95, 0.2, 48, 1, true]} />
          <meshBasicMaterial color="#EF6969" transparent opacity={0.25} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      )}
      <Html position={[0, 1.15, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className="glass min-w-[170px] rounded-xl px-3 py-2 text-center">
          <div className="text-[11px] text-muted">{title}</div>
          <div className="text-[12.5px] font-semibold text-white">{alt.title}</div>
          <div className="num text-[16px] font-bold" style={{ color }}>
            {egp(cash)}
          </div>
          <div className="num text-[10.5px] text-muted">
            low {egp(alt.eval.minMinor, 'en', { compact: true })} · {alt.codes.join('+') || 'no action'}
          </div>
        </div>
      </Html>
    </group>
  )
}

function Screen({ pos, rot, w, h, draw }: { pos: [number, number, number]; rot: number; w: number; h: number; draw: (c: HTMLCanvasElement) => void }) {
  const { c, t } = useMemo(() => chartCanvas(1024, Math.round((1024 * h) / w)), [w, h])
  useEffect(() => {
    draw(c)
    t.needsUpdate = true
  }, [c, t, draw])
  return (
    <group position={pos} rotation-y={rot}>
      <mesh>
        <boxGeometry args={[w + 0.1, h + 0.1, 0.06]} />
        <meshStandardMaterial color="#0b0f16" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, 0.035]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={t} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Room() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[22, 18]} />
        <meshStandardMaterial color="#0d1219" metalness={0.65} roughness={0.32} />
      </mesh>
      <mesh position={[0, 4.2, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[22, 18]} />
        <meshStandardMaterial color="#090c12" />
      </mesh>
      {[
        [0, -8, 0],
        [-10, 0, Math.PI / 2],
        [10, 0, -Math.PI / 2],
      ].map(([x, z, r], k) => (
        <mesh key={k} position={[x, 2.1, z]} rotation-y={r}>
          <planeGeometry args={[k ? 16 : 20, 4.2]} />
          <meshStandardMaterial color="#10161f" roughness={0.7} />
        </mesh>
      ))}
      {/* warm accent strips (copper) + cyan lines, as in the reference */}
      {[-5, 0, 5].map((z) => (
        <mesh key={z} position={[0, 4.1, z]}>
          <boxGeometry args={[16, 0.04, 0.08]} />
          <meshStandardMaterial color="#000" emissive="#ff9a4a" emissiveIntensity={2.4} toneMapped={false} />
        </mesh>
      ))}
      {[-9.9, 9.9].map((x) => (
        <mesh key={x} position={[x, 3.3, 0]}>
          <boxGeometry args={[0.04, 0.05, 15]} />
          <meshStandardMaterial color="#000" emissive="#ff9a4a" emissiveIntensity={2} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[3.6, 3.66, 96]} />
        <meshBasicMaterial color="#65DDE6" transparent opacity={0.5} toneMapped={false} />
      </mesh>
      {/* side desks with monitors */}
      {[-1, 1].flatMap((side) =>
        [-4.5, -1.5, 1.5].map((z) => (
          <group key={`${side}${z}`} position={[side * 7.6, 0, z]} rotation-y={side < 0 ? Math.PI / 2 : -Math.PI / 2}>
            <mesh position={[0, 0.74, 0]}>
              <boxGeometry args={[2.2, 0.05, 0.8]} />
              <meshStandardMaterial color="#1a212c" metalness={0.4} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.37, -0.3]}>
              <boxGeometry args={[2.1, 0.72, 0.05]} />
              <meshStandardMaterial color="#121821" />
            </mesh>
            {[-0.6, 0, 0.6].map((x) => (
              <mesh key={x} position={[x, 1.06, -0.25]}>
                <planeGeometry args={[0.55, 0.34]} />
                <meshStandardMaterial color="#000" emissive={x === 0 ? '#2f7bff' : '#14507a'} emissiveIntensity={1.2} toneMapped={false} />
              </mesh>
            ))}
          </group>
        )),
      )}
    </group>
  )
}

function HoloTable() {
  return (
    <group>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.95, 2.75, 0.9, 72]} />
        <meshStandardMaterial color="#141a24" metalness={0.7} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.905, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[2.85, 72]} />
        <meshStandardMaterial color="#04101f" emissive="#082848" emissiveIntensity={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.91, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[2.9, 0.035, 8, 128]} />
        <meshStandardMaterial color="#000" emissive="#e6f7ff" emissiveIntensity={3.2} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.912, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[2.2, 2.24, 96]} />
        <meshBasicMaterial color="#65DDE6" toneMapped={false} />
      </mesh>
      {Array.from({ length: 6 }, (_v, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.5
        return (
          <mesh key={i} position={[Math.cos(a) * 2.55, 0.915, Math.sin(a) * 2.55]} rotation={[-Math.PI / 2, 0, -a]}>
            <planeGeometry args={[0.5, 0.32]} />
            <meshStandardMaterial color="#000" emissive="#2f7bff" emissiveIntensity={1} toneMapped={false} />
          </mesh>
        )
      })}
    </group>
  )
}

export default function LabScene() {
  const w = useLabWorlds()
  const quality = useStore((s) => s.quality)
  const ctl = useRef<CameraControls>(null)
  useEffect(() => {
    const id = setTimeout(() => void ctl.current?.setLookAt(-1.9, 3.7, 7.6, -1.9, 1.0, -0.4, false), 30)
    return () => clearTimeout(id)
  }, [])
  const drawL = useMemo(() => (c: HTMLCanvasElement) => w && drawChart(c, { title: w.L.title, sub: `${w.L.codes.join('+') || 'no interventions'} · low ${egp(w.L.eval.minMinor)}`, series: [{ values: w.L.eval.path, color: '#8ea7c8' }], reserve: w.r.snapshot.policy.reserveMinor, marker: w.d - 1 }), [w])
  const drawR = useMemo(() => (c: HTMLCanvasElement) => w && drawChart(c, { title: w.R.title, sub: `${w.R.codes.join('+') || 'no interventions'} · low ${egp(w.R.eval.minMinor)}`, series: [{ values: w.R.eval.path, color: '#35CDA2' }], reserve: w.r.snapshot.policy.reserveMinor, marker: w.d - 1 }), [w])
  const drawM = useMemo(() => (c: HTMLCanvasElement) => w && drawChart(c, { title: 'Difference overlay', sub: `Same snapshot ${w.r.snapshot.hash.slice(0, 10)} · day ${w.d}`, series: [{ values: w.R.eval.path, color: '#35CDA2' }, { values: w.L.eval.path, color: '#8ea7c8', dash: true }], reserve: w.r.snapshot.policy.reserveMinor, marker: w.d - 1 }), [w])
  return (
    <>
      <color attach="background" args={['#05080d']} />
      <fog attach="fog" args={['#05080d', 14, 30]} />
      <hemisphereLight args={['#5d7fb8', '#0a0c10', 0.55]} />
      <spotLight position={[0, 4, 0]} angle={0.9} penumbra={0.7} intensity={40} color="#9fdcff" castShadow={quality === 'high'} />
      <pointLight position={[-6, 3, -6]} intensity={10} color="#ff9a4a" distance={14} />
      <pointLight position={[6, 3, -6]} intensity={10} color="#ff9a4a" distance={14} />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={1.2} color="#2f7bff" position={[0, 3, -8]} scale={[16, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.8} color="#ff9a4a" position={[0, 6, 0]} scale={[14, 1, 1]} rotation-x={Math.PI / 2} />
      </Environment>
      <Room />
      <HoloTable />
      {w && (
        <>
          <MiniWorld alt={w.L} day={w.d} reserve={w.r.snapshot.policy.reserveMinor} scaleMax={w.scaleMax} x={-1.38} title="World A" />
          <MiniWorld alt={w.R} day={w.d} reserve={w.r.snapshot.policy.reserveMinor} scaleMax={w.scaleMax} x={1.38} title="World B" />
          <Screen pos={[-4.6, 2.3, -7.9]} rot={0.12} w={4} h={2.2} draw={drawL} />
          <Screen pos={[0, 2.5, -7.95]} rot={0} w={4.4} h={2.5} draw={drawM} />
          <Screen pos={[4.6, 2.3, -7.9]} rot={-0.12} w={4} h={2.2} draw={drawR} />
        </>
      )}
      {[
        [-2.4, 2.9, 2.5],
        [2.6, 2.7, -2.4],
        [-3.5, -1.0, 1.9],
        [3.6, 0.6, -1.7],
        [0.6, 3.6, 3.0],
      ].map(([x, z, r], i) => (
        <Person key={i} look={LOOKS[(i + 2) % LOOKS.length]} pose={i % 2 ? 'gesture' : 'stand'} position={[x * 1.05, 0, z * 1.05]} rotation={r} seed={i + 3} />
      ))}
      <CameraControls ref={ctl} makeDefault minDistance={3} maxDistance={16} maxPolarAngle={1.42} smoothTime={0.5} />
      {quality !== 'low' && (
        <EffectComposer multisampling={quality === 'high' ? 4 : 0}>
          <Bloom mipmapBlur intensity={0.95} luminanceThreshold={0.75} />
          <Vignette offset={0.3} darkness={0.6} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </>
  )
}
