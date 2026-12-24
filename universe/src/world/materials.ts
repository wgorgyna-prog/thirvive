import * as THREE from 'three'
import { corrugated, glassFacade, officeFacade, resiFacade, roofTex } from './textures'

const cache = new Map<string, THREE.Material>()
function get<T extends THREE.Material>(k: string, f: () => T): T {
  if (!cache.has(k)) cache.set(k, f())
  return cache.get(k) as T
}

export const M = {
  glass: (v: 'blue' | 'teal' | 'warm' = 'blue') =>
    get('glass' + v, () => {
      const [m, e] = glassFacade(v)
      return new THREE.MeshStandardMaterial({ map: m, emissiveMap: e, emissive: new THREE.Color('#fff'), emissiveIntensity: 1.5, metalness: 0.78, roughness: 0.14, envMapIntensity: 1.5 })
    }),
  office: () =>
    get('office', () => {
      const [m, e] = officeFacade()
      return new THREE.MeshStandardMaterial({ map: m, emissiveMap: e, emissive: new THREE.Color('#fff'), emissiveIntensity: 1.1, metalness: 0.25, roughness: 0.55 })
    }),
  resi: () =>
    get('resi', () => {
      const [m, e] = resiFacade()
      return new THREE.MeshStandardMaterial({ map: m, emissiveMap: e, emissive: new THREE.Color('#fff'), emissiveIntensity: 1, roughness: 0.8 })
    }),
  roof: () => get('roof', () => new THREE.MeshStandardMaterial({ map: roofTex(), roughness: 0.85, metalness: 0.1 })),
  stone: () => get('stone', () => new THREE.MeshStandardMaterial({ color: '#e3d9c6', roughness: 0.62, metalness: 0.02 })),
  marble: () => get('marble', () => new THREE.MeshStandardMaterial({ color: '#f1ede6', roughness: 0.35, metalness: 0.05 })),
  trim: () => get('trim', () => new THREE.MeshStandardMaterial({ color: '#c9cfd6', roughness: 0.45, metalness: 0.4 })),
  dark: () => get('dark', () => new THREE.MeshStandardMaterial({ color: '#1a2230', roughness: 0.6, metalness: 0.3 })),
  metal: () => get('metal', () => new THREE.MeshStandardMaterial({ color: '#8c96a3', roughness: 0.32, metalness: 0.85 })),
  wood: () => get('wood', () => new THREE.MeshStandardMaterial({ color: '#7a5a3e', roughness: 0.8 })),
  corr: (c = '#c7ccd2') => get('corr' + c, () => new THREE.MeshStandardMaterial({ map: corrugated(c), roughness: 0.55, metalness: 0.45 })),
  paint: (c: string, r = 0.5, m = 0.3) => get(`paint${c}${r}${m}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })),
  glow: (c: string, i = 2.4) => get(`glow${c}${i}`, () => new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color(c), emissiveIntensity: i, toneMapped: false })),
  water: () => get('water', () => new THREE.MeshStandardMaterial({ color: '#0d3554', metalness: 0.9, roughness: 0.08 })),
  coreGlass: () => get('coreGlass', () => new THREE.MeshStandardMaterial({ color: '#9fd0ff', metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.28, envMapIntensity: 2, depthWrite: false })),
}
