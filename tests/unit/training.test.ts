import { beforeAll, describe, expect, it } from 'vitest'
import { joints, mixPose, reachIssues, renderScene } from '../../src/art/rig'
import { SCENES } from '../../src/art'
import { MUSCLES, SEED_EXERCISES, SEED_PROGRAMS } from '../../src/data/exercises'
import { EQUIPMENT_NAMES, EXERCISE_CATEGORIES, MUSCLE_GROUPS } from '../../src/data/meta'
import { db } from '../../src/db/db'
import { addChecklistItem, activeChecklist, deleteChecklistItem, deleteExercise, ensureSeed, resetProgram, saveExercise, saveSettings, closeSession, copyProgram, deleteProgram, resetExercise, saveProgram, setProgramItems, startSession, toggleFavorite, updateSession } from '../../src/db/repo'
import type { Session, SessionExercise, WorkoutSet } from '../../src/db/types'
import { compare, findPrevious, findProblems, finishSession, fmtSet } from '../../src/lib/session'

const set = (weightKg: number | null, reps: number | null): WorkoutSet => ({ id: crypto.randomUUID(), weightKg, reps })
const ex = (p: Partial<SessionExercise>): SessionExercise => ({ id: 'x', exerciseId: 'bench-press', name: 'B', muscle: 'Borst', art: null, load: 'total', unit: 'reps', variantId: null, variant: '', status: 'done', sets: [], note: '', ...p })
const ses = (id: string, startedAt: string, exercises: SessionExercise[], programId = 'push-A', ended = true): Session =>
  ({ id, programId, title: 'Push A', outcome: ended ? 'completed' : null, plan: null, category: 'push', day: 'A', startedAt, endedAt: ended ? startedAt : null, exercises, cardio: [], complaints: null, notes: [], updatedAt: startedAt })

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
    expect(SEED_EXERCISES).toHaveLength(173)
    expect(new Set(SEED_EXERCISES.map((e) => e.id)).size).toBe(173)
    expect(new Set(SEED_EXERCISES.map((e) => e.name.toLowerCase())).size).toBe(173)
    expect(Object.keys(SCENES).sort()).toEqual(SEED_EXERCISES.map((e) => e.id).sort())
    for (const e of SEED_EXERCISES) {
      expect(SCENES[e.id], e.id).toBeTruthy()
      expect(e.steps.length, e.id).toBeGreaterThanOrEqual(4)
      for (const k of ['tips', 'cautions', 'mistakes'] as const) expect(e[k].length, `${e.id} ${k}`).toBeGreaterThan(0)
      expect(e.description.length, e.id).toBeGreaterThan(80)
      expect(e.easier && e.harder, e.id).toBeTruthy()
      expect(MUSCLES as readonly string[], e.id).toContain(e.muscle)
      for (const m of e.secondary) expect(MUSCLES as readonly string[], `${e.id}: ${m}`).toContain(m)
      expect(e.categories.length && e.equipment.length, e.id).toBeTruthy()
      expect([...e.categories, ...e.equipment, e.execution].every(Boolean), e.id).toBe(true)
      expect(e.execution === 'static' ? e.unit : 'seconds', e.id).toBe('seconds')
      expect(new Set(e.variants).size, e.id).toBe(e.variants.length)
    }
    expect(SEED_PROGRAMS.flatMap((p) => p.exerciseIds).every((i) => SEED_EXERCISES.some((e) => e.id === i))).toBe(true)
  })
  it('elke spiergroep, categorie en elk materiaal is ruim vertegenwoordigd', () => {
    for (const [g, ms] of MUSCLE_GROUPS) expect(SEED_EXERCISES.filter((e) => ms.includes(e.muscle)).length, g).toBeGreaterThanOrEqual(5)
    for (const c of EXERCISE_CATEGORIES) expect(SEED_EXERCISES.filter((e) => e.categories.includes(c)).length, c).toBeGreaterThanOrEqual(30)
    for (const q of Object.keys(EQUIPMENT_NAMES)) expect(SEED_EXERCISES.filter((e) => e.equipment.includes(q as never)).length, q).toBeGreaterThanOrEqual(3)
    for (const l of [1, 2, 3]) expect(SEED_EXERCISES.filter((e) => e.level === l).length).toBeGreaterThan(10)
    // een oefening uit een standaardschema hoort ook in de bibliotheek bij die categorie
    for (const p of SEED_PROGRAMS) for (const id of p.exerciseIds) expect(SEED_EXERCISES.find((e) => e.id === id)!.categories, `${p.id} ${id}`).toContain(p.category)
  })
  it('illustraties: bij optrekken gaan de ellebogen omlaag langs het lichaam, bij hangen blijven de armen gestrekt', () => {
    const at = (k: string, t: number) => joints(mixPose(SCENES[k].a, SCENES[k].b, t), SCENES[k].view)
    for (const k of ['pull-up', 'assisted-pull-up', 'lat-pulldown']) {
      const j = at(k, 1)
      expect(j.elbow[1], `${k}: elleboog onder de hand`).toBeGreaterThan(j.hand[1] + 20)
      expect(j.elbow[1], `${k}: elleboog onder de schouder`).toBeGreaterThan(j.sh[1] + 15)
      for (const t of [0.25, 0.5, 0.75]) expect(at(k, t).elbow[0], `${k}: nooit naar binnen`).toBeGreaterThan(j.sh[0] + 25)
    }
    for (const k of ['chin-up', 'close-pulldown', 'band-lat-pulldown']) expect(at(k, 1).elbow[1], k).toBeGreaterThan(at(k, 1).sh[1] + 15)
    for (const k of ['dead-hang', 'scapular-pull-up']) for (const t of [0, 0.5, 1]) {
      const j = at(k, t)
      expect(SCENES[k].a.arm.v[0], `${k}: gestrekt`).toBe(SCENES[k].a.arm.v[1])
      expect(SCENES[k].b.arm.v[0], `${k}: gestrekt`).toBe(SCENES[k].b.arm.v[1])
      expect(Math.abs(j.hand[1] - 42), `${k}: hand aan de stang`).toBeLessThan(2)
    }
  })
  it('illustraties: elke houding is bereikbaar, bevat geen NaN en geen externe bronnen', () => {
    for (const [k, s] of Object.entries(SCENES)) {
      reachIssues.length = 0
      for (const q of ['arm', 'arm2', 'leg', 'leg2'] as const) expect(s.a[q]?.k, `${k} ${q}`).toBe(s.b[q]?.k)
      expect(s.track ?? s.arrowTo, k).toBeTruthy()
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
      ses('variant', '2026-01-10T10:00:00Z', [ex({ variantId: 'v1', variant: 'Diamond', sets: [set(0, 9)] })]),
      ses('bezig', '2026-01-11T10:00:00Z', [ex({ sets: [set(99, 1)] })], 'push-A', false),
      ses('later', '2026-03-01T10:00:00Z', [ex({ sets: [set(60, 1)] })]),
    ]
    const nu = ses('nu', '2026-02-01T10:00:00Z', [ex({})], 'push-A', false)
    expect(findPrevious(list, ex({}), '2026-02-01T10:00:00Z', nu)?.session.id).toBe('oud')
    expect(findPrevious(list, ex({ variantId: 'v1', variant: 'Diamond hernoemd' }), '2026-02-01T10:00:00Z', nu)?.session.id).toBe('variant')
    expect(findPrevious(list, ex({ variantId: 'v2', variant: 'Diamond' }), '2026-02-01T10:00:00Z', nu)).toBeNull()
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
  it('dezelfde oefening twee keer in een training: eerste met eerste, tweede met tweede', () => {
    const old = ses('oud', '2026-01-01T10:00:00Z', [ex({ id: 'o1', sets: [set(60, 5)] }), ex({ id: 'o2', sets: [set(40, 15)] })])
    const nu = ses('nu', '2026-02-01T10:00:00Z', [ex({ id: 'n1', status: 'open' }), ex({ id: 'n2', status: 'open' }), ex({ id: 'n3', status: 'open' })], 'push-A', false)
    expect(nu.exercises.map((e) => findPrevious([old, nu], e, nu.startedAt, nu)!.exercise.id)).toEqual(['o1', 'o2', 'o2'])
  })
})

