export const M = (egp: number) => Math.round(egp * 100)
export const toEgp = (minor: number) => minor / 100

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + days))
  return t.toISOString().slice(0, 10)
}

/** Day 1 = startDate. */
export const dateOfDay = (startDate: string, day: number) => addDays(startDate, day - 1)

export function dayOfDate(startDate: string, iso: string): number {
  const a = Date.parse(startDate + 'T00:00:00Z')
  const b = Date.parse(iso + 'T00:00:00Z')
  return Math.round((b - a) / 86400000) + 1
}

export const weekOfDay = (day: number) => Math.ceil(day / 7)
