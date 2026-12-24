// Capture submission screenshots + an interactive walkthrough video (CDP screencast → ffmpeg).
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { launch, until, wait } from './cdp.mjs'
const base = process.argv[2] ?? 'http://localhost:3000'
// Optional mode: 'video' records only the walkthrough; 'shots' only the screenshots.
const mode = process.argv[3] ?? 'all'
const dir = new URL('../../submission/screenshots/', import.meta.url).pathname
mkdirSync(dir, { recursive: true })
const S = 'window.__thirvive.getState()'
const b = await launch({ width: 1440, height: 900, port: 9335 })
const frames = []
const vdir = '/tmp/thirvive-frames'
// Encode whatever frames exist (also on timeout) so a slow software-GL run still yields a video.
const encode = () => {
  if (!frames.length) return
  execSync(`rm -rf ${vdir} && mkdir -p ${vdir}`)
  frames.forEach((f, i) => writeFileSync(`${vdir}/f${String(i).padStart(4, '0')}.jpg`, Buffer.from(f, 'base64')))
  execSync(`ffmpeg -y -loglevel error -framerate 3 -i ${vdir}/f%04d.jpg -vf "scale=1280:-2,format=yuv420p" -c:v libx264 -r 24 ${dir}../walkthrough.mp4`)
  console.log(`encoded ${frames.length} video frames`)
  frames.length = 0
}
setTimeout(() => { try { encode() } finally { b.close(); process.exit(2) } }, 600000).unref()
const settle = async (ms = 6000) => wait(ms)
try {
  if (mode !== 'video') {
  await b.goto(`${base}/?tour=0`)
  await b.evaluate('localStorage.clear()')
  await b.goto(`${base}/?tour=0`)
  await until(b.evaluate, `!!window.__thirvive && Object.keys(${S}.results).length > 0`, 60000)
  await settle(8000)
  await b.shot(dir + 'desktop-01-cash-world-day1.png')
  await b.evaluate(`${S}.set({ day: 40 })`)
  await settle()
  await b.shot(dir + 'desktop-02-cash-world-day40-pressure.png')
  await b.evaluate(`${S}.select({ kind: 'district', id: 'core' })`)
  await settle(7000)
  await b.shot(dir + 'desktop-03-inspector-cash-core-why.png')
  await b.evaluate(`${S}.select(null)`)
  await b.evaluate(`(() => { const s=${S}; const r=Object.values(s.results).find(x=>x.type==='protect'); s.setScenario('nile-ink',{assumptions:[],ids:r.chosen.selected}); s.set({mode:'simulate'}) })()`)
  await settle()
  await b.shot(dir + 'desktop-04-simulate-ABC-scenario.png')
  await b.evaluate(`${S}.set({mode:'live'})`)
  await b.evaluate(`${S}.openPanel('optimize')`)
  await settle(5000)
  await b.shot(dir + 'desktop-05-thirvive-core-solver.png')
  await b.evaluate(`document.querySelector('[role=dialog] .overflow-y-auto').scrollTop = 1400`)
  await settle(1500)
  await b.shot(dir + 'desktop-06-core-verification-alternatives.png')
  await b.evaluate(`(() => { const s=${S}; const r=Object.values(s.results).find(x=>x.type==='protect'); s.choosePlan(r); s.openPanel('actions') })()`)
  await settle(2500)
  await b.shot(dir + 'desktop-07-action-review-exact-payload.png')
  await b.evaluate(`${S}.openPanel(null)`)
  await b.evaluate(`${S}.navigate('lab')`)
  await settle(9000)
  await b.shot(dir + 'desktop-08-decision-lab-parallel-worlds.png')
  await b.evaluate(`${S}.navigate('hq')`)
  await settle(8000)
  await b.shot(dir + 'desktop-09-ai-headquarters.png')
  await b.evaluate(`document.querySelectorAll('button').forEach(x => { if (x.innerText.includes('Convene AI Board')) x.click() })`)
  await until(b.evaluate, `${S}.transcript.length >= 8`, 60000)
  await settle(5000)
  await b.shot(dir + 'desktop-10-ai-board-convened.png')
  await b.evaluate(`${S}.navigate('city')`)
  await b.evaluate(`${S}.setActive('alex-freight')`)
  await b.evaluate(`${S}.openPanel('outlook')`)
  await settle(5000)
  await b.shot(dir + 'desktop-11-strategic-outlook-36m.png')
  await b.evaluate(`${S}.openPanel('missions')`)
  await settle(5000)
  await b.shot(dir + 'desktop-12-six-missions.png')
  await b.evaluate(`${S}.openPanel(null)`)
  await b.evaluate(`${S}.setActive('nile-ink')`)
  await b.goto(`${base}/?tour=0&lang=ar`)
  await settle(9000)
  await b.shot(dir + 'desktop-13-arabic-rtl.png')
  await b.goto(`${base}/?tour=0&webgl=0`)
  await settle(3000)
  await b.shot(dir + 'desktop-14-webgl-disabled-fallback.png')

  }
  if (mode !== 'shots') {
  // Walkthrough video: screencast frames while scrubbing time, focusing, entering Lab and HQ.
  await b.goto(`${base}/?tour=0&lang=en&quality=low`)
  await until(b.evaluate, `!!window.__thirvive && Object.keys(${S}.results).length > 0`, 60000)
  await settle(6000)
    const grab = async (n, gap = 350) => {
    for (let i = 0; i < n; i++) {
      const r = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 70 })
      frames.push(r.result.data)
      await wait(gap)
    }
  }
  await grab(4)
  for (const d of [8, 16, 24, 32, 36, 38, 40]) {
    await b.evaluate(`${S}.set({ day: ${d} })`)
    await grab(2, 250)
  }
  await b.evaluate(`${S}.select({ kind: 'district', id: 'suppliers' })`)
  await grab(8, 400)
  await b.evaluate(`${S}.select({ kind: 'district', id: 'core' })`)
  await grab(8, 400)
  await b.evaluate(`${S}.select(null); ${S}.openPanel('optimize')`)
  await grab(6, 400)
  await b.evaluate(`${S}.openPanel(null); ${S}.navigate('lab')`)
  await wait(5000)
  await grab(8, 400)
  await b.evaluate(`${S}.navigate('hq')`)
  await wait(5000)
  await b.evaluate(`document.querySelectorAll('button').forEach(x => { if (x.innerText.includes('Convene AI Board')) x.click() })`)
  await grab(16, 500)
  encode()
  }
} finally {
  b.close()
}
console.log('capture done')
