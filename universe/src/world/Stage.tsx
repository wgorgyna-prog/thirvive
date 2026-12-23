import { Canvas } from '@react-three/fiber'
import { Suspense, lazy, useMemo } from 'react'
import * as THREE from 'three'
import { useWorld } from '../state/derived'
import { useStore } from '../state/store'
import { CityScene } from './CityScene'

const HQScene = lazy(() => import('./HQScene'))
const LabScene = lazy(() => import('./LabScene'))

export function webglAvailable(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('webgl') === '0') return false
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

export default function Stage({ compact }: { compact: boolean }) {
  const { world } = useWorld()
  const scene = useStore((s) => s.scene)
  const lang = useStore((s) => s.lang)
  const quality = useStore((s) => s.quality)
  const reduced = useStore((s) => s.reducedMotion)
  const select = useStore((s) => s.select)
  const dpr = useMemo<[number, number]>(() => (quality === 'high' ? [1, 1.75] : quality === 'balanced' ? [1, 1.4] : [0.8, 1.1]), [quality])
  return (
    <Canvas
      key={scene}
      // The evidence drawer covers an inert city. Keep the scene, pause its continuous loop.
      frameloop={scene === 'city' ? 'demand' : 'always'}
      shadows={quality === 'high'}
      dpr={dpr}
      camera={{ fov: scene === 'city' ? 30 : 42, near: 0.1, far: 900, position: scene === 'hq' ? [0, 8.2, 13.5] : scene === 'lab' ? [0, 4.6, 7.6] : [72, 60, 80] }}
      gl={{ antialias: quality !== 'high', powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      onPointerMissed={() => select(null)}
      aria-label="Interactive 3D Cash World"
      role="application"
    >
      <Suspense fallback={null}>
        {scene === 'city' && <CityScene world={world} lang={lang} quality={quality} motion={!reduced} compact={compact} />}
        {scene === 'hq' && <HQScene />}
        {scene === 'lab' && <LabScene />}
      </Suspense>
    </Canvas>
  )
}
