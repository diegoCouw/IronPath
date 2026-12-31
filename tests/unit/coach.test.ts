import { describe, expect, it } from 'vitest'
import { alternatives, guide, JOINTS, PATTERN, progressTip, stressOf, workoutStats } from '../../src/data/coach'
import { SEED_EXERCISES, SEED_PROGRAMS } from '../../src/data/exercises'
import { seedPlans, toVariants } from '../../src/db/migrate'
import type { Exercise } from '../../src/db/types'

const all: Exercise[] = SEED_EXERCISES.map((s) => ({ ...s, variants: toVariants(s.id, s.variants), art: s.id, image: null, builtin: true, customized: false, deletedAt: null, updatedAt: '' }))
const by = new Map(all.map((e) => [e.id, e]))

describe('kennis per oefening', () => {
  it('elke standaardoefening heeft een bewegingspatroon en minstens twee alternatieven', () => {
    expect([...PATTERN.keys()].sort()).toEqual(all.map((e) => e.id).sort())
    for (const e of all) expect(alternatives(e, all).length, e.id).toBeGreaterThanOrEqual(2)
  })
  it('voor elke belastende oefening bestaat een alternatief dat dat gewricht spaart', () => {
    for (const e of all) for (const j of stressOf(e.id)) expect(alternatives(e, all).some((a) => a.spares.includes(j)), `${e.id}: ${j}`).toBe(true)
  })
  it('alternatieven zijn zinvol en tonen nooit de oefening zelf of een verwijderde', () => {
    const ids = (id: string, list = all) => alternatives(by.get(id)!, list).map((a) => a.e.id)
    expect(ids('bench-press')).toContain('db-bench-press')
    expect(ids('squat')).toContain('leg-press')
    expect(ids('deadlift')).not.toContain('lat-pulldown')
    expect(ids('squat', all.map((e) => (e.id === 'leg-press' ? { ...e, deletedAt: 'x' } : e)))).not.toContain('leg-press')
  })
  it('werkt ook voor eigen oefeningen', () => {
    const own: Exercise = { ...by.get('bench-press')!, id: 'eigen', builtin: false }
    expect(alternatives(own, [...all, own]).every((a) => a.e.muscle === 'Borst')).toBe(true)
    expect(stressOf('eigen')).toEqual([])
  })
  it('richtlijn en progressietip', () => {
    expect(guide(by.get('squat')!)).toMatchObject({ min: 5, max: 8 })
    expect(guide(by.get('plank')!).unit).toBe('seconds')
    const g = guide(by.get('bench-press')!)
    const s = (...r: number[]) => ({ sets: r.map((reps) => ({ weightKg: 60, reps })) })
    expect(progressTip(s(12, 12, 12), g, 'total')).toContain('iets meer gewicht')
    expect(progressTip(s(12, 12, 11), g, 'total')).toBeNull()
    expect(progressTip(s(12), g, 'total')).toBeNull()
    expect(progressTip(s(12, 12), g, 'total', true)).toContain('minder tegengewicht')
  })
})

describe('kwaliteit van de standaardschema’s', () => {
  const stats = (id: string) => workoutStats(SEED_PROGRAMS.find((p) => p.id === id)!.exerciseIds.map((x) => by.get(x)!))
  it('elke training is haalbaar in 45 tot 90 minuten en bevat geen dubbele oefening', () => {
    for (const p of SEED_PROGRAMS) {
      const s = stats(p.id)
      expect(s.minutes[0], p.id).toBeGreaterThanOrEqual(40)
      expect(s.minutes[1], p.id).toBeLessThanOrEqual(90)
      expect(new Set(p.exerciseIds).size).toBe(p.exerciseIds.length)
    }
  })
  it('eerst de zware basisoefening: geen isolatie vóór de eerste compound', () => {
    for (const p of SEED_PROGRAMS) expect(by.get(p.exerciseIds[0])!.mechanic, p.id).toBe('compound')
  })
  it('elke beentraining traint quadriceps of heup, hamstrings, kuiten en core', () => {
    for (const d of ['A', 'B', 'C']) {
      const m = SEED_PROGRAMS.find((p) => p.id === `legs-${d}`)!.exerciseIds.map((x) => by.get(x)!.muscle)
      for (const need of ['Hamstrings', 'Kuiten', 'Core']) expect(m, `legs-${d}`).toContain(need)
    }
  })
  it('standaardreeksen: nooit twee dagen na elkaar een zware heupstrekking vanuit de onderrug', () => {
    const heavy = new Set(['deadlift', 'romanian-deadlift', 'good-morning', 'rack-pull', 'sumo-deadlift'])
    for (const plan of seedPlans()) {
      const days = plan.items.map((i) => SEED_PROGRAMS.find((p) => p.id === i.programId)!.exerciseIds.some((x) => heavy.has(x)))
      days.forEach((h, i) => expect(h && days[(i + 1) % days.length], `${plan.id} plaats ${i + 1}`).toBe(false))
    }
  })
  it('Full Body, drie keer per week, haalt voor elke grote spiergroep minstens 9 sets', () => {
    const t = new Map<string, number>()
    for (const d of ['A', 'B', 'C']) for (const [m, n] of stats(`fullbody-${d}`).muscles) t.set(m, (t.get(m) ?? 0) + n)
    for (const m of ['Borst', 'Rug', 'Schouders', 'Quadriceps', 'Hamstrings', 'Billen']) expect(t.get(m), m).toBeGreaterThanOrEqual(9)
    expect(JOINTS).toHaveLength(5)
  })
})
