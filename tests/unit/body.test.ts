import { describe, expect, it } from 'vitest'
import type { Measurement } from '../../src/db/types'
import { ageOn, bmi, diff, fatMass, leanMass, rateBmi, rateBodyFat, rateWaist, references, sortMeasurements } from '../../src/lib/body'
import { parseNum, signed } from '../../src/lib/util'

const m = (id: string, date: string, weightKg: number, bodyFatPct: number, waistCm: number | null = null): Measurement => ({ id, date, weightKg, bodyFatPct, waistCm, createdAt: `${date}T08:00:00Z`, updatedAt: `${date}T08:00:00Z` })

describe('berekeningen', () => {
  it('vetmassa, vetvrije massa en BMI', () => {
    expect(fatMass(80, 20)).toBe(16)
    expect(leanMass(80, 20)).toBe(64)
    expect(bmi(80, 180)).toBeCloseTo(24.691, 3)
  })
  it('leeftijd volgt de verjaardag', () => {
    expect(ageOn('1992-05-14', new Date(2026, 4, 13))).toBe(33)
    expect(ageOn('1992-05-14', new Date(2026, 4, 14))).toBe(34)
  })
  it('verschillen tegenover vorige en eerste meting, in procentpunten bij vetpercentage', () => {
    const all = sortMeasurements([m('c', '2026-03-01', 82, 19, 90), m('a', '2026-01-01', 85, 22, 95), m('b', '2026-02-01', 84, 21)])
    const { prev, first } = references('fatPct', all, all[2])
    expect(prev?.id).toBe('b')
    expect(first?.id).toBe('a')
    expect(diff('fatPct', all[2], prev)!.abs).toBe(-2)
    expect(diff('fatPct', all[2], prev)!.rel).toBeCloseTo(-9.52, 2)
    expect(diff('weight', all[2], first)!.abs).toBe(-3)
    // taille ontbreekt in b: vergelijk met de laatste meting die er wel een heeft
    expect(references('waist', all, all[2]).prev?.id).toBe('a')
    expect(references('weight', all, all[0])).toEqual({ prev: undefined, first: undefined })
  })
})

describe('referentiewaarden', () => {
  it('houdt rekening met leeftijd en categorie', () => {
    expect(rateBodyFat(18.6, 'm', 25)!.label).toBe('Gemiddeld')
    expect(rateBodyFat(18.7, 'm', 25)!.label).toBe('Onvoldoende')
    expect(rateBodyFat(18.4, 'm', 35)!.label).toBe('Goed')
    expect(rateBodyFat(18.4, 'v', 35)!.label).toBe('Goed')
    expect(rateBodyFat(14.9, 'm', 39)!.label).toBe('Zeer goed')
    expect(rateBodyFat(12, 'm', 39)!.label).toBe('Uitstekend')
    expect(rateBodyFat(24, 'v', 29)!.label).toBe('Onvoldoende')
    expect(rateBodyFat(24, 'v', 45)!.label).toBe('Gemiddeld')
  })
  it('noemt extreem laag vet nooit goed en beoordeelt niet onder 20 jaar', () => {
    expect(rateBodyFat(4, 'm', 30)).toMatchObject({ label: 'Zeer laag', tone: 'warn' })
    expect(rateBodyFat(12, 'v', 30)!.label).toBe('Zeer laag')
    expect(rateBodyFat(15, 'm', 19)).toBeNull()
  })
  it('BMI en taille', () => {
    expect(rateBmi(24.9, 30)!.label).toBe('Gezond gewicht')
    expect(rateBmi(25, 30)!.label).toBe('Overgewicht')
    expect(rateBmi(22, 17)).toBeNull()
    expect(rateWaist(93.9, 'm').label).toBe('Goed')
    expect(rateWaist(94, 'm').label).toBe('Verhoogd')
    expect(rateWaist(88, 'v').label).toBe('Sterk verhoogd')
  })
})

describe('invoer', () => {
  it('aanvaardt komma en punt, weigert de rest', () => {
    expect(parseNum('82,5')).toBe(82.5)
    expect(parseNum(' 82.5 ')).toBe(82.5)
    expect(parseNum('')).toBeNull()
    for (const x of ['-5', '8,2,5', 'abc', '1e3', ',']) expect(parseNum(x)).toBeNaN()
  })
  it('toont het teken', () => { expect([signed(2), signed(-0.5), signed(0.04)]).toEqual(['+2', '−0,5', '±0']) })
})
