// Procedural canvas textures (original assets generated at runtime — no third-party imagery).
import * as THREE from 'three'
import { prng } from '../core/hash'
import { HUBS, HX, HZ, RING, SEGMENTS, distToSeg, type Seg } from './layout'

const cache = new Map<string, THREE.Texture>()

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

function tex(key: string, c: HTMLCanvasElement, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  cache.set(key, t)
  return t
}

/** Curtain-wall glass. Tile = 4 bays × 4 floors. Returns [color, emissive]. */
export function glassFacade(variant: 'blue' | 'teal' | 'warm' = 'blue'): [THREE.Texture, THREE.Texture] {
  const key = 'glass-' + variant
  if (cache.has(key)) return [cache.get(key)!, cache.get(key + '-e')!]
  const S = 256
  const [c, g] = canvas(S, S)
  const [ce, ge] = canvas(S, S)
  const base = variant === 'teal' ? ['#2a5260', '#163542'] : variant === 'warm' ? ['#3a3430', '#1f1b1a'] : ['#34507a', '#18294a']
  const grd = g.createLinearGradient(0, 0, S, S)
  grd.addColorStop(0, base[0])
  grd.addColorStop(1, base[1])
  g.fillStyle = grd
  g.fillRect(0, 0, S, S)
  ge.fillStyle = '#000'
  ge.fillRect(0, 0, S, S)
  const rnd = prng(variant.length * 97 + 11)
  const bw = S / 4
  const fh = S / 4
  for (let bx = 0; bx < 4; bx++)
    for (let fy = 0; fy < 4; fy++) {
      const x = bx * bw
      const y = fy * fh
      // spandrel
      g.fillStyle = 'rgba(160,190,220,0.10)'
      g.fillRect(x, y + fh - 10, bw, 10)
      // reflection streak
      g.fillStyle = `rgba(140,180,230,${0.05 + rnd() * 0.08})`
      g.fillRect(x + 3, y + 3, bw - 6, fh - 16)
      const lit = rnd()
      if (lit < 0.3) {
        const warm = rnd() < 0.7
        const a = 0.25 + rnd() * 0.5
        ge.fillStyle = warm ? `rgba(255,${190 + Math.floor(rnd() * 40)},${120 + Math.floor(rnd() * 40)},${a})` : `rgba(190,225,255,${a})`
        ge.fillRect(x + 4, y + 4, bw - 8, fh - 18)
        if (rnd() < 0.4) {
          ge.fillStyle = 'rgba(0,0,0,0.55)'
          ge.fillRect(x + 4 + rnd() * (bw - 20), y + 4, 8 + rnd() * 10, fh - 18)
        }
      }
    }
  // mullions
  g.strokeStyle = 'rgba(190,210,235,0.35)'
  g.lineWidth = 2
  for (let i = 0; i <= 4; i++) {
    g.beginPath()
    g.moveTo(i * bw, 0)
    g.lineTo(i * bw, S)
    g.stroke()
    g.beginPath()
    g.moveTo(0, i * fh)
    g.lineTo(S, i * fh)
    g.stroke()
  }
  return [tex(key, c), tex(key + '-e', ce)]
}

/** Office ribbon windows: concrete bands + glazing strips. */
export function officeFacade(): [THREE.Texture, THREE.Texture] {
  if (cache.has('office')) return [cache.get('office')!, cache.get('office-e')!]
  const S = 256
  const [c, g] = canvas(S, S)
  const [ce, ge] = canvas(S, S)
  ge.fillStyle = '#000'
  ge.fillRect(0, 0, S, S)
  const rnd = prng(42)
  for (let f = 0; f < 4; f++) {
    const y = f * 64
    g.fillStyle = '#b9bec4'
    g.fillRect(0, y, S, 64)
    g.fillStyle = '#9ea4ab'
    g.fillRect(0, y + 50, S, 14)
    g.fillStyle = '#1b2638'
    g.fillRect(0, y + 12, S, 34)
    for (let b = 0; b < 8; b++) {
      g.fillStyle = 'rgba(200,215,230,0.6)'
      g.fillRect(b * 32, y + 12, 2, 34)
      if (rnd() < 0.32) {
        ge.fillStyle = rnd() < 0.75 ? `rgba(255,214,160,${0.3 + rnd() * 0.5})` : `rgba(200,230,255,${0.4 + rnd() * 0.5})`
        ge.fillRect(b * 32 + 3, y + 14, 27, 30)
      }
    }
  }
  return [tex('office', c), tex('office-e', ce)]
}

