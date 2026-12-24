// Cash World scene: genuine interactive 3D — orbit/zoom/pan, mesh selection, camera focus, model-driven state.
import { CameraControls, Html } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useEffect, useRef } from 'react'
import type { DistrictModel, WorldModel } from '../state/derived'
import { useStore, type DistrictId } from '../state/store'
import { LEVEL_COLOR, egp } from '../ui/format'
import { tr, type Key, type Lang } from '../ui/i18n'
import { ReflectionRig, Sky } from './Atmosphere'
import { CashCore } from './CashCore'
import { CityEnvironment } from './City'
import { Packets, Pathways } from './Flows'
import { DISTRICT_ACCENT, LANDMARK_HEIGHT, Landmarks } from './Landmarks'
import { HUBS } from './layout'
import { Traffic } from './Traffic'

export const DISTRICT_KEY: Record<DistrictId, Key> = { core: 'cashCore', customers: 'customers', suppliers: 'suppliers', operations: 'operations', payroll: 'obligations', funding: 'fundingCenter', recovery: 'recoveryHub', hq: 'hq', lab: 'lab' }

export const HOME_VIEW = { pos: [72, 60, 80] as const, target: [7, -1, 3] as const }

export function focusFor(id: DistrictId) {
  const [x, z] = HUBS[id]
  const h = LANDMARK_HEIGHT[id]
  if (id === 'core') return { pos: [20, 18, 24] as const, target: [0, 5, 0] as const }
  const L = Math.hypot(x, z) || 1
  return { pos: [x + (x / L) * 10 + 6, h * 0.6 + 12, z + (z / L) * 10 + 12] as const, target: [x, h * 0.3, z] as const }
}

function districtSub(id: DistrictId, d: DistrictModel, lang: Lang, day: number): string {
  const ar = lang === 'ar'
  switch (id) {
    case 'customers':
      return ar ? `${d.count} تحصيل · ${d.atRisk} معرض للخطر` : `${d.count} receipts / 6w · ${d.atRisk} at risk`
    case 'suppliers':
      return ar ? `${d.count} فاتورة · ${d.atRisk} تحت الاحتياطي` : `${d.count} bills / 6w · ${d.atRisk} below reserve`
    case 'operations':
      return ar ? `${d.count} مدفوعات خلال ٦ أسابيع` : `${d.count} outflows / 6w`
    case 'payroll': {
      const nxt = d.events.find((e) => e.amountMinor < 0)
      return nxt ? (ar ? `التالي: يوم ${nxt.day} (بعد ${nxt.day - day} يوم)` : `Next: day ${nxt.day} · in ${nxt.day - day}d`) : ar ? 'لا التزامات خلال ٦ أسابيع' : 'None in 6 weeks'
    }
    case 'funding':
      return d.count ? (d.level === 'safe' ? (ar ? 'تسهيل مؤهل' : 'Eligible facility') : ar ? 'مشروط · معطل افتراضياً' : 'Conditional · disabled by default') : ar ? 'لا تسهيلات' : 'No facility on record'
    case 'recovery':
      return ar ? `${d.count} بنود قابلة للاسترداد` : `${d.count} recoverable items`
    case 'hq':
      return ar ? '٦ متخصصين · أدوات مشتركة' : '6 specialists · shared tools'
    case 'lab':
      return ar ? 'عوالم متوازية · محرك HiGHS' : 'Parallel worlds · HiGHS'
    default:
      return ''
  }
}

function DistrictCard({ id, d, world, lang, selected, onSelect, compact }: { id: DistrictId; d: DistrictModel; world: WorldModel; lang: Lang; selected: boolean; onSelect: () => void; compact: boolean }) {
  const [x, z] = HUBS[id]
  const color = id === 'hq' || id === 'lab' ? DISTRICT_ACCENT[id] : LEVEL_COLOR[d.level]
  const amt = id === 'hq' || id === 'lab' ? null : d.amountMinor
  return (
    <Html position={[x, LANDMARK_HEIGHT[id] + (id === 'core' ? 2.2 : 1.6), z]} center zIndexRange={[30, 10]}>
      <button
        onClick={onSelect}
        aria-label={`${tr(lang, DISTRICT_KEY[id])}: ${amt !== null ? egp(amt, lang) : ''}`}
        className={`glass animate-rise flex items-center gap-2.5 rounded-xl text-start transition hover:brightness-125 ${compact ? 'px-2 py-1' : 'px-3 py-2'} ${selected ? 'ring-2 ring-cyan' : ''}`}
        style={{ minWidth: compact ? 0 : 168, borderColor: selected ? color : undefined }}
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full" style={{ background: color + '26', boxShadow: `inset 0 0 0 1.5px ${color}` }}>
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />
        </span>
        <span className="min-w-0">
          <span className="block text-[12.5px] leading-tight font-semibold text-white">{tr(lang, DISTRICT_KEY[id])}</span>
          {amt !== null && (
            <span className="num block text-[15px] leading-tight font-bold" style={{ color: id === 'core' ? color : amt < 0 ? '#ff9c8a' : amt > 0 ? '#5ff0c0' : '#cfe0f7' }}>
              {egp(amt, lang, { sign: id !== 'core' && id !== 'funding' && id !== 'recovery', compact: true })}
            </span>
          )}
          {!compact && <span className="block text-[10.5px] leading-tight text-muted">{id === 'core' ? `${tr(lang, 'day')} ${world.day} · ${tr(lang, d.level as Key)}` : districtSub(id, d, lang, world.day)}</span>}
        </span>
      </button>
    </Html>
  )
}

