// Procedural stylized humanoid (original asset): jointed limbs, business attire, posed + animated.
// Animation state is driven by REAL agent task states passed in from the HQ (no fake activity).
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

export type Pose = 'stand' | 'sit' | 'type' | 'walk' | 'gesture' | 'think'
export interface Look {
  suit: string
  shirt: string
  skin: string
  hair: string
  pants?: string
  long?: boolean
}

const mat = (c: string, r = 0.7, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })

function Limb({ len, r, material }: { len: number; r: number; material: THREE.Material }) {
  return (
    <mesh position={[0, -len / 2, 0]} material={material} castShadow>
      <capsuleGeometry args={[r, len - r * 2, 4, 10]} />
    </mesh>
  )
}

export function Person({ look, pose, position, rotation = 0, seed = 0, highlight, onClick }: { look: Look; pose: Pose; position: [number, number, number]; rotation?: number; seed?: number; highlight?: string; onClick?: () => void }) {
  const m = useMemo(() => ({ suit: mat(look.suit, 0.6), shirt: mat(look.shirt, 0.8), skin: mat(look.skin, 0.55), hair: mat(look.hair, 0.5), pants: mat(look.pants ?? look.suit, 0.65), shoe: mat('#1a1a1f', 0.3, 0.3), badge: mat('#65DDE6', 0.3, 0.2) }), [look])
  const root = useRef<THREE.Group>(null)
  const hips = useRef<THREE.Group>(null)
  const torso = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const lT = useRef<THREE.Group>(null)
  const rT = useRef<THREE.Group>(null)
  const lS = useRef<THREE.Group>(null)
  const rS = useRef<THREE.Group>(null)
  const lU = useRef<THREE.Group>(null)
  const rU = useRef<THREE.Group>(null)
  const lF = useRef<THREE.Group>(null)
  const rF = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed * 1.7
    const sit = pose === 'sit' || pose === 'type'
    const lerp = (r: React.RefObject<THREE.Group | null>, x: number, z = 0, y = 0) => {
      if (!r.current) return
      r.current.rotation.x += (x - r.current.rotation.x) * 0.15
      r.current.rotation.z += (z - r.current.rotation.z) * 0.15
      r.current.rotation.y += (y - r.current.rotation.y) * 0.15
    }
    if (hips.current) {
      const targetY = sit ? 0.5 : 0.94 + (pose === 'walk' ? Math.abs(Math.sin(t * 6)) * 0.03 : 0)
      hips.current.position.y += (targetY - hips.current.position.y) * 0.2
    }
    const breathe = Math.sin(t * 1.6) * 0.02
    if (sit) {
      lerp(lT, -Math.PI / 2)
      lerp(rT, -Math.PI / 2)
      lerp(lS, Math.PI / 2)
      lerp(rS, Math.PI / 2)
    } else if (pose === 'walk') {
      const s = Math.sin(t * 6) * 0.55
      lerp(lT, s)
      lerp(rT, -s)
      lerp(lS, Math.max(0, -s) * 0.9)
      lerp(rS, Math.max(0, s) * 0.9)
    } else {
      lerp(lT, 0)
      lerp(rT, 0)
      lerp(lS, 0)
      lerp(rS, 0)
    }
    lerp(torso, (pose === 'type' ? 0.12 : pose === 'think' ? 0.05 : 0) + breathe)
    if (head.current) {
      const look = pose === 'type' ? 0.25 : pose === 'think' ? -0.15 : Math.sin(t * 0.5) * 0.05
      head.current.rotation.x += (look - head.current.rotation.x) * 0.1
      head.current.rotation.y = Math.sin(t * 0.37) * (pose === 'gesture' ? 0.35 : 0.18)
    }
    if (pose === 'type') {
      lerp(lU, -0.75, 0.12)
      lerp(rU, -0.75, -0.12)
      lerp(lF, -0.75 + Math.sin(t * 14) * 0.08)
      lerp(rF, -0.75 + Math.cos(t * 13) * 0.08)
    } else if (pose === 'gesture') {
      lerp(lU, -0.2, 0.08)
      lerp(rU, -1.2 + Math.sin(t * 2.4) * 0.35, -0.35)
      lerp(lF, -0.3)
      lerp(rF, -0.6 + Math.sin(t * 3) * 0.2)
    } else if (pose === 'think') {
      lerp(lU, -0.3, 0.1)
      lerp(rU, -0.9, -0.1)
      lerp(lF, -1.2)
      lerp(rF, -2.0)
    } else if (pose === 'walk') {
      const s = Math.sin(t * 6) * 0.45
      lerp(lU, -s, 0.06)
      lerp(rU, s, -0.06)
      lerp(lF, -0.25)
      lerp(rF, -0.25)
    } else if (pose === 'sit') {
      lerp(lU, -0.35, 0.1)
      lerp(rU, -0.35, -0.1)
      lerp(lF, -0.9)
      lerp(rF, -0.9)
    } else {
      lerp(lU, 0.02, 0.07)
      lerp(rU, 0.02, -0.07)
      lerp(lF, -0.12)
      lerp(rF, -0.12)
    }
  })
  return (
    <group
      ref={root}
      position={position}
      rotation-y={rotation}
      onClick={(e) => {
        if (!onClick) return
        e.stopPropagation()
        onClick()
      }}
    >
      {highlight && (
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, 0]}>
          <ringGeometry args={[0.36, 0.44, 40]} />
          <meshBasicMaterial color={highlight} toneMapped={false} transparent opacity={0.9} />
        </mesh>
      )}
      <group ref={hips} position={[0, 0.94, 0]}>
        <mesh material={m.pants} castShadow>
          <boxGeometry args={[0.32, 0.16, 0.2]} />
        </mesh>
        {[
          [-0.09, lT, lS],
          [0.09, rT, rS],
        ].map(([x, T, S], i) => (
          <group key={i} ref={T as React.RefObject<THREE.Group>} position={[x as number, -0.05, 0]}>
            <Limb len={0.46} r={0.07} material={m.pants} />
            <group ref={S as React.RefObject<THREE.Group>} position={[0, -0.44, 0]}>
              <Limb len={0.44} r={0.058} material={m.pants} />
              <mesh position={[0, -0.45, 0.05]} material={m.shoe} castShadow>
                <boxGeometry args={[0.1, 0.07, 0.24]} />
              </mesh>
            </group>
          </group>
        ))}
        <group ref={torso} position={[0, 0.06, 0]}>
          <mesh position={[0, 0.3, 0]} material={m.suit} castShadow>
            <capsuleGeometry args={[0.17, 0.3, 6, 14]} />
          </mesh>
          <mesh position={[0, 0.42, 0.115]} material={m.shirt}>
            <boxGeometry args={[0.12, 0.2, 0.06]} />
          </mesh>
          <mesh position={[0.09, 0.3, 0.16]} material={m.badge}>
            <boxGeometry args={[0.05, 0.07, 0.01]} />
          </mesh>
          <mesh position={[0, 0.6, 0]} material={m.skin}>
            <cylinderGeometry args={[0.05, 0.06, 0.1, 10]} />
          </mesh>
          <group ref={head} position={[0, 0.74, 0]}>
            <mesh material={m.skin} castShadow scale={[0.92, 1.08, 0.98]}>
              <sphereGeometry args={[0.11, 20, 16]} />
            </mesh>
            <mesh position={[0, 0.03, -0.012]} material={m.hair} scale={[1, look.long ? 1.15 : 0.9, 1.05]}>
              <sphereGeometry args={[0.116, 20, 16, 0, Math.PI * 2, 0, look.long ? Math.PI * 0.75 : Math.PI * 0.52]} />
            </mesh>
            {look.long && (
              <mesh position={[0, -0.08, -0.07]} material={m.hair}>
                <boxGeometry args={[0.2, 0.18, 0.06]} />
              </mesh>
            )}
          </group>
          {[
            [-0.22, lU, lF, 1],
            [0.22, rU, rF, -1],
          ].map(([x, U, F], i) => (
            <group key={i} ref={U as React.RefObject<THREE.Group>} position={[x as number, 0.5, 0]}>
              <Limb len={0.3} r={0.055} material={m.suit} />
              <group ref={F as React.RefObject<THREE.Group>} position={[0, -0.29, 0]}>
                <Limb len={0.27} r={0.045} material={m.suit} />
                <mesh position={[0, -0.3, 0]} material={m.skin}>
                  <sphereGeometry args={[0.045, 10, 8]} />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      </group>
    </group>
  )
}

export const LOOKS: Look[] = [
  { suit: '#1f2a44', shirt: '#e9eef5', skin: '#c99a76', hair: '#2a1d16' },
  { suit: '#d7d2c8', shirt: '#ffffff', skin: '#e2b896', hair: '#5a3b26', long: true },
  { suit: '#2d3a2f', shirt: '#dfe7e1', skin: '#8d5f45', hair: '#141110' },
  { suit: '#5a3a2a', shirt: '#f1e7da', skin: '#d8a982', hair: '#1d1612', long: true },
  { suit: '#262433', shirt: '#cfd7e6', skin: '#b78563', hair: '#3a2b20' },
  { suit: '#3b4a5e', shirt: '#eef2f6', skin: '#e6c2a4', hair: '#7a5a3a', long: true },
  { suit: '#162033', shirt: '#9fb7d6', skin: '#a8714f', hair: '#0f0d0c' },
  { suit: '#7b8794', shirt: '#ffffff', skin: '#f0cdb0', hair: '#a07850' },
]
