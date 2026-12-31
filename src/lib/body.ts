import type { Measurement } from '../db/types'
import { BMI_TABLE, BODY_FAT_MIN_AGE, BODY_FAT_TABLE, ESSENTIAL_FAT, WAIST, type RefSex, type Tone } from '../data/references'
import { parseDate } from './util'

export const fatMass = (kg: number, pct: number) => (kg * pct) / 100
export const leanMass = (kg: number, pct: number) => kg - fatMass(kg, pct)
export const bmi = (kg: number, cm: number) => kg / ((cm / 100) * (cm / 100))

export function ageOn(birth: string, on = new Date()): number {
  const b = parseDate(birth)
  let a = on.getFullYear() - b.getFullYear()
  if (on.getMonth() < b.getMonth() || (on.getMonth() === b.getMonth() && on.getDate() < b.getDate())) a--
  return a
}

export interface Rating { label: string; tone: Tone; detail: string }

/** Vijf categorieën op basis van percentielen; zie data/references.ts voor de bron. */
export function rateBodyFat(pct: number, sex: RefSex, age: number): (Rating & { level: number; bounds: number[] }) | null {
  if (age < BODY_FAT_MIN_AGE) return null
  const row = BODY_FAT_TABLE[sex].find((r) => age <= r[0])!
  const [, p90, p80, p60, p40] = row
  const bounds = [p90, p80, p60, p40]
  if (pct < ESSENTIAL_FAT[sex])
    return { label: 'Zeer laag', tone: 'warn', level: 5, bounds, detail: 'Onder de hoeveelheid vet die je lichaam nodig heeft. Lager is hier niet beter.' }
  if (pct <= p90) return { label: 'Uitstekend', tone: 'good', level: 5, bounds, detail: 'Lager dan bij minstens 90 % van je referentiegroep.' }
  if (pct <= p80) return { label: 'Zeer goed', tone: 'good', level: 4, bounds, detail: 'Lager dan bij minstens 80 % van je referentiegroep.' }
  if (pct <= p60) return { label: 'Goed', tone: 'good', level: 3, bounds, detail: 'Lager dan bij minstens 60 % van je referentiegroep.' }
  if (pct <= p40) return { label: 'Gemiddeld', tone: 'ok', level: 2, bounds, detail: 'Rond het midden van je referentiegroep.' }
  return { label: 'Onvoldoende', tone: 'bad', level: 1, bounds, detail: 'Hoger dan bij minstens 60 % van je referentiegroep.' }
}

export function rateBmi(v: number, age: number | null): Rating | null {
  if (age !== null && age < 18) return null
  const c = BMI_TABLE.find((r) => v < r.below)!
  return { label: c.label, tone: c.tone, detail: 'Houdt geen rekening met de verhouding tussen spier- en vetmassa.' }
}

export function rateWaist(cm: number, sex: RefSex): Rating {
  const [a, b] = WAIST[sex]
  if (cm < a) return { label: 'Goed', tone: 'good', detail: `Onder de grens van ${a} cm.` }
  if (cm < b) return { label: 'Verhoogd', tone: 'warn', detail: `Tussen ${a} en ${b} cm: verhoogd gezondheidsrisico.` }
  return { label: 'Sterk verhoogd', tone: 'bad', detail: `Vanaf ${b} cm: sterk verhoogd gezondheidsrisico.` }
}

export type MetricKey = 'weight' | 'fatPct' | 'fatMass' | 'leanMass' | 'waist'
export const METRICS: Record<MetricKey, { label: string; unit: string; diffUnit: string; get: (m: Measurement) => number | null; better: -1 | 0 | 1 }> = {
  weight: { label: 'Gewicht', unit: 'kg', diffUnit: 'kg', get: (m) => m.weightKg, better: 0 },
  fatPct: { label: 'Vetpercentage', unit: '%', diffUnit: 'procentpunt', get: (m) => m.bodyFatPct, better: -1 },
  fatMass: { label: 'Vetmassa', unit: 'kg', diffUnit: 'kg', get: (m) => fatMass(m.weightKg, m.bodyFatPct), better: -1 },
  leanMass: { label: 'Vetvrije massa', unit: 'kg', diffUnit: 'kg', get: (m) => leanMass(m.weightKg, m.bodyFatPct), better: 1 },
  waist: { label: 'Tailleomtrek', unit: 'cm', diffUnit: 'cm', get: (m) => m.waistCm, better: -1 },
}

export interface Diff { abs: number; rel: number; from: Measurement }
export function diff(key: MetricKey, cur: Measurement, ref: Measurement | undefined): Diff | null {
  if (!ref || ref.id === cur.id) return null
  const a = METRICS[key].get(ref)
  const b = METRICS[key].get(cur)
  if (a === null || b === null) return null
  return { abs: b - a, rel: a ? ((b - a) / a) * 100 : 0, from: ref }
}

/** Sorteert op datum en bepaalt per meting de vorige en de eerste (met een waarde voor deze grootheid). */
export const sortMeasurements = (ms: Measurement[]) => [...ms].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
export function references(key: MetricKey, sorted: Measurement[], cur: Measurement) {
  const withValue = sorted.filter((m) => METRICS[key].get(m) !== null)
  const i = withValue.findIndex((m) => m.id === cur.id)
  return { prev: i > 0 ? withValue[i - 1] : undefined, first: i > 0 ? withValue[0] : undefined }
}
