import * as THREE from 'three'

export function chartCanvas(w = 1024, h = 512) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return { c, t }
}

/** Draw a real cash path (minor units) onto a screen texture. */
export function drawChart(c: HTMLCanvasElement, opts: { title: string; sub?: string; series: { values: number[]; color: string; dash?: boolean }[]; reserve?: number; marker?: number; theme?: 'dark' | 'light' }) {
  const g = c.getContext('2d')!
  const W = c.width
  const H = c.height
  const dark = opts.theme !== 'light'
  const bg = g.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, dark ? '#071a33' : '#0b2347')
  bg.addColorStop(1, dark ? '#030c1c' : '#06142c')
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  g.strokeStyle = 'rgba(101,221,230,0.35)'
  g.lineWidth = 3
  g.strokeRect(6, 6, W - 12, H - 12)
  g.fillStyle = '#eaf5ff'
  g.font = `600 ${Math.round(H * 0.075)}px Inter, sans-serif`
  g.fillText(opts.title, 34, H * 0.13)
  if (opts.sub) {
    g.fillStyle = '#8ea7c8'
    g.font = `500 ${Math.round(H * 0.045)}px Inter, sans-serif`
    g.fillText(opts.sub, 34, H * 0.2)
  }
  const all = opts.series.flatMap((s) => s.values).concat(opts.reserve ?? 0, 0)
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const x0 = 34
  const x1 = W - 34
  const y0 = H * 0.27
  const y1 = H - 40
  const Y = (v: number) => y1 - ((v - lo) / (hi - lo || 1)) * (y1 - y0)
  g.strokeStyle = 'rgba(120,150,200,0.15)'
  g.lineWidth = 1
  for (let i = 0; i <= 4; i++) {
    const y = y0 + ((y1 - y0) * i) / 4
    g.beginPath()
    g.moveTo(x0, y)
    g.lineTo(x1, y)
    g.stroke()
  }
  if (lo < 0) {
    g.fillStyle = 'rgba(239,105,105,0.12)'
    g.fillRect(x0, Y(0), x1 - x0, y1 - Y(0))
  }
  if (opts.reserve !== undefined) {
    g.setLineDash([12, 8])
    g.strokeStyle = '#E8B75A'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(x0, Y(opts.reserve))
    g.lineTo(x1, Y(opts.reserve))
    g.stroke()
    g.setLineDash([])
  }
  for (const s of opts.series) {
    const n = s.values.length
    g.strokeStyle = s.color
    g.lineWidth = 5
    g.setLineDash(s.dash ? [14, 10] : [])
    g.shadowColor = s.color
    g.shadowBlur = s.dash ? 0 : 14
    g.beginPath()
    s.values.forEach((v, i) => {
      const x = x0 + ((x1 - x0) * i) / Math.max(1, n - 1)
      if (i === 0) g.moveTo(x, Y(v))
      else g.lineTo(x, Y(v))
    })
    g.stroke()
    g.shadowBlur = 0
    g.setLineDash([])
  }
  if (opts.marker !== undefined && opts.series[0]) {
    const n = opts.series[0].values.length
    const x = x0 + ((x1 - x0) * opts.marker) / Math.max(1, n - 1)
    g.strokeStyle = '#65DDE6'
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(x, y0)
    g.lineTo(x, y1)
    g.stroke()
  }
}
