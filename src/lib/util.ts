export const uid = (): string =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

export const nowIso = () => new Date().toISOString()

/** Lokale datum als YYYY-MM-DD */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const parseDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  return localDate(parseDate(s)) === s
}

const cache = new Map<string, Intl.NumberFormat>()
export function num(x: number, max = 1, min = 0): string {
  const k = `${max}|${min}`
  let f = cache.get(k)
  if (!f) cache.set(k, (f = new Intl.NumberFormat('nl-BE', { maximumFractionDigits: max, minimumFractionDigits: min })))
  return f.format(Math.abs(x) < 1e-9 ? 0 : x)
}
/** Getal met expliciet teken; echt minteken voor leesbaarheid */
export function signed(x: number, max = 1): string {
  const r = Number(x.toFixed(max))
  if (r === 0) return '±0'
  return `${r > 0 ? '+' : '−'}${num(Math.abs(r), max)}`
}

/** Aanvaardt zowel komma als punt (Belgisch toetsenbord op iPhone). null = leeg, NaN = ongeldig */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(',', '.')
  if (t === '') return null
  return /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? Number(t) : NaN
}

const df = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('nl-BE', o)
const F = {
  short: df({ day: 'numeric', month: 'short' }),
  medium: df({ day: 'numeric', month: 'short', year: 'numeric' }),
  long: df({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  time: df({ hour: '2-digit', minute: '2-digit' }),
}
const toD = (d: string | Date) => (d instanceof Date ? d : d.length === 10 ? parseDate(d) : new Date(d))
export const fmtShort = (d: string | Date) => F.short.format(toD(d))
export const fmtDate = (d: string | Date) => F.medium.format(toD(d))
export const fmtLong = (d: string | Date) => F.long.format(toD(d))
export const fmtTime = (d: string | Date) => F.time.format(toD(d))

export function fmtDuration(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60000))
  const h = Math.floor(min / 60)
  return h ? `${h} u ${String(min % 60).padStart(2, '0')} min` : `${min} min`
}
export const daysBetween = (a: Date, b: Date) =>
  Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000)

export function relDay(d: string | Date, now = new Date()): string {
  const n = daysBetween(toD(d), now)
  if (n === 0) return 'vandaag'
  if (n === 1) return 'gisteren'
  if (n > 1 && n < 7) return `${n} dagen geleden`
  return fmtDate(d)
}
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
