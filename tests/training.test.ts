import { beforeAll, describe, expect, it } from 'vitest'
import { joints, mixPose, reachIssues, renderScene } from '../src/art/rig'
import { SCENES } from '../src/art/scenes'
import { SEED_EXERCISES, SEED_PROGRAMS } from '../src/data/exercises'
import { db } from '../src/db/db'
import { addChecklistItem, activeChecklist, deleteChecklistItem, deleteExercise, ensureSeed, resetProgram, saveExercise, saveSettings, setProgramExercises, startSession, updateSession } from '../src/db/repo'
import type { Session, SessionExercise, WorkoutSet } from '../src/db/types'
import { compare, findPrevious, findProblems, finishSession, fmtSet, nextProgramId } from '../src/lib/session'

const set = (weightKg: number | null, reps: number | null): WorkoutSet => ({ id: crypto.randomUUID(), weightKg, reps })
const ex = (p: Partial<SessionExercise>): SessionExercise => ({ id: 'x', exerciseId: 'bench-press', name: 'B', muscle: 'Borst', art: null, load: 'total', unit: 'reps', variant: '', status: 'done', sets: [], note: '', ...p })
const ses = (id: string, startedAt: string, exercises: SessionExercise[], programId = 'push-A', ended = true): Session =>
  ({ id, programId, category: 'push', day: 'A', startedAt, endedAt: ended ? startedAt : null, exercises, cardio: [], complaints: null, notes: [], updatedAt: startedAt })

describe('schema’s en oefeningen', () => {
  const by = (c: string) => SEED_PROGRAMS.filter((p) => p.category === c)
  it('Push, Pull en Legs: 9 dagen met elk exact 6 oefeningen, 54 unieke', () => {
    const ppl = [...by('push'), ...by('pull'), ...by('legs')]
    expect(ppl.map((p) => p.id)).toEqual(['push-A', 'push-B', 'push-C', 'pull-A', 'pull-B', 'pull-C', 'legs-A', 'legs-B', 'legs-C'])
    expect(ppl.every((p) => p.exerciseIds.length === 6)).toBe(true)
    expect(new Set(ppl.flatMap((p) => p.exerciseIds)).size).toBe(54)
  })
  it('Full Body: 3 × 8 zonder overlap, alle grote spiergroepen komen aan bod', () => {
    expect(by('fullbody').map((p) => p.exerciseIds.length)).toEqual([8, 8, 8])
    const ids = by('fullbody').flatMap((p) => p.exerciseIds)
    expect(new Set(ids).size).toBe(24)
    const m = new Set(ids.map((i) => SEED_EXERCISES.find((e) => e.id === i)!.muscle))
    for (const x of ['Borst', 'Rug', 'Schouders', 'Biceps', 'Triceps', 'Core', 'Quadriceps', 'Hamstrings', 'Billen', 'Kuiten']) expect(m, x).toContain(x)
  })
  it('Calisthenics: 3 × 6, allemaal met lichaamsgewicht', () => {
    expect(by('cali').map((p) => p.exerciseIds.length)).toEqual([6, 6, 6])
    const ids = by('cali').flatMap((p) => p.exerciseIds)
    expect(new Set(ids).size).toBe(18)
    expect(ids.every((i) => SEED_EXERCISES.find((e) => e.id === i)!.load === 'body')).toBe(true)
  })
  it('elke oefening is volledig en heeft een eigen illustratie', () => {
    expect(new Set(SEED_EXERCISES.map((e) => e.id)).size).toBe(70)
    expect(new Set(SEED_EXERCISES.map((e) => e.name)).size).toBe(70)
    for (const e of SEED_EXERCISES) {
      expect(SCENES[e.id], e.id).toBeTruthy()
      expect(e.steps.length, e.id).toBeGreaterThanOrEqual(4)
      for (const k of ['tips', 'cautions', 'mistakes'] as const) expect(e[k].length, `${e.id} ${k}`).toBeGreaterThan(0)
      expect(e.description && e.easier && e.harder, e.id).toBeTruthy()
    }
    expect(SEED_PROGRAMS.flatMap((p) => p.exerciseIds).every((i) => SEED_EXERCISES.some((e) => e.id === i))).toBe(true)
  })
  it('illustraties: elke houding is bereikbaar, bevat geen NaN en geen externe bronnen', () => {
    for (const [k, s] of Object.entries(SCENES)) {
      reachIssues.length = 0
      for (const t of [0, 1]) joints(mixPose(s.a, s.b, t), s.view)
      expect(reachIssues, k).toEqual([])
      const svg = renderScene(s, 0) + renderScene(s, 0.5) + renderScene(s, 1)
      expect(svg, k).not.toMatch(/NaN|undefined|https?:/)
      expect(renderScene(s, 0), k).not.toBe(renderScene(s, 1))
    }
  })
})