/** Residential: punched windows with balconies. */
export function resiFacade(): [THREE.Texture, THREE.Texture] {
  if (cache.has('resi')) return [cache.get('resi')!, cache.get('resi-e')!]
  const S = 256
  const [c, g] = canvas(S, S)
  const [ce, ge] = canvas(S, S)
  g.fillStyle = '#c9b49a'
  g.fillRect(0, 0, S, S)
  ge.fillStyle = '#000'
  ge.fillRect(0, 0, S, S)
  const rnd = prng(7)
  for (let f = 0; f < 4; f++)
    for (let b = 0; b < 4; b++) {
      const x = b * 64 + 14
      const y = f * 64 + 12
      g.fillStyle = '#26303d'
      g.fillRect(x, y, 36, 34)
      g.fillStyle = '#e9e1d6'
      g.fillRect(x - 4, y + 34, 44, 6)
      if (rnd() < 0.38) {
        ge.fillStyle = `rgba(255,${200 + Math.floor(rnd() * 30)},140,${0.35 + rnd() * 0.45})`
        ge.fillRect(x + 2, y + 2, 32, 30)
      }
    }
  return [tex('resi', c), tex('resi-e', ce)]
}

export function houseFacade(): [THREE.Texture, THREE.Texture] {
  if (cache.has('house')) return [cache.get('house')!, cache.get('house-e')!]
  const S = 128
  const [c, g] = canvas(S, S)
  const [ce, ge] = canvas(S, S)
  g.fillStyle = '#ddd2c2'
  g.fillRect(0, 0, S, S)
  ge.fillStyle = '#000'
  ge.fillRect(0, 0, S, S)
  g.fillStyle = '#2a3442'
  g.fillRect(20, 40, 30, 34)
  g.fillRect(78, 40, 30, 34)
  g.fillStyle = '#6b4a35'
  g.fillRect(52, 70, 24, 58)
  ge.fillStyle = 'rgba(255,205,140,0.9)'
  ge.fillRect(22, 42, 26, 30)
  ge.fillStyle = 'rgba(255,205,140,0.5)'
  ge.fillRect(80, 42, 26, 30)
  return [tex('house', c), tex('house-e', ce)]
}

export function corrugated(color = '#c7ccd2'): THREE.Texture {
  const key = 'corr' + color
  if (cache.has(key)) return cache.get(key)!
  const [c, g] = canvas(128, 128)
  g.fillStyle = color
  g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 128; i += 8) {
    g.fillStyle = 'rgba(0,0,0,0.13)'
    g.fillRect(i, 0, 3, 128)
    g.fillStyle = 'rgba(255,255,255,0.12)'
    g.fillRect(i + 4, 0, 2, 128)
  }
  return tex(key, c)
}

