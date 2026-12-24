// Mobile 390x844 checks: no horizontal overflow, mobile nav, panels as full-width sheets, RTL.
import { launch, until } from './cdp.mjs'
const base = process.argv[2] ?? 'http://localhost:3000'
const out = []
const ok = (id, c, d = '') => (out.push(!!c), console.log(`${c ? 'PASS' : 'FAIL'} ${id} ${d}`))
const b = await launch({ width: 390, height: 844, port: 9334 })
setTimeout(() => (b.close(), process.exit(2)), 200000).unref()
try {
  await b.goto(`${base}/?tour=0&quality=low`)
  await until(b.evaluate, `!!window.__thirvive && document.querySelector('nav[aria-label="Primary mobile"]')`, 30000)
  ok('MOB.no.horizontal.overflow', await b.evaluate(`document.documentElement.scrollWidth <= window.innerWidth`), await b.evaluate(`document.documentElement.scrollWidth + ' <= ' + window.innerWidth`))
  ok('MOB.bottom.nav', await b.evaluate(`!!document.querySelector('nav[aria-label="Primary mobile"]') && getComputedStyle(document.querySelector('nav[aria-label="Primary"]')).display === 'none'`))
  ok('MOB.not.scaled', await b.evaluate(`(() => { const els=[document.body, document.getElementById('root'), document.getElementById('root').firstElementChild, document.querySelector('main')]; return els.every(e => !e || getComputedStyle(e).transform === 'none' || getComputedStyle(e).transform === '') })()`), 'root/layout containers carry no transform — layout is responsive, not a scaled desktop')
  await b.goto(`${base}/optimize?tour=0&quality=low`)
  await until(b.evaluate, `!!document.querySelector('[role=dialog]')`, 20000)
  ok('MOB.panel.full.width', await b.evaluate(`(() => { const d=document.querySelector('[role=dialog] > div[tabindex]'); return d && Math.round(d.getBoundingClientRect().width) === window.innerWidth })()`))
  await b.goto(`${base}/?tour=0&quality=low&lang=ar`)
  await until(b.evaluate, `document.documentElement.dir === 'rtl'`, 20000)
  ok('MOB.rtl.arabic', await b.evaluate(`document.documentElement.dir === 'rtl' && document.body.innerText.includes('النقد الآن')`))
  ok('MOB.keyboard.focusable', await b.evaluate(`document.querySelectorAll('button, select, input, a[href]').length > 10`))
  await b.shot('/tmp/mobile-e2e.png')
} finally {
  b.close()
}
console.log(`\nMOBILE: ${out.filter(Boolean).length}/${out.length} passed`)
process.exit(out.every(Boolean) ? 0 : 1)
