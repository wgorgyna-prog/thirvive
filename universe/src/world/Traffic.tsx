// Ambient traffic (decorative; neutral colours, no glow, never tied to financial data).
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { prng } from '../core/hash'
import { RING, SEGMENTS } from './layout'

interface Car {
  seg: number
  t: number
  speed: number
  lane: number
}

const tmpA = new THREE.Matrix4()
const T = {
  cabin: new THREE.Matrix4().makeTranslation(-0.02, 0.1, 0),
  head: new THREE.Matrix4().makeTranslation(0.225, 0, 0),
  tail: new THREE.Matrix4().makeTranslation(-0.225, 0, 0),
}

export function Traffic({ count, motion }: { count: number; motion: boolean }) {
  const segs = useMemo(() => SEGMENTS.filter((s) => s.kind !== 'street'), [])
  const cars = useMemo(() => {
    const rnd = prng(808)
    return Array.from({ length: count }, (): Car => ({ seg: Math.floor(rnd() * (segs.length + 3)), t: rnd(), speed: 0.025 + rnd() * 0.035, lane: rnd() < 0.5 ? 1 : -1 }))
  }, [count, segs])
  const { body, cabin, head, tail } = useMemo(() => {
    const rnd = prng(9)
    const palette = ['#e9edf1', '#c9ced4', '#1f2733', '#2a3f66', '#8f1f24', '#6d7680', '#f2f2ee', '#3a4b5e']
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.44, 0.13, 0.21), new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.6 }), count)
    const cabin = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.1, 0.18), new THREE.MeshStandardMaterial({ color: '#141b26', roughness: 0.1, metalness: 0.9 }), count)
    const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.035, 0.17), new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color('#fff6dc'), emissiveIntensity: 2.2 }), count)
    const tail = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.035, 0.17), new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color('#ff3b30'), emissiveIntensity: 1.6 }), count)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) body.setColorAt(i, c.set(palette[Math.floor(rnd() * palette.length)]))
    body.castShadow = true
    return { body, cabin, head, tail }
  }, [count])
  const m = useMemo(() => new THREE.Matrix4(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])
  const v = useMemo(() => new THREE.Vector3(), [])
  const one = useMemo(() => new THREE.Vector3(1, 1, 1), [])
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const first = useRef(true)
  useFrame((_s, dt) => {
    if (!motion && !first.current) return
    first.current = false
    const step = Math.min(dt, 0.05)
    cars.forEach((car, i) => {
      let x: number
      let z: number
      let ang: number
      if (car.seg >= segs.length) {
        car.t = (car.t + step * car.speed * 0.6 * car.lane + 1) % 1
        const a = car.t * Math.PI * 2
        const r = (RING.inner + RING.outer) / 2 + car.lane * 0.45
        x = Math.cos(a) * r
        z = Math.sin(a) * r
        ang = -a + (car.lane > 0 ? -Math.PI / 2 : Math.PI / 2)
      } else {
        const s = segs[car.seg]
        const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1])
        car.t += (step * car.speed * 14 * car.lane) / L
        if (car.t > 1) car.t -= 1
        if (car.t < 0) car.t += 1
        const ux = (s.b[0] - s.a[0]) / L
        const uz = (s.b[1] - s.a[1]) / L
        x = s.a[0] + (s.b[0] - s.a[0]) * car.t - uz * 0.48 * car.lane
        z = s.a[1] + (s.b[1] - s.a[1]) * car.t + ux * 0.48 * car.lane
        ang = Math.atan2(-uz, ux) + (car.lane > 0 ? 0 : Math.PI)
      }
      q.setFromAxisAngle(up, ang)
      m.compose(v.set(x, 0.11, z), q, one)
      body.setMatrixAt(i, m)
      cabin.setMatrixAt(i, tmpA.copy(m).multiply(T.cabin))
      head.setMatrixAt(i, tmpA.copy(m).multiply(T.head))
      tail.setMatrixAt(i, tmpA.copy(m).multiply(T.tail))
    })
    for (const im of [body, cabin, head, tail]) im.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <primitive object={body} />
      <primitive object={cabin} />
      <primitive object={head} />
      <primitive object={tail} />
    </group>
  )
}