export function roofTex(): THREE.Texture {
  if (cache.has('roof')) return cache.get('roof')!
  const [c, g] = canvas(128, 128)
  g.fillStyle = '#3d434b'
  g.fillRect(0, 0, 128, 128)
  const rnd = prng(3)
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? 255 : 0},${rnd() < 0.5 ? 255 : 0},255,0.04)`
    g.fillRect(rnd() * 128, rnd() * 128, 2 + rnd() * 6, 2 + rnd() * 6)
  }
  g.strokeStyle = 'rgba(255,255,255,0.08)'
  g.strokeRect(4, 4, 120, 120)
  return tex('roof', c)
}

export function strataTex(): THREE.Texture {
  if (cache.has('strata')) return cache.get('strata')!
  const [c, g] = canvas(512, 256)
  const grd = g.createLinearGradient(0, 0, 0, 256)
  grd.addColorStop(0, '#3f6b33')
  grd.addColorStop(0.07, '#2f4f27')
  grd.addColorStop(0.1, '#5a3d27')
  grd.addColorStop(0.45, '#4a3222')
  grd.addColorStop(0.7, '#3a2a20')
  grd.addColorStop(1, '#221a16')
  g.fillStyle = grd
  g.fillRect(0, 0, 512, 256)
  const rnd = prng(17)
  for (let i = 0; i < 260; i++) {
    const y = 30 + rnd() * 220
    g.fillStyle = `rgba(${120 + rnd() * 60},${100 + rnd() * 40},${80 + rnd() * 40},${0.25 + rnd() * 0.3})`
    g.beginPath()
    g.ellipse(rnd() * 512, y, 2 + rnd() * 9, 1.5 + rnd() * 5, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.strokeStyle = 'rgba(30,20,14,0.6)'
  for (let i = 0; i < 40; i++) {
    g.beginPath()
    const x = rnd() * 512
    g.moveTo(x, 24)
    g.bezierCurveTo(x + rnd() * 20 - 10, 50, x + rnd() * 30 - 15, 70, x + rnd() * 30 - 15, 60 + rnd() * 50)
    g.stroke()
  }
  return tex('strata', c)
}

export function woodTex(): THREE.Texture {
  if (cache.has('wood')) return cache.get('wood')!
  const [c, g] = canvas(512, 512)
  const rnd = prng(5)
  for (let i = 0; i < 16; i++) {
    const y = i * 32
    const l = 150 + Math.floor(rnd() * 40)
    g.fillStyle = `rgb(${l},${Math.floor(l * 0.72)},${Math.floor(l * 0.5)})`
    g.fillRect(0, y, 512, 32)
    for (let k = 0; k < 30; k++) {
      g.strokeStyle = `rgba(80,50,30,${0.08 + rnd() * 0.1})`
      g.beginPath()
      const yy = y + rnd() * 32
      g.moveTo(0, yy)
      g.bezierCurveTo(170, yy + rnd() * 4 - 2, 340, yy + rnd() * 4 - 2, 512, yy)
      g.stroke()
    }
    g.fillStyle = 'rgba(40,25,15,0.5)'
    g.fillRect(0, y + 31, 512, 1)
    g.fillRect(Math.floor(rnd() * 512), y, 1, 32)
  }
  return tex('wood', c)
}

export function carpetTex(): THREE.Texture {
  if (cache.has('carpet')) return cache.get('carpet')!
  const [c, g] = canvas(256, 256)
  g.fillStyle = '#1a2230'
  g.fillRect(0, 0, 256, 256)
  const rnd = prng(9)
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? 90 : 30},${rnd() < 0.5 ? 110 : 40},140,0.08)`
    g.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5)
  }
  return tex('carpet', c)
}

function roadPath(g: CanvasRenderingContext2D, s: Seg, P: (x: number, z: number) => [number, number], ppu: number, width: number) {
  const [ax, az] = P(...s.a)
  const [bx, bz] = P(...s.b)
  g.lineWidth = width * ppu
  g.beginPath()
  g.moveTo(ax, az)
  g.lineTo(bx, bz)
  g.stroke()
}

