import { Box, Languages, List, Menu, Volume2, VolumeX } from 'lucide-react'
import { useActive } from '../../state/derived'
import { useStore, type Mode } from '../../state/store'
import { IconBtn, useT } from '../kit'
import { Logo } from './Logo'

export function TopBar({ mobile }: { mobile: boolean }) {
  const { t, lang } = useT()
  const b = useActive()
  const businesses = useStore((s) => s.businesses)
  const mode = useStore((s) => s.mode)
  const set = useStore((s) => s.set)
  const setActive = useStore((s) => s.setActive)
  const sound = useStore((s) => s.sound)
  const view = useStore((s) => s.view)
  const scene = useStore((s) => s.scene)
  const hist = useStore((s) => s.history[b.id])
  const modes: { id: Mode; label: string }[] = [
    { id: 'live', label: t('live') },
    { id: 'simulate', label: t('simulate') },
    { id: 'replay', label: t('replay') },
  ]
  return (
    <header className="relative z-30 flex h-[56px] shrink-0 items-center gap-2 border-b border-line-soft bg-[#050d20]/95 px-3 md:gap-3 md:px-5">
      {mobile && (
        <button aria-label="Menu" onClick={() => set({ panel: 'workspace' })} className="me-1">
          <Logo size={24} />
        </button>
      )}
      <div className="flex min-w-0 items-center gap-2">
        <span className="hidden h-2.5 w-2.5 shrink-0 rounded-full bg-safe shadow-[0_0_10px_#35CDA2] sm:block" />
        <label className="sr-only" htmlFor="biz">
          {t('business')}
        </label>
        <select id="biz" value={b.id} onChange={(e) => setActive(e.target.value)} className="max-w-[150px] truncate rounded-lg border border-transparent bg-transparent py-1 text-[15px] font-semibold text-white hover:border-line focus:border-cyan md:max-w-[260px] md:text-[17px]">
          {businesses.map((x) => (
            <option key={x.id} value={x.id} className="bg-navy text-[13px]">
              {lang === 'ar' ? x.nameAr : x.name}
            </option>
          ))}
        </select>
        {!mobile && <span className="truncate text-[11.5px] text-muted">{lang === 'ar' ? b.industryAr : b.industry}</span>}
      </div>
      {scene === 'city' && (
        <div role="radiogroup" aria-label="World mode" className="ms-auto flex rounded-[10px] border border-line bg-[#07132e] p-0.5 md:ms-4">
          {modes.map((m) => (
            <button
              key={m.id}
              role="radio"
              aria-checked={mode === m.id}
              disabled={m.id === 'replay' && !hist?.length}
              title={m.id === 'replay' && !hist?.length ? 'No earlier versions yet — change data to create history' : undefined}
              onClick={() => set({ mode: m.id, replayIndex: 0 })}
              className={`rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition md:px-5 md:text-[13.5px] ${mode === m.id ? 'bg-gradient-to-b from-[#2358d8] to-[#1a43ab] text-white shadow-[0_0_14px_#2f7bff88,inset_0_0_0_1px_#3d6fe8]' : 'text-[#cfdcff] hover:text-white disabled:opacity-40'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}
      <div className="ms-auto flex items-center gap-1.5">
        {!mobile && (
          <IconBtn label={view === '3d' ? t('viewList') : t('view3d')} onClick={() => set({ view: view === '3d' ? 'list' : '3d' })}>
            {view === '3d' ? <List size={16} /> : <Box size={16} />}
          </IconBtn>
        )}
        <IconBtn label={`${t('language')}: ${lang === 'en' ? 'العربية' : 'English'}`} onClick={() => set({ lang: lang === 'en' ? 'ar' : 'en' })}>
          <span className="flex items-center gap-0.5 text-[11px] font-bold">
            <Languages size={14} />
            {lang === 'en' ? 'ع' : 'EN'}
          </span>
        </IconBtn>
        {!mobile && (
          <IconBtn label={`${t('sound')}: ${sound}`} onClick={() => set({ sound: sound === 'off' ? 'key' : sound === 'key' ? 'interactive' : 'off' })} active={sound !== 'off'}>
            {sound === 'off' ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </IconBtn>
        )}
        {!mobile && (
          <div className="ms-2 flex items-center gap-2.5 border-s border-line ps-3">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#173a7a] text-[12px] font-bold text-white ring-1 ring-blue/60">{b.owner.slice(0, 2).toUpperCase()}</span>
            <div className="hidden leading-tight xl:block">
              <div className="text-[12.5px] font-semibold text-white">{t('owner')}</div>
              <div className="text-[10.5px] text-muted">Solo · {t('synthetic')}</div>
            </div>
          </div>
        )}
        {mobile && (
          <IconBtn label={t('more')} onClick={() => set({ panel: 'workspace' })}>
            <Menu size={16} />
          </IconBtn>
        )}
      </div>
    </header>
  )
}
