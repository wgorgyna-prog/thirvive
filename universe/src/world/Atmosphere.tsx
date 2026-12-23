// Dusk sky dome (navy → indigo → warm horizon, after both references), stars and PBR reflection rig.
import { Environment, Lightformer } from '@react-three/drei'
import { useMemo } from 'react'
import * as THREE from 'three'
import { prng } from '../core/hash'

const skyVert = 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }'
const skyFrag = [
  'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 glow; varying vec3 vP;',
  'void main(){ float h = vP.y; vec3 c = mix(hor, mid, smoothstep(-0.02, 0.22, h)); c = mix(c, top, smoothstep(0.2, 0.75, h));',
  'float g = pow(max(0.0, dot(normalize(vec3(vP.x, 0.0, vP.z)), normalize(vec3(-0.8, 0.0, -0.6)))), 6.0) * smoothstep(0.35, -0.05, h);',
  'c += glow * g * 0.55; c = mix(c, vec3(0.012,0.025,0.06), smoothstep(-0.05, -0.35, h)); gl_FragColor = vec4(c, 1.0); }',
].join('\n')

export function Sky({ palette = 'dusk' }: { palette?: 'dusk' | 'night' }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVert,
        fragmentShader: skyFrag,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color(palette === 'dusk' ? '#040b1d' : '#02060f') },
          mid: { value: new THREE.Color(palette === 'dusk' ? '#13204a' : '#081430') },
          hor: { value: new THREE.Color(palette === 'dusk' ? '#4b3560' : '#16234a') },
          glow: { value: new THREE.Color('#ff9a5c') },
        },
      }),
    [palette],
  )
  const stars = useMemo(() => {
    const rnd = prng(1)
    const p: number[] = []
    for (let i = 0; i < 700; i++) {
      const th = rnd() * Math.PI * 2
      const y = 0.25 + rnd() * 0.75
      const r = Math.sqrt(1 - y * y)
      p.push(Math.cos(th) * r * 380, y * 380, Math.sin(th) * r * 380)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    return g
  }, [])
  return (
    <group>
      <mesh material={mat} renderOrder={-1}>
        <sphereGeometry args={[420, 48, 24]} />
      </mesh>
      <points geometry={stars}>
        <pointsMaterial color="#cfe3ff" size={1.1} sizeAttenuation={false} transparent opacity={0.55} depthWrite={false} />
      </points>
    </group>
  )
}

export function ReflectionRig() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#0b1734']} />
      <Lightformer form="rect" intensity={2.2} color="#ffb27a" position={[-30, 6, -24]} scale={[60, 8, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1.2} color="#6f8fd6" position={[0, 40, 0]} scale={[80, 80, 1]} rotation-x={Math.PI / 2} />
      <Lightformer form="rect" intensity={0.9} color="#3a5fb0" position={[30, 10, 30]} scale={[50, 12, 1]} target={[0, 0, 0]} />
      <Lightformer form="ring" intensity={2} color="#65DDE6" position={[0, 8, 30]} scale={8} target={[0, 0, 0]} />
    </Environment>
  )
}
