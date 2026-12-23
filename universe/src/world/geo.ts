// Geometry builder: walls with world-scaled facade UVs (floors line up across setbacks), roofs, boxes and
// gable roofs, pre-transformed so thousands of building parts merge into a handful of draw calls.
import * as THREE from 'three'

export const BAY = 0.34 * 4
export const FLOOR = 0.27 * 4

export class GeoBuilder {
  pos: number[] = []
  nor: number[] = []
  uv: number[] = []

  private quad(p: THREE.Vector3[], n: THREE.Vector3, uv: [number, number, number, number]) {
    const [u0, v0, u1, v1] = uv
    const uvs = [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ]
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(p[i].x, p[i].y, p[i].z)
      this.nor.push(n.x, n.y, n.z)
      this.uv.push(uvs[i][0], uvs[i][1])
    }
  }

  private xf(x: number, y: number, z: number, cx: number, cz: number, rot: number) {
    const c = Math.cos(rot)
    const s = Math.sin(rot)
    return new THREE.Vector3(cx + x * c + z * s, y, cz - x * s + z * c)
  }
  private nf(x: number, z: number, rot: number) {
    const c = Math.cos(rot)
    const s = Math.sin(rot)
    return new THREE.Vector3(x * c + z * s, 0, -x * s + z * c)
  }

  walls(cx: number, cz: number, w: number, d: number, y0: number, y1: number, rot = 0, uOff = 0, bay = BAY, floor = FLOOR) {
    const hw = w / 2
    const hd = d / 2
    const v0 = y0 / floor
    const v1 = y1 / floor
    const faces: [number, number, number, number, number, number, number][] = [
      [-hw, hd, hw, hd, 0, 1, w],
      [hw, hd, hw, -hd, 1, 0, d],
      [hw, -hd, -hw, -hd, 0, -1, w],
      [-hw, -hd, -hw, hd, -1, 0, d],
    ]
    faces.forEach(([ax, az, bx, bz, nx, nz, len], i) => {
      const p = [this.xf(ax, y0, az, cx, cz, rot), this.xf(bx, y0, bz, cx, cz, rot), this.xf(bx, y1, bz, cx, cz, rot), this.xf(ax, y1, az, cx, cz, rot)]
      const u0 = uOff + i * 0.37
      this.quad(p, this.nf(nx, nz, rot), [u0, v0, u0 + len / bay, v1])
    })
    return this
  }

  roof(cx: number, cz: number, w: number, d: number, y: number, rot = 0) {
    const hw = w / 2
    const hd = d / 2
    const p = [this.xf(-hw, y, hd, cx, cz, rot), this.xf(hw, y, hd, cx, cz, rot), this.xf(hw, y, -hd, cx, cz, rot), this.xf(-hw, y, -hd, cx, cz, rot)]
    this.quad(p, new THREE.Vector3(0, 1, 0), [0, 0, w / 2, d / 2])
    return this
  }

  box(cx: number, cz: number, w: number, d: number, y0: number, y1: number, rot = 0) {
    this.walls(cx, cz, w, d, y0, y1, rot, 0, 1, 1)
    this.roof(cx, cz, w, d, y1, rot)
    return this
  }

  gable(cx: number, cz: number, w: number, d: number, y0: number, rise: number, rot = 0, over = 0.08) {
    const hw = w / 2 + over
    const hd = d / 2 + over
    const top = y0 + rise
    const A = this.xf(-hw, y0, hd, cx, cz, rot)
    const B = this.xf(hw, y0, hd, cx, cz, rot)
    const C = this.xf(hw, top, 0, cx, cz, rot)
    const Dd = this.xf(-hw, top, 0, cx, cz, rot)
    const E = this.xf(hw, y0, -hd, cx, cz, rot)
    const F = this.xf(-hw, y0, -hd, cx, cz, rot)
    const slope = Math.atan2(rise, hd)
    const n1 = this.nf(0, 1, rot).multiplyScalar(Math.sin(slope)).setY(Math.cos(slope))
    const n2 = this.nf(0, -1, rot).multiplyScalar(Math.sin(slope)).setY(Math.cos(slope))
    this.quad([A, B, C, Dd], n1, [0, 0, w * 2, 1])
    this.quad([E, F, Dd, C], n2, [0, 0, w * 2, 1])
    // gable ends (triangles as degenerate quads)
    const G1 = this.xf(-w / 2, y0, d / 2, cx, cz, rot)
    const G2 = this.xf(-w / 2, y0, -d / 2, cx, cz, rot)
    const G3 = this.xf(-w / 2, top, 0, cx, cz, rot)
    this.quad([G1, G2, G3, G3], this.nf(-1, 0, rot), [0, 0, 1, 1])
    const H1 = this.xf(w / 2, y0, -d / 2, cx, cz, rot)
    const H2 = this.xf(w / 2, y0, d / 2, cx, cz, rot)
    const H3 = this.xf(w / 2, top, 0, cx, cz, rot)
    this.quad([H1, H2, H3, H3], this.nf(1, 0, rot), [0, 0, 1, 1])
    return this
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.computeBoundingSphere()
    return g
  }
}
