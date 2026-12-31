import { ageOn } from '../lib/body'
import { isValidDate, localDate, parseNum } from '../lib/util'

export function checkBirth(s: string): string | undefined {
  if (!s) return 'Vul je geboortedatum in.'
  if (!isValidDate(s) || s > localDate()) return 'Deze datum klopt niet.'
  const a = ageOn(s)
  return a > 120 ? 'Deze datum klopt niet.' : undefined
}
export function checkHeight(s: string): string | undefined {
  const n = parseNum(s)
  if (n === null) return 'Vul je lengte in.'
  if (Number.isNaN(n) || n < 100 || n > 250) return 'Vul je lengte in centimeter in, tussen 100 en 250.'
}