describe('database', () => {
  beforeAll(async () => { await ensureSeed() })
  it('weigert een lege gebruikersnaam en behoudt de vorige', async () => {
    await saveSettings({ username: '  Sam  ' })
    await expect(saveSettings({ username: '   ' })).rejects.toThrow('gebruikersnaam')
    expect((await db.settings.get('settings'))!.username).toBe('Sam')
  })
  it('historiek blijft kloppen als een oefening hernoemd, vervangen of verwijderd wordt', async () => {
    const s = await startSession('push-A')
    expect(s.exercises).toHaveLength(6)
    expect((await startSession('pull-A')).id).toBe(s.id) // nooit twee trainingen tegelijk
    await updateSession(s.id, (x) => finishSession({ ...x, exercises: x.exercises.map((e, i) => (i ? e : { ...e, sets: [set(60, 8)] })) }))
    await saveExercise({ ...(await db.exercises.get('bench-press'))!, name: 'Bankdrukken' })
    await deleteExercise('db-shoulder-press')
    await setProgramItems('push-A', [{ id: 'i1', exerciseId: 'dips', variantId: null }])
    const old = (await db.sessions.get(s.id))!
    expect(old.exercises.map((e) => e.name).slice(0, 2)).toEqual(['Barbell bench press', 'Dumbbell shoulder press'])
    expect(old.exercises[0].sets[0]).toMatchObject({ weightKg: 60, reps: 8 })
    // een update van de app mag eigen wijzigingen nooit terugdraaien
    await ensureSeed(true)
    expect((await db.exercises.get('bench-press'))!.name).toBe('Bankdrukken')
    expect((await db.exercises.get('db-shoulder-press'))!.deletedAt).toBeTruthy()
    expect((await db.programs.get('push-A'))!.items.map((i) => i.exerciseId)).toEqual(['dips'])
    await resetProgram('push-A')
    expect((await db.programs.get('push-A'))!.items).toHaveLength(6)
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
  it('eigen training: zelfde oefening meermaals, variant vooraf gekozen, bibliotheek blijft ongewijzigd', async () => {
    const before = JSON.stringify(await db.exercises.toArray())
    const c = copyProgram((await db.programs.get('cali-A'))!, 'Hotel Workout')
    await expect(saveProgram({ ...c, name: ' ' })).rejects.toThrow('naam')
    await expect(saveProgram({ ...c, items: [] })).rejects.toThrow('oefening')
    await saveProgram({ ...c, items: [{ id: 'a', exerciseId: 'push-up', variantId: 'push-up--diamond' }, { id: 'b', exerciseId: 'plank', variantId: null }, { id: 'c', exerciseId: 'push-up', variantId: null }] })
    const s = await startSession(c.id)
    expect(s).toMatchObject({ title: 'Hotel Workout', day: null, category: 'cali' })
    expect(s.exercises.map((e) => [e.name, e.variant])).toEqual([['Push-up', 'Diamond'], ['Plank', ''], ['Push-up', '']])
    await closeSession(s.id, 'aborted')
    await deleteProgram(c.id)
    expect((await db.sessions.get(s.id))).toMatchObject({ title: 'Hotel Workout', outcome: 'aborted' })
    expect(JSON.stringify(await db.exercises.toArray())).toBe(before)
  })
  it('standaard terugzetten en favorieten', async () => {
    await resetExercise('bench-press')
    expect(await db.exercises.get('bench-press')).toMatchObject({ name: 'Barbell bench press', customized: false })
    await toggleFavorite('dips')
    await toggleFavorite('squat')
    await toggleFavorite('dips')
    expect((await db.favorites.toArray()).map((f) => [f.id, f.on])).toEqual([['dips', false], ['squat', true]])
  })
})
