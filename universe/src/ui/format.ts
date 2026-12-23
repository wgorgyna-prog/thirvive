import type { Lang } from './i18n'

export function egp(minor: number | null | undefined, lang: Lang = 'en', opts: { sign?: boolean; compact?: boolean } = {}): string {
  if (minor === null || minor === undefined || !isFinite(minor)) return lang === 'ar' ? 'غير معروف' : 'Unknown'
  const v = minor / 100
  const abs = Math.abs(v)
  let s: string
  if (opts.compact && abs >= 1_000_000) s = (abs / 1_000_000).toLocaleString('en-US', { maximumFractionDigits: 2 }) + 'M'
  else if (opts.compact && abs >= 10_000) s = (abs / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 }) + 'K'
  else s = abs.toLocaleString('en-US', { maximumFractionDigits: abs < 100 ? 2 : 0 })
  const sign = v < 0 ? '−' : opts.sign && v > 0 ? '+' : ''
  return lang === 'ar' ? `${sign}${s} ج.م` : `${sign}EGP ${s}`
}

export const k = (minor: number) => egp(minor, 'en', { compact: true })

export function shortDate(iso: string, lang: Lang = 'en') {
  const d = new Date(iso + 'T00:00:00Z')
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export function monthLabel(key: string, lang: Lang = 'en') {
  const d = new Date(key + '-01T00:00:00Z')
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' })
}

export type Level = 'safe' | 'watch' | 'pressure' | 'critical'
export const LEVEL_COLOR: Record<Level, string> = { safe: '#35CDA2', watch: '#E8B75A', pressure: '#F08B46', critical: '#EF6969' }

export function levelOf(cash: number, reserve: number): Level {
  if (cash < 0) return 'critical'
  if (cash < reserve) return 'pressure'
  if (cash < reserve * 1.5) return 'watch'
  return 'safe'
}
