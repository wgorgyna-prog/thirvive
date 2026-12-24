import ViewOffset from '../world/ViewOffset.tsx'
import { Line, OrbitControls } from '@react-three/drei'
import { ScreenLabel } from '../world/ScreenLabel.tsx'
import { Canvas, useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useDecision } from '../../../src/decision.mjs'
import { levelOf, type Level } from '../core/intel.ts'
import type { CashPath, DistrictId } from '../core/types.ts'
import { fmtMoney } from '../core/util.ts'
import { LEVEL_COLOR } from '../state/derived.ts'
import { narrate } from '../narrate.ts'
import { useStore } from '../state/store.ts'
import { CELLS, COLS, ROWS } from '../world/layout.ts'

function useWorlds(){
  const {result:r}=useDecision()
  return useMemo(()=>r ? [
    {id:'baseline',label:'Baseline',path:r.baseline},
    {id:'primary',label:'Primary plan',path:r.plan},
    ...(r.stress?[{id:'late',label:'Stress',path:r.stress}]:[])
  ].map(x=>({...x,codes:x.path.codes,conditional:x.id!=='baseline'&&r.options.funding,
    status:x.path.reserveMet?'TARGET MET':'TARGET UNMET'})) : [],[r])
}

const SCALE = 0.105
function MiniCity({ levels }: { levels: Partial<Record<DistrictId, Level>> }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const items = useMemo(() => {
    const out: { x: number; z: number; h: number; w: number; d: DistrictId | null }[] = []
    let s = 7
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (const c of CELLS) {
      if (c.kind === 'core') continue
      const n = c.kind === 'houses' || c.kind === 'park' ? 4 : 6
      for (let i = 0; i < n; i++) {
        const tall = c.kind === 'towers' || c.kind === 'commercial' || c.kind === 'bank' || c.kind === 'hq'
        out.push({ x: (COLS[c.col] + ((i % 3) - 1) * 17 + (r() - 0.5) * 4) * SCALE, z: (ROWS[c.row] + (Math.floor(i / 3) - 0.5) * 16) * SCALE, h: (tall ? 3 + r() * 4 : c.kind === 'park' ? 0.4 : 0.8 + r() * 1.6) * (c.kind === 'houses' ? 0.5 : 1), w: c.kind === 'warehouses' || c.kind === 'logistics' ? 2.2 : 1.1, d: c.district })
      }
    }
    return out
  }, [])
  useFrame(() => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D()
    const col = new THREE.Color()
    items.forEach((it, i) => {
      o.position.set(it.x, it.h / 2 + 0.3, it.z)
      o.scale.set(it.w, it.h, 1.1)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      const lv = it.d ? levels[it.d] : undefined
      col.set(lv ? LEVEL_COLOR[lv] : '#5f7896')
      if (!lv) col.multiplyScalar(0.8)
      m.setColorAt(i, col)
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.3, emissive: new THREE.Color('#0a1a2a') }), items.length]} castShadow />
  )
}

