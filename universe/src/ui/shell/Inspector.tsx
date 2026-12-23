import { ArrowLeft, GitBranch, Sparkles } from 'lucide-react'
import { useMemo } from 'react'
import { chainReaction, explainDay } from '../../core/explain'
import { dateOfDay } from '../../core/money'
import { districtOfEvent, districtOfIntervention, useWorld } from '../../state/derived'
import { useStore, type DistrictId } from '../../state/store'
import { DISTRICT_KEY } from '../../world/CityScene'
import { egp, shortDate } from '../format'
import type { Key } from '../i18n'
import { CertChip, CloseBtn, LevelChip, Note, Pill, Section, useT } from '../kit'

const LEVER_DISTRICT: Partial<Record<DistrictId, string[]>> = {}
void LEVER_DISTRICT

function Q({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-line/70 pt-3">
      <div className="mb-1.5 flex items-center gap-2">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-blue/25 text-[10.5px] font-bold text-cyan">{n}</span>
        <h4 className="text-[12.5px] font-semibold text-white">{title}</h4>
      </div>
      <div className="space-y-1.5 text-[12px] leading-relaxed text-[#cfdcf0]">{children}</div>
    </div>
  )
}

export function Inspector() {
  const { t, lang } = useT()
  const sel = useStore((s) => s.selection)
  const select = useStore((s) => s.select)
  const navigate = useStore((s) => s.navigate)
  const openPanel = useStore((s) => s.openPanel)
  const setScenario = useStore((s) => s.setScenario)
  const set = useStore((s) => s.set)
  const day = useStore((s) => s.day)
  const { world, s, ids, b } = useWorld()
  const scen = useStore((st) => st.scenario[b.id])
  const evMap = useMemo(() => new Map(b.evidence.map((e) => [e.id, e])), [b])
  const why = useMemo(() => explainDay(s, ids, day), [s, ids, day])
  if (!sel) return null
  const addToScenario = (id: string) => {
    const cur = scen ?? { assumptions: [], ids: [] }
    setScenario(b.id, { ...cur, ids: cur.ids.includes(id) ? cur.ids : [...cur.ids, id] })
    set({ mode: 'simulate' })
  }
  let body: React.ReactNode = null
  let title = ''
  if (sel.kind === 'event') {
    const e = s.events.find((x) => x.id === sel.id || x.economicId === sel.id)
    const iv = s.interventions.find((x) => x.id === sel.id)
    const cr = e ? chainReaction(s, e.id, ids) : null
    title = e?.label ?? iv?.label ?? sel.id
    body = e ? (
      <>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="num text-xl font-bold" style={{ color: e.amountMinor > 0 ? '#5ff0c0' : '#ff9c8a' }}>
            {egp(e.amountMinor, lang, { sign: true })}
          </span>
          <CertChip c={e.certainty} />
          {e.mandatory && <Pill color="#E8B75A">mandatory</Pill>}
        </div>
        <Q n={1} title={t('whatHappening')}>
          <p>
            {e.amountMinor > 0 ? (lang === 'ar' ? 'تدفق داخل' : 'Inflow') : lang === 'ar' ? 'تدفق خارج' : 'Outflow'} · {t('day')} {e.day} ({shortDate(dateOfDay(s.startDate, e.day), lang)}) · {e.counterparty ?? e.label}. ID <code className="font-mono text-cyan">{e.id}</code> (economic {e.economicId}).
          </p>
        </Q>
        <Q n={2} title={t('whyHappening')}>
          <p>Source: {e.source.type} {e.source.id}. {e.certainty === 'actual' ? 'Verified settlement — part of actual cash.' : e.certainty === 'confirmed' ? 'Confirmed future commitment.' : e.certainty === 'expected' ? 'Expected — not contracted; excluded from the Safety path.' : 'Conditional/hypothetical — excluded until confirmed.'}</p>
        </Q>
        <Q n={3} title={t('impact')}>
          <p>
            Cash after this day: <b className="num text-white">{egp(world.ev.path[e.day - 1], lang)}</b> vs reserve {egp(s.policy.reserveMinor, lang)}.
          </p>
          {cr && (
            <div className="rounded-lg bg-navy/60 p-2.5">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-white">
                <GitBranch size={13} /> {t('chainReaction')}: {cr.scenario}
              </div>
              <div>
                Δ lowest cash <b className="num">{egp(cr.deltaMin, lang, { sign: true })}</b> · {cr.affectedDays.length} days affected · first breach D{cr.breachFrom ?? '—'} → D{cr.breachTo ?? '—'}
              </div>
              {cr.obligationsAtRisk.length > 0 && <div className="text-pressure">Obligations newly below reserve: {cr.obligationsAtRisk.map((o) => o.id).join(', ')}</div>}
              <div className="mt-1 text-[10.5px] text-faint">Exact model delta (accounting trace), not a causal claim.</div>
            </div>
          )}
        </Q>
        <Q n={4} title={t('whatCanDo')}>
          {s.interventions.filter((i) => i.sourceIds.includes(e.economicId)).length ? (
            s.interventions
              .filter((i) => i.sourceIds.includes(e.economicId))
              .map((i) => (
                <div key={i.id} className="flex items-center justify-between gap-2 rounded-lg bg-navy/50 px-2.5 py-1.5">
                  <span>
                    <b className="text-white">{i.code}</b> {i.label} <span className="text-faint">· {i.reason}</span>
                  </span>
                  {i.eligibility === 'eligible' ? (
                    <button className="btn btn-ghost !py-1" onClick={() => addToScenario(i.id)}>
                      {t('simulateBtn')}
                    </button>
                  ) : (
                    <Pill color="#9B8CFF" dashed>
                      {i.eligibility}
                    </Pill>
                  )}
                </div>
              ))
          ) : (
            <p>{e.mandatory ? 'Mandatory obligation — fixed. Protect it by changing other eligible items.' : 'No eligible lever is recorded for this item; nothing is assumed.'}</p>
          )}
        </Q>
        <Q n={5} title={t('supportingEvidence')}>
          {e.evidenceIds.length ? e.evidenceIds.map((id) => <div key={id}>{evMap.get(id) ? `${evMap.get(id)!.label} · ${evMap.get(id)!.tier} · ${evMap.get(id)!.source}` : `${id} — missing`}</div>) : <p className="text-watch">No evidence attached — treated as unconfirmed.</p>}
        </Q>
      </>
    ) : iv ? (
      <Note>
        Conditional intervention {iv.code}: {iv.reason}. Effects:{' '}
        {iv.effects.map((x) => `D${x.day} ${egp(x.amountMinor, lang, { sign: true, compact: true })}`).join(', ')}
      </Note>
    ) : (
      <Note tone="warn">Event not in the current snapshot.</Note>
    )
  } else {
    const id = sel.id
    const d = world.districts[id]
    title = t(DISTRICT_KEY[id])
    const evs = id === 'core' ? [] : d.events
    const ivs = s.interventions.filter((i) => districtOfIntervention(i) === id || (id === 'customers' && i.lever === 'accelerate'))
    const evidence = [...new Set(evs.flatMap((e) => e.evidenceIds).concat(ivs.flatMap((i) => i.evidenceIds)))]
    if (id === 'hq' || id === 'lab') {
      body = (
        <div className="space-y-3 text-[12.5px] text-[#cfdcf0]">
          <p>{id === 'hq' ? 'Six AI specialists share one authorized tool registry over the canonical financial model. Enter to brief them, convene the AI Board and challenge assumptions.' : 'Compare parallel financial worlds — baseline vs recommended, stress and alternative strategies — on the same snapshot, day and camera.'}</p>
          <button className="btn btn-primary w-full" onClick={() => navigate(id)}>
            {t('enter')} {t(DISTRICT_KEY[id])}
          </button>
        </div>
      )
    } else if (id === 'core') {
      body = (
        <>
          <div className="flex items-center gap-2">
            <span className="num text-2xl font-bold text-white">{egp(world.cash, lang)}</span>
            <LevelChip level={world.level} />
          </div>
          <Q n={1} title={t('whatHappening')}>
            <p>
              Closing cash on day {day}. Headroom over reserve: <b className="num">{egp(world.cash - world.reserve, lang, { sign: true })}</b>.
            </p>
          </Q>
          <Q n={2} title={t('whyHappening')}>
            <div className="num flex justify-between">
              <span>{t('opening')}</span>
              <span>{egp(why.opening, lang)}</span>
            </div>
            {why.byKind.map((k) => (
              <div key={k.kind} className="num flex justify-between">
                <span className="text-muted">{k.kind}</span>
                <span style={{ color: k.amountMinor < 0 ? '#ff9c8a' : '#5ff0c0' }}>{egp(k.amountMinor, lang, { sign: true })}</span>
              </div>
            ))}
            {ids.length > 0 && <div className="text-[11px] text-pressure">+ scenario interventions {ids.length}</div>}
            <div className="num flex justify-between border-t border-line pt-1 font-semibold text-white">
              <span>{t('closing')}</span>
              <span>{egp(why.closing, lang)}</span>
            </div>
            <div className={`text-[11px] ${why.reconciles ? 'text-safe' : 'text-critical'}`}>{why.reconciles ? '✓ opening + movements reconcile exactly' : 'Does not reconcile'}</div>
          </Q>
          <Q n={3} title={t('impact')}>
            <p>
              13-week low {egp(world.ev.minMinor, lang)} on day {world.ev.minDay}. {world.ev.firstBreachDay ? `First reserve breach day ${world.ev.firstBreachDay}.` : 'Reserve holds.'}
            </p>
          </Q>
          <Q n={4} title={t('whatCanDo')}>
            <button className="btn btn-primary w-full" onClick={() => openPanel('optimize')}>
              <Sparkles size={14} /> {t('openCore')}
            </button>
          </Q>
          <Q n={5} title={t('supportingEvidence')}>
            {why.assumptions.map((a) => (
              <div key={a}>• {a}</div>
            ))}
          </Q>
        </>
      )
    } else {
      const inflow = evs.filter((e) => e.amountMinor > 0).reduce((a, e) => a + e.amountMinor, 0)
      const outflow = evs.filter((e) => e.amountMinor < 0).reduce((a, e) => a + e.amountMinor, 0)
      body = (
        <>
          <div className="flex items-center gap-2">
            <LevelChip level={d.level} />
            {d.uncertain > 0 && (
              <Pill color="#9fb3cf" dashed>
                {egp(d.uncertain, lang, { compact: true })} uncertain
              </Pill>
            )}
          </div>
          <Q n={1} title={t('whatHappening')}>
            <p>
              Next 6 weeks from day {day}: {t('inflows')} <b className="num text-safe">{egp(inflow, lang)}</b>, {t('outflows')} <b className="num text-pressure">{egp(outflow, lang)}</b> across {evs.length} dated events.
              {id === 'recovery' && ` ${egp(d.amountMinor, lang)} documented or overdue revenue.`}
              {id === 'funding' && ` ${d.count} facility record(s).`}
            </p>
          </Q>
          <Q n={2} title={t('whyHappening')}>
            {evs.length === 0 && <p className="text-muted">No dated events in this window.</p>}
            {evs.slice(0, 6).map((e) => (
              <button key={e.id} onClick={() => select({ kind: 'event', id: e.id })} className="flex w-full items-center justify-between gap-2 rounded px-1 py-0.5 text-start hover:bg-raised/40">
                <span className="truncate">
                  D{e.day} · {e.label} {e.mandatory && <span className="text-watch">· mandatory</span>}
                </span>
                <span className="num shrink-0" style={{ color: e.amountMinor < 0 ? '#ff9c8a' : '#5ff0c0' }}>
                  {egp(e.amountMinor, lang, { compact: true, sign: true })}
                </span>
              </button>
            ))}
            {id === 'customers' && s.issues.filter((i) => i.id.startsWith('OVD:') || i.id.startsWith('DSP:')).map((i) => <div key={i.id} className="text-watch">⚠ {i.message}</div>)}
          </Q>
          <Q n={3} title={t('impact')}>
            <p>
              Lowest cash on this district's payment days:{' '}
              <b className="num">{evs.filter((e) => e.amountMinor < 0).length ? egp(Math.min(...evs.filter((e) => e.amountMinor < 0).map((e) => world.ev.path[e.day - 1])), lang) : '—'}</b>. {d.atRisk ? `${d.atRisk} item(s) fall below reserve.` : ''}
            </p>
          </Q>
          <Q n={4} title={t('whatCanDo')}>
            {ivs.length === 0 && <p className="text-muted">No interventions discovered from data for this district.</p>}
            {ivs.slice(0, 6).map((i) => (
              <div key={i.id} className="flex items-center justify-between gap-2 rounded-lg bg-navy/50 px-2.5 py-1.5">
                <span className="min-w-0">
                  <b className="text-white">{i.code}</b> {i.label}
                  <span className="block truncate text-[10.5px] text-faint">{i.reason}</span>
                </span>
                {i.eligibility === 'eligible' && !i.requiredGroup ? (
                  <button className="btn btn-ghost !py-1" onClick={() => addToScenario(i.id)}>
                    {t('simulateBtn')}
                  </button>
                ) : (
                  <Pill color="#9B8CFF" dashed>
                    {i.eligibility}
                  </Pill>
                )}
              </div>
            ))}
          </Q>
          <Q n={5} title={t('supportingEvidence')}>
            {evidence.length === 0 && <p className="text-watch">No evidence on record.</p>}
            {evidence.slice(0, 6).map((id) => {
              const x = evMap.get(id)
              return <div key={id}>{x ? `${x.label} · ${x.tier} · ${x.source}` : `${id} — missing`}</div>
            })}
          </Q>
        </>
      )
    }
  }
  return (
    <section className="glass-strong animate-rise flex max-h-full flex-col rounded-xl" aria-label="Inspector">
      <header className="flex items-center gap-2 border-b border-line px-4 py-3">
        {sel.kind === 'event' && (
          <button aria-label={t('back')} onClick={() => select({ kind: 'district', id: (() => { const e = s.events.find((x) => x.id === sel.id); return e ? districtOfEvent(e) : 'core' })() })} className="text-muted hover:text-white">
            <ArrowLeft size={16} className="rtl:rotate-180" />
          </button>
        )}
        <h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold text-white">{title}</h2>
        <CloseBtn onClick={() => select(null)} />
      </header>
      <div className="space-y-3 overflow-y-auto px-4 py-3">{body}</div>
    </section>
  )
}

export const TKEY: Record<string, Key> = {}
