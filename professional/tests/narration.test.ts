// Arabic narration coverage: every narration string the core emits for the fixture and the five synthetic
// workspaces must localize fully (only codes, technical names and user data labels may stay Latin), keep every
// figure, and leave English untouched.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { DATASETS } from '../src/core/datasets.ts'
import { fixtureToState } from '../src/core/fixture.ts'
import { narrate } from '../src/narrate.ts'
import { narrationCorpus } from './support/narration-corpus.ts'

const corpus = await narrationCorpus()
const fixture = JSON.parse(fs.readFileSync('reference/Financial_Tests/protect_your_cash_fixture.json', 'utf8'))

// Strings stored in the business state are user data (labels, counterparties, policy text) and stay as entered.
const dataLabels = new Set<string>()
const walk = (v: unknown) => {
  if (typeof v === 'string') {
    if (v.length >= 3 && /[A-Z ]/.test(v)) dataLabels.add(v)
  } else if (Array.isArray(v)) v.forEach(walk)
  else if (v && typeof v === 'object') Object.values(v).forEach(walk)
}
;[fixtureToState(fixture), ...DATASETS.map((d) => d.build())].forEach(walk)
const LABELS = [...dataLabels].sort((a, b) => b.length - a.length)
const TECH = /HiGHS|MILP|WebAssembly|THIRVIVE|CORE|mip_rel_gap|mip_abs_gap|C\(t\)|no-good cut|\bn, g\b|\b[A-Z][A-Za-z0-9]*(?:[-+][A-Z0-9]+)*\b/g

function residualEnglish(out: string): string[] {
  let r = out
  for (const l of LABELS) r = r.split(l).join(' ')
  return r.replace(TECH, ' ').match(/[A-Za-z]{2,}/g) ?? []
}

const toAscii = (s: string) => s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٬/g, ',').replace(/٫/g, '.')
const numbers = (s: string) =>
  (toAscii(s).replace(/\bD(\d+)\b/g, ' $1 ').replace(/\b[A-Z][\w-]*\d[\w-]*\b/g, ' ').match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => String(Number(n.replace(/,/g, '')))).sort()

test('narration corpus is non-trivial (fixture + five workspaces)', () => {
  assert.ok(corpus.size >= 150, `corpus has ${corpus.size} strings`)
})

test('every core narration string localizes to Arabic (only codes, technical names and data labels stay Latin)', () => {
  const misses: string[] = []
  for (const [s, src] of corpus) {
    const res = residualEnglish(narrate(s, 'ar'))
    if (res.length) misses.push(`${src}: ${res.join(' ')} ← ${s}`)
  }
  assert.deepEqual(misses, [], `${misses.length}/${corpus.size} strings still contain English:\n${misses.slice(0, 40).join('\n')}`)
})

test('localization keeps every figure (money, days, weeks, counts, percentages)', () => {
  const bad: string[] = []
  for (const [s, src] of corpus) {
    if (/\d{4}-\d{2}-\d{2}/.test(s)) continue // dates are reformatted (day and month) by the date formatter
    const a = numbers(s)
    const b = numbers(narrate(s, 'ar'))
    if (a.join('|') !== b.join('|')) bad.push(`${src}: ${a.join(',')} ≠ ${b.join(',')} ← ${s}`)
  }
  assert.deepEqual(bad, [], bad.slice(0, 20).join('\n'))
})

test('fixture narration reads correctly in Arabic and English is unchanged', () => {
  const s = 'Safety Path falls to −EGP 35,000 on D40 (week 6): projected cash is negative.'
  assert.equal(narrate(s, 'en'), s)
  assert.equal(narrate(s, 'ar'), 'ينخفض مسار الأمان إلى −٣٥٬٠٠٠ ج.م في اليوم ٤٠ (الأسبوع ٦): النقد المتوقع سالب.')
  assert.equal(narrate('PARTIAL — TARGET UNMET (diagnostic best)', 'ar'), 'جزئي — الهدف غير محقق (أفضل خطة تشخيصية)')
  assert.match(narrate('Best diagnostic plan: A + B + C → low EGP 20,000 on D40, economic cost EGP 1,100.', 'ar'), /^أفضل خطة تشخيصية: A \+ B \+ C ← أدنى رصيد ٢٠٬٠٠٠ ج\.م في اليوم ٤٠، والتكلفة الاقتصادية ١٬١٠٠ ج\.م\.$/)
  // Unknown text stays English rather than being half-translated.
  assert.equal(narrate('Customer A receivable', 'ar'), 'Customer A receivable')
})

test('UI dictionary entries are Arabic (no untranslated or empty values)', async () => {
  const { UI_AR } = await import('../src/i18n-ui.ts')
  const bad = Object.entries(UI_AR).filter(([k, v]) => !v || (!/[\u0600-\u06FF]/.test(v) && k !== 'MCP'))
  assert.deepEqual(bad, [])
  assert.ok(Object.keys(UI_AR).length >= 300)
})