function World({spec,x,day,reserve,scale}:{spec:ReturnType<typeof useWorlds>[number];x:number;day:number;reserve:number;scale:number}) {
  const lang=useStore(s=>s.ui.lang)
  const levels = useMemo(()=>({core:levelOf(spec.path.path[day-1],reserve)}),[spec,day,reserve])
  const R = 21
  const yOf = (m: number) => 1.2 + Math.max(-2.5, (m / scale) * 9)
  const river = useMemo(() => {
    const pts: [number, number, number][] = []
    const cols: [number, number, number][] = []
    spec.path.path.forEach((d, i) => {
      const a = (i / spec.path.path.length) * Math.PI * 1.8 - Math.PI * 0.9 + Math.PI / 2
      pts.push([Math.cos(a) * R, yOf(d), Math.sin(a) * R])
      const c = new THREE.Color(LEVEL_COLOR[levelOf(d, reserve)])
      cols.push([c.r * 1.6, c.g * 1.6, c.b * 1.6])
    })
    return { pts, cols }
  }, [spec.path, reserve, scale]) // eslint-disable-line react-hooks/exhaustive-deps
  const cur = spec.path.path[day-1]
  const lvl = levelOf(cur, reserve)
  const markerIdx = Math.max(0, Math.min(river.pts.length - 1, day - 1))
  const colH = Math.max(0.2, (Math.max(0, cur) / scale) * 14)
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, -0.6, 0]} receiveShadow>
        <cylinderGeometry args={[24, 25.5, 1.6, 64]} />
        <meshStandardMaterial color="#0e2238" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[23.6, 24.2, 96]} />
        <meshBasicMaterial color={new THREE.Color(LEVEL_COLOR[levelOf(spec.path.minMinor, reserve)]).multiplyScalar(2)} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.2, 0]} receiveShadow>
        <boxGeometry args={[34, 0.3, 24]} />
        <meshStandardMaterial color="#1a3350" roughness={0.8} />
      </mesh>
      <MiniCity levels={levels} />
      <mesh position={[0, 0.4 + colH / 2, 0]}>
        <cylinderGeometry args={[0.9, 0.9, colH, 20]} />
        <meshBasicMaterial color={new THREE.Color(LEVEL_COLOR[lvl]).multiplyScalar(2.2)} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.4 + (reserve / scale) * 14, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.8, 0.12, 8, 32]} />
        <meshBasicMaterial color={new THREE.Color('#E8B75A').multiplyScalar(2)} toneMapped={false} />
      </mesh>
      <Line points={river.pts} vertexColors={river.cols} lineWidth={3.2} />
      <mesh position={[Math.cos(0) * 0, yOf(reserve), 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R, 0.06, 6, 128]} />
        <meshBasicMaterial color="#E8B75A" transparent opacity={0.6} />
      </mesh>
      {river.pts[markerIdx] && (
        <mesh position={river.pts[markerIdx]}>
          <sphereGeometry args={[0.7, 16, 12]} />
          <meshBasicMaterial color={new THREE.Color('#ffffff').multiplyScalar(2)} toneMapped={false} />
        </mesh>
      )}
      <ScreenLabel position={[0, 25, 0]} zIndexRange={[20, 0]}>
        <div className="tw-card" style={{ width:'clamp(112px, calc((100vw - 710px) / 3), 222px)', minWidth:0, whiteSpace:'normal', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
          <span className="tw-card-name">
            {narrate(spec.label, lang)}
            {spec.conditional ? (lang === 'ar' ? ' · مشروط' : ' · conditional') : ''}
          </span>
          <span className="tw-card-val" style={{ color: LEVEL_COLOR[levelOf(spec.path.minMinor, reserve)] }}>
            {lang === 'ar' ? 'أدنى رصيد' : 'low'} {fmtMoney(spec.path.minMinor, { compact: true, locale: lang })}
          </span>
          <span className="tw-card-sub" style={{whiteSpace:'normal'}}>
            {spec.codes.join('+') || (lang === 'ar' ? 'لا إجراء' : 'no action')} · {narrate(spec.status, lang)} · {lang === 'ar' ? 'اليوم '+day : 'D'+day} {fmtMoney(cur, { compact: true, locale: lang })}
          </span>
        </div>
      </ScreenLabel>
    </group>
  )
}

export default function LabCanvas() {
  const worlds = useWorlds()
  const {result:r,day}=useDecision()
  const reduced=useStore(s=>s.ui.reducedMotion)
  if(!r)return null
  const scale=Math.max(1,r.opening,...r.baseline.path,...r.plan.path)*1.1
  const spacing = 58
  return (
    <Canvas shadows="percentage" dpr={[1, 1.5]} flat camera={{ position: [0, 92, 178], fov: 34 }} gl={{ preserveDrawingBuffer: true }} aria-label="Decision Lab: parallel financial worlds">
      <ViewOffset worlds={worlds.length} />
      <color attach="background" args={['#050d1a']} />
      <fog attach="fog" args={['#050d1a', 160, 360]} />
      <hemisphereLight args={['#7fa8ff', '#0a0f1a', 0.6]} />
      <directionalLight position={[60, 120, 80]} intensity={1.6} color="#cfe0ff" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-120} shadow-camera-right={120} shadow-camera-top={60} shadow-camera-bottom={-60} />
      <pointLight position={[0, 30, 0]} intensity={600} color="#65DDE6" distance={160} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.4, 0]} receiveShadow>
        <planeGeometry args={[600, 400]} />
        <meshStandardMaterial color="#07121f" metalness={0.75} roughness={0.32} />
      </mesh>
      <gridHelper args={[600, 120, '#1d4b6e', '#0d2236']} position={[0, -1.35, 0]} />
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 150, 30, -60]}>
          <boxGeometry args={[2, 60, 2]} />
          <meshBasicMaterial color={new THREE.Color('#65DDE6').multiplyScalar(1.6)} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 56, -80]}>
        <boxGeometry args={[300, 1, 1]} />
        <meshBasicMaterial color={new THREE.Color('#3d7bff').multiplyScalar(1.8)} toneMapped={false} />
      </mesh>
      {worlds.map((w, i) => (
        <World key={w.id} spec={w} x={(i - (worlds.length - 1) / 2) * spacing} day={day} reserve={r.reserve} scale={scale} />
      ))}
      <OrbitControls makeDefault target={[0, 6, 0]} maxPolarAngle={1.38} minDistance={40} maxDistance={320} enableDamping={!reduced} />
      <EffectComposer>
        <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.9} />
        <Vignette offset={0.25} darkness={0.6} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  )
}
