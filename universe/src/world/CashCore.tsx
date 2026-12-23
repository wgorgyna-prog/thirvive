// Cash Core: closing cash on the selected day vs reserve. Column height ∝ cash; amber ring = reserve;
// below reserve the core turns pressure/critical; negative cash empties the column and raises a deficit beacon.
import { useCursor } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { LEVEL_COLOR, type Level } from '../ui/format'
import { M } from './materials'

const H = 11.5

export function CashCore({ cash, reserve, scaleMax, level, selected, onSelect, motion }: { cash: number; reserve: number; scaleMax: number; level: Level; selected: boolean; onSelect: () => void; motion: boolean }) {
  const [hover, setHover] = useState(false)
  useCursor(hover)
  const col = useRef<THREE.Mesh>(null)
  const cap = useRef<THREE.Mesh>(null)
  const rings = useRef<THREE.Group>(null)
  const beacon = useRef<THREE.Mesh>(null)
  const color = useMemo(() => new THREE.Color(LEVEL_COLOR[level]), [level])
  const target = Math.max(0.02, Math.min(1, cash / scaleMax)) * H
  const reserveY = 0.7 + Math.min(1, reserve / scaleMax) * H
  const cur = useRef(target)
  useFrame(({ clock }, dt) => {
    cur.current += (target - cur.current) * Math.min(1, dt * (motion ? 4 : 60))
    if (col.current) {
      col.current.scale.y = cur.current
      col.current.position.y = 0.7 + cur.current / 2
      ;(col.current.material as THREE.MeshStandardMaterial).emissive.lerp(color, 0.1)
    }
    if (cap.current) {
      cap.current.position.y = 0.7 + cur.current
      ;(cap.current.material as THREE.MeshStandardMaterial).emissive.lerp(color, 0.1)
    }
    if (rings.current && motion) rings.current.rotation.y += dt * 0.25
    if (beacon.current) {
      const m = beacon.current.material as THREE.MeshBasicMaterial
      m.opacity = cash < 0 ? 0.22 + 0.16 * Math.sin(clock.elapsedTime * 4) : cash < reserve ? 0.1 : 0
    }
  })
  return (
    <group
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHover(true)
      }}
      onPointerOut={() => setHover(false)}
    >
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.04, 0]} material={M.water()}>
        <ringGeometry args={[3.5, 5.2, 96]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.06, 0]}>
        <ringGeometry args={[5.2, 5.4, 96]} />
        <meshBasicMaterial color={LEVEL_COLOR[level]} toneMapped={false} transparent opacity={selected || hover ? 1 : 0.75} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.06, 0]}>
        <ringGeometry args={[3.3, 3.42, 96]} />
        <meshBasicMaterial color="#65DDE6" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.35, 0]} material={M.marble()} castShadow receiveShadow>
        <cylinderGeometry args={[3.0, 3.2, 0.7, 64]} />
      </mesh>
      <mesh position={[0, 0.7 + 6.6, 0]} material={M.coreGlass()}>
        <cylinderGeometry args={[1.85, 2.1, 13.2, 8, 1, true]} />
      </mesh>
      {Array.from({ length: 8 }, (_v, i) => {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8
        return (
          <mesh key={i} position={[Math.cos(a) * 1.98, 0.7 + 6.6, Math.sin(a) * 1.98]} rotation-y={-a} material={M.metal()} castShadow>
            <boxGeometry args={[0.08, 13.2, 0.22]} />
          </mesh>
        )
      })}
      {Array.from({ length: 11 }, (_v, i) => (
        <mesh key={'fl' + i} position={[0, 1.8 + i * 1.15, 0]} rotation-y={Math.PI / 8}>
          <cylinderGeometry args={[1.88, 1.88, 0.05, 8]} />
          <meshStandardMaterial color="#c9d6e6" metalness={0.6} roughness={0.3} transparent opacity={0.35} />
        </mesh>
      ))}
      <mesh ref={col} position={[0, 0.7 + target / 2, 0]} scale={[1, target, 1]}>
        <cylinderGeometry args={[1.3, 1.3, 1, 32]} />
        <meshStandardMaterial color="#071a2a" emissive={color} emissiveIntensity={1.8} transparent opacity={0.85} toneMapped={false} />
      </mesh>
      <mesh ref={cap} position={[0, 0.7 + target, 0]}>
        <cylinderGeometry args={[1.42, 1.42, 0.08, 32]} />
        <meshStandardMaterial color="#000" emissive={color} emissiveIntensity={4} toneMapped={false} />
      </mesh>
      <group position={[0, reserveY, 0]}>
        {Array.from({ length: 24 }, (_v, i) => {
          const a = (i / 24) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 2.45, 0, Math.sin(a) * 2.45]} rotation-y={-a}>
              <boxGeometry args={[0.06, 0.08, 0.38]} />
              <meshBasicMaterial color="#E8B75A" toneMapped={false} />
            </mesh>
          )
        })}
      </group>
      <mesh position={[0, 14.0, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[2.0, 0.08, 8, 64]} />
        <meshStandardMaterial color="#000" emissive="#65DDE6" emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <mesh position={[0, 15.1, 0]} material={M.metal()}>
        <cylinderGeometry args={[0.03, 0.08, 2.2, 6]} />
      </mesh>
      <group ref={rings}>
        {[4.2, 8.4].map((y, i) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2 + (i ? 0.18 : -0.14), 0, 0]}>
            <torusGeometry args={[2.9 + i * 0.4, 0.035, 6, 96]} />
            <meshBasicMaterial color={LEVEL_COLOR[level]} transparent opacity={0.65} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <mesh ref={beacon} position={[0, 8, 0]}>
        <cylinderGeometry args={[3.3, 3.3, 16, 48, 1, true]} />
        <meshBasicMaterial color="#EF6969" transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