/** The whole island ground plan painted once: grass, pavements, roads with markings, plazas, parking. */
export function groundTexture(ppu: number, lots: { x: number; z: number; w: number; d: number; type: string }[]): THREE.Texture {
  const key = 'ground' + ppu
  if (cache.has(key)) return cache.get(key)!
  const W = Math.round(HX * 2 * ppu)
  const H = Math.round(HZ * 2 * ppu)
  const [c, g] = canvas(W, H)
  const P = (x: number, z: number): [number, number] => [(x + HX) * ppu, (z + HZ) * ppu]
  const rnd = prng(99)
  // grass
  g.fillStyle = '#3f6a35'
  g.fillRect(0, 0, W, H)
  for (let i = 0; i < 2600; i++) {
    const l = rnd()
    g.fillStyle = l < 0.5 ? 'rgba(30,60,28,0.18)' : 'rgba(110,150,70,0.12)'
    g.beginPath()
    g.arc(rnd() * W, rnd() * H, (0.3 + rnd() * 1.6) * ppu, 0, Math.PI * 2)
    g.fill()
  }
  // downtown paving
  g.fillStyle = '#8f969e'
  const [dx0, dz0] = P(-20, -15)
  g.fillRect(dx0, dz0, 40 * ppu, 30 * ppu)
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? 255 : 0},${rnd() < 0.5 ? 255 : 0},${rnd() < 0.5 ? 255 : 0},0.03)`
    const [x, z] = P(-20 + rnd() * 40, -15 + rnd() * 30)
    g.fillRect(x, z, ppu * 0.8, ppu * 0.8)
  }
  // lots: pads, parks, parking
  for (const l of lots) {
    const [x, z] = P(l.x - l.w / 2 - 0.3, l.z - l.d / 2 - 0.3)
    if (l.type === 'park') {
      g.fillStyle = '#4b7c3d'
      g.fillRect(x, z, (l.w + 0.6) * ppu, (l.d + 0.6) * ppu)
      g.strokeStyle = '#c9bfa7'
      g.lineWidth = 0.12 * ppu
      g.beginPath()
      g.moveTo(x, z + (l.d + 0.6) * ppu * 0.5)
      g.quadraticCurveTo(x + (l.w + 0.6) * ppu * 0.5, z, x + (l.w + 0.6) * ppu, z + (l.d + 0.6) * ppu * 0.6)
      g.stroke()
    } else if (l.type === 'parking') {
      g.fillStyle = '#33373e'
      g.fillRect(x, z, (l.w + 0.6) * ppu, (l.d + 0.6) * ppu)
      g.strokeStyle = 'rgba(240,240,240,0.7)'
      g.lineWidth = 0.04 * ppu
      for (let k = 0.3; k < l.w + 0.4; k += 0.32) {
        g.beginPath()
        g.moveTo(x + k * ppu, z + 0.1 * ppu)
        g.lineTo(x + k * ppu, z + 0.55 * ppu)
        g.moveTo(x + k * ppu, z + (l.d + 0.5) * ppu)
        g.lineTo(x + k * ppu, z + (l.d + 0.05) * ppu)
        g.stroke()
      }
    } else if (l.type !== 'house') {
      g.fillStyle = 'rgba(170,175,182,0.85)'
      g.fillRect(x, z, (l.w + 0.6) * ppu, (l.d + 0.6) * ppu)
    } else {
      g.fillStyle = 'rgba(200,190,170,0.5)'
      g.fillRect(x + 0.2 * ppu, z + 0.2 * ppu, (l.w + 0.2) * ppu, (l.d + 0.2) * ppu)
    }
  }
  // hub plazas
  for (const [k, [hx, hz]] of Object.entries(HUBS)) {
    if (k === 'core') continue
    const [x, z] = P(hx, hz)
    g.fillStyle = '#a3a9b0'
    g.beginPath()
    g.arc(x, z, 5.2 * ppu, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = 'rgba(255,255,255,0.18)'
    g.lineWidth = 0.08 * ppu
    for (let r = 1.5; r < 5.2; r += 1.2) {
      g.beginPath()
      g.arc(x, z, r * ppu, 0, Math.PI * 2)
      g.stroke()
    }
  }
  // sidewalks then asphalt
  g.lineCap = 'butt'
  g.strokeStyle = '#b4b9bf'
  for (const s of SEGMENTS) roadPath(g, s, P, ppu, s.w + 1.0)
  const [cx, cz] = P(0, 0)
  g.lineWidth = (RING.outer - RING.inner + 1.0) * ppu
  g.beginPath()
  g.arc(cx, cz, ((RING.outer + RING.inner) / 2) * ppu, 0, Math.PI * 2)
  g.stroke()
  g.strokeStyle = '#2c3038'
  for (const s of SEGMENTS) roadPath(g, s, P, ppu, s.w)
  g.lineWidth = (RING.outer - RING.inner) * ppu
  g.beginPath()
  g.arc(cx, cz, ((RING.outer + RING.inner) / 2) * ppu, 0, Math.PI * 2)
  g.stroke()
  // asphalt grain
  for (let i = 0; i < 9000; i++) {
    const x = (rnd() * 2 - 1) * HX
    const z = (rnd() * 2 - 1) * HZ
    if (!SEGMENTS.some((s) => distToSeg(x, z, s) < s.w / 2) && Math.abs(Math.hypot(x, z) - (RING.inner + RING.outer) / 2) > (RING.outer - RING.inner) / 2) continue
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)'
    const [px, pz] = P(x, z)
    g.fillRect(px, pz, 2, 2)
  }
  // lane markings
  g.setLineDash([0.45 * ppu, 0.45 * ppu])
  g.strokeStyle = 'rgba(245,245,235,0.8)'
  g.lineWidth = 0.07 * ppu
  for (const s of SEGMENTS) roadPath(g, s, P, ppu, 0.07)
  g.beginPath()
  g.arc(cx, cz, ((RING.outer + RING.inner) / 2) * ppu, 0, Math.PI * 2)
  g.stroke()
  g.setLineDash([])
  g.strokeStyle = 'rgba(240,240,230,0.55)'
  for (const s of SEGMENTS) {
    if (s.kind === 'street') continue
    const [ax, az] = s.a
    const [bx, bz] = s.b
    const L = Math.hypot(bx - ax, bz - az)
    const nx = -(bz - az) / L
    const nz = (bx - ax) / L
    for (const side of [-1, 1]) {
      const o = side * (s.w / 2 - 0.12)
      roadPath(g, { ...s, a: [ax + nx * o, az + nz * o], b: [bx + nx * o, bz + nz * o] }, P, ppu, 0.05)
    }
  }
  // crosswalks where radials meet the ring and boulevards
  g.fillStyle = 'rgba(245,245,240,0.85)'
  for (const s of SEGMENTS.filter((x) => x.kind === 'radial')) {
    const [ax, az] = s.a
    const [bx, bz] = s.b
    const L = Math.hypot(bx - ax, bz - az)
    const ux = (bx - ax) / L
    const uz = (bz - az) / L
    for (const t of [0.6, 1.0]) {
      const mx = ax + ux * t
      const mz = az + uz * t
      for (let k = -s.w / 2 + 0.15; k < s.w / 2 - 0.1; k += 0.28) {
        const [px, pz] = P(mx - uz * k, mz + ux * k)
        g.save()
        g.translate(px, pz)
        g.rotate(Math.atan2(uz, ux))
        g.fillRect(-0.25 * ppu, -0.07 * ppu, 0.5 * ppu, 0.14 * ppu)
        g.restore()
      }
    }
  }
  // core plaza
  const pg = g.createRadialGradient(cx, cz, 0, cx, cz, RING.inner * ppu)
  pg.addColorStop(0, '#c9ced4')
  pg.addColorStop(1, '#9aa1a9')
  g.fillStyle = pg
  g.beginPath()
  g.arc(cx, cz, (RING.inner - 0.1) * ppu, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = 'rgba(60,70,85,0.35)'
  g.lineWidth = 0.05 * ppu
  for (let r = 0.8; r < RING.inner; r += 0.55) {
    g.beginPath()
    g.arc(cx, cz, r * ppu, 0, Math.PI * 2)
    g.stroke()
  }
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 16) {
    g.beginPath()
    g.moveTo(cx + Math.cos(a) * 3.6 * ppu, cz + Math.sin(a) * 3.6 * ppu)
    g.lineTo(cx + Math.cos(a) * (RING.inner - 0.1) * ppu, cz + Math.sin(a) * (RING.inner - 0.1) * ppu)
    g.stroke()
  }
  // marina water (west)
  const [wx, wz] = P(-HX, -7)
  g.fillStyle = '#123a5a'
  g.fillRect(wx, wz, 5.5 * ppu, 14 * ppu)
  return tex(key, c, true, false)
}