function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const selection = useStore((s) => s.selection)
  const focusSeq = useStore((s) => s.panel)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    const id = setTimeout(() => void ref.current?.setLookAt(...HOME_VIEW.pos, ...HOME_VIEW.target, false), 30)
    return () => clearTimeout(id)
  }, [camera])
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const reduce = useStore.getState().reducedMotion
    if (selection?.kind === 'district') {
      const f = focusFor(selection.id)
      void c.setLookAt(...f.pos, ...f.target, !reduce)
    }
  }, [selection, focusSeq])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const c = ref.current
      if (!c || (e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')) return
      if (e.key === 'ArrowLeft') void c.rotate(-0.15, 0, true)
      if (e.key === 'ArrowRight') void c.rotate(0.15, 0, true)
      if (e.key === 'ArrowUp') void c.rotate(0, -0.08, true)
      if (e.key === 'ArrowDown') void c.rotate(0, 0.08, true)
      if (e.key === '+' || e.key === '=') void c.dolly(6, true)
      if (e.key === '-') void c.dolly(-6, true)
      if (e.key === 'Home') void c.setLookAt(...HOME_VIEW.pos, ...HOME_VIEW.target, true)
    }
    window.addEventListener('keydown', onKey)
    const onCmd = (e: Event) => {
      const c = ref.current
      const d = (e as CustomEvent).detail as string
      if (!c) return
      if (d === 'in') void c.dolly(8, true)
      if (d === 'out') void c.dolly(-8, true)
      if (d === 'home') void c.setLookAt(...HOME_VIEW.pos, ...HOME_VIEW.target, true)
      if (d === 'top') void c.setLookAt(0.1, 95, 8, 0, 0, 0, true)
      if (d === 'left') void c.rotate(-0.4, 0, true)
      if (d === 'right') void c.rotate(0.4, 0, true)
    }
    window.addEventListener('thirvive-camera', onCmd)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('thirvive-camera', onCmd)
    }
  }, [])
  return <CameraControls ref={ref} makeDefault minDistance={10} maxDistance={150} maxPolarAngle={1.32} minPolarAngle={0.2} dollySpeed={0.6} smoothTime={0.45} />
}

export function CityScene({ world, lang, quality, motion, compact }: { world: WorldModel; lang: Lang; quality: 'high' | 'balanced' | 'low'; motion: boolean; compact: boolean }) {
  const selection = useStore((s) => s.selection)
  const select = useStore((s) => s.select)
  const selDistrict = selection?.kind === 'district' ? selection.id : null
  const selEvent = selection?.kind === 'event' ? selection.id : null
  const onDistrict = (id: DistrictId) => select({ kind: 'district', id })
  return (
    <>
      <Sky />
      <fog attach="fog" args={['#0c1631', 120, 330]} />
      <hemisphereLight args={['#6c83bd', '#10131c', 0.5]} />
      <directionalLight position={[-46, 38, -28]} intensity={2.1} color="#ffbf94" castShadow={quality === 'high'} shadow-mapSize={[2048, 2048]} shadow-camera-left={-55} shadow-camera-right={55} shadow-camera-top={45} shadow-camera-bottom={-45} shadow-camera-far={160} shadow-bias={-0.0004} />
      <directionalLight position={[40, 30, 40]} intensity={0.55} color="#7aa2ff" />
      <pointLight position={[0, 6, 0]} intensity={30} distance={22} color="#65DDE6" />
      <ReflectionRig />
      <CityEnvironment quality={quality} />
      <Traffic count={quality === 'low' ? 60 : 150} motion={motion} />
      <Landmarks districts={world.districts} selected={selDistrict} onSelect={onDistrict} />
      <CashCore cash={world.cash} reserve={world.reserve} scaleMax={world.scaleMax} level={world.level} selected={selDistrict === 'core'} onSelect={() => onDistrict('core')} motion={motion} />
      <Pathways districts={world.districts} motion={motion} />
      <Packets packets={world.packets} selectedEvent={selEvent} onSelect={(id) => select({ kind: 'event', id })} scaleMax={world.scaleMax} showLabels={!compact} />
      {(Object.keys(HUBS) as DistrictId[]).map((id) => (
        <DistrictCard key={id} id={id} d={world.districts[id]} world={world} lang={lang} selected={selDistrict === id} onSelect={() => onDistrict(id)} compact={compact} />
      ))}
      <CameraRig />
      {quality !== 'low' ? (
        <EffectComposer multisampling={quality === 'high' ? 4 : 0}>
          <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.85} luminanceSmoothing={0.25} />
          <Vignette offset={0.32} darkness={0.55} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      ) : null}
    </>
  )
}