describe('sessie', () => {
  it('onvolledige sets worden aangewezen, ontbrekende oefeningen niet', () => {
    const s = ses('s', '2026-01-01T10:00:00Z', [ex({ id: 'a', sets: [set(20, 10), set(25, null)] }), ex({ id: 'b', sets: [] }), ex({ id: 'c', sets: [set(null, 8), set(0, 12), set(20, 2.5)] })], 'push-A', false)
    expect(findProblems(s).map((p) => [p.exercise.id, p.index])).toEqual([['a', 1], ['c', 0], ['c', 2]])
  })
  it('afronden onderscheidt uitgevoerd en overgeslagen', () => {
    const f = finishSession(ses('s', '2026-01-01T10:00:00Z', [ex({ status: 'open', sets: [set(20, 10)] }), ex({ status: 'open' })], 'push-A', false), '2026-01-01T11:05:00Z')
    expect(f.exercises.map((e) => e.status)).toEqual(['done', 'skipped'])
    expect(f.endedAt).toBe('2026-01-01T11:05:00Z')
  })
  it('vergelijkt enkel dezelfde oefening, registratie en variant', () => {
    const list = [
      ses('oud', '2026-01-01T10:00:00Z', [ex({ sets: [set(25, 12)] })]),
      ses('ander', '2026-01-08T10:00:00Z', [ex({ exerciseId: 'dips', sets: [set(90, 5)] })]),
      ses('eenheid', '2026-01-09T10:00:00Z', [ex({ load: 'perHand', sets: [set(90, 5)] })]),
      ses('variant', '2026-01-10T10:00:00Z', [ex({ variant: 'Diamond', sets: [set(0, 9)] })]),
      ses('bezig', '2026-01-11T10:00:00Z', [ex({ sets: [set(99, 1)] })], 'push-A', false),
      ses('later', '2026-03-01T10:00:00Z', [ex({ sets: [set(60, 1)] })]),
    ]
    expect(findPrevious(list, ex({}), '2026-02-01T10:00:00Z', 'nu')?.session.id).toBe('oud')
    expect(findPrevious(list, ex({ variant: 'Diamond' }), '2026-02-01T10:00:00Z', 'nu')?.session.id).toBe('variant')
    expect(findPrevious(list, ex({ variant: 'Incline' }), '2026-02-01T10:00:00Z', 'nu')).toBeNull()
  })
  it('meldt meer gewicht, herhalingen en sets', () => {
    const c = compare(ex({ sets: [set(27, 12), set(27, 12)] }), ex({ sets: [set(25, 12)] }))!
    expect(c).toMatchObject({ topDiff: 2, repsDiff: 12, setsDiff: 1 })
    expect(c.highlights).toEqual(['Meer gewicht: +2 kg', 'Meer herhalingen in totaal: +12', 'Meer sets: +1'])
    expect(compare(ex({ sets: [set(25, 13)] }), ex({ sets: [set(25, 12)] }))!.highlights).toEqual(['Meer herhalingen op je topgewicht: +1'])
    expect(compare(ex({ sets: [set(20, 8)] }), ex({ sets: [set(25, 12)] }))!.highlights).toEqual([])
  })
  it('toont lichaamsgewicht en extra gewicht verschillend', () => {
    expect(fmtSet(set(0, 12), ex({ load: 'body' }))).toBe('12 herh.')
    expect(fmtSet(set(10, 5), ex({ load: 'body' }))).toBe('+10 kg × 5')
    expect(fmtSet(set(0, 45), ex({ load: 'body', unit: 'seconds' }))).toBe('45 s')
    expect(fmtSet(set(22.5, 8), ex({}))).toBe('22,5 kg × 8')
  })
  it('stelt de volgende training voor binnen de juiste reeks', () => {
    expect(nextProgramId([])).toBe('push-A')
    const after = (id: string) => nextProgramId([ses('a', '2026-01-01T10:00:00Z', [], id)])
    expect([after('push-A'), after('legs-A'), after('legs-C'), after('fullbody-A'), after('cali-C')]).toEqual(['pull-A', 'push-B', 'push-A', 'fullbody-B', 'cali-A'])
  })
})

describe('database', () => {
  beforeAll(async () => { await ensureSeed() })
  it('weigert een lege gebruikersnaam en behoudt de vorige', async () => {
    await saveSettings({ username: '  Diego  ' })
    await expect(saveSettings({ username: '   ' })).rejects.toThrow('gebruikersnaam')
    expect((await db.settings.get('settings'))!.username).toBe('Diego')
  })
  it('historiek blijft kloppen als een oefening hernoemd, vervangen of verwijderd wordt', async () => {
    const s = await startSession('push-A')
    expect(s.exercises).toHaveLength(6)
    expect((await startSession('pull-A')).id).toBe(s.id) // nooit twee trainingen tegelijk
    await updateSession(s.id, (x) => finishSession({ ...x, exercises: x.exercises.map((e, i) => (i ? e : { ...e, sets: [set(60, 8)] })) }))
    await saveExercise({ ...(await db.exercises.get('bench-press'))!, name: 'Bankdrukken' })
    await deleteExercise('db-shoulder-press')
    await setProgramExercises('push-A', ['dips'])
    const old = (await db.sessions.get(s.id))!
    expect(old.exercises.map((e) => e.name).slice(0, 2)).toEqual(['Barbell bench press', 'Dumbbell shoulder press'])
    expect(old.exercises[0].sets[0]).toMatchObject({ weightKg: 60, reps: 8 })
    // een update van de app mag eigen wijzigingen nooit terugdraaien
    await ensureSeed(true)
    expect((await db.exercises.get('bench-press'))!.name).toBe('Bankdrukken')
    expect((await db.exercises.get('db-shoulder-press'))!.deletedAt).toBeTruthy()
    expect((await db.programs.get('push-A'))!.exerciseIds).toEqual(['dips'])
    await resetProgram('push-A')
    expect((await db.programs.get('push-A'))!.exerciseIds).toHaveLength(6)
  })
  it('checklist: 17 standaarditems blijven, eigen items kunnen weg en terugkomen', async () => {
    expect(await activeChecklist()).toHaveLength(17)
    const own = await addChecklistItem('Linkerpink')
    expect((await addChecklistItem('linkerpink')).id).toBe(own.id)
    await deleteChecklistItem('std-nek')
    expect(await activeChecklist()).toHaveLength(18)
    await deleteChecklistItem(own.id)
    expect(await activeChecklist()).toHaveLength(17)
  })
})
