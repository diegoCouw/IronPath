import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/db/db'
import { addToSession, closeSession, copyProgram, deleteExercise, deleteProgram, ensureSeed, getActive, saveExercise, saveProgram, setProgramItems, startSession, swapInSession, updateSession } from '../../src/db/repo'
import type { Session } from '../../src/db/types'
import { compare, endTime, hasWork, topSet } from '../../src/lib/session'

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); await ensureSeed(true) })
const fill = (id: string, kg = 40) => updateSession(id, (s) => ({ ...s, exercises: s.exercises.map((e) => ({ ...e, sets: [{ id: `${e.id}-1`, weightKg: kg, reps: 10 }] })) }))
const finished = async (program = 'push-A') => { const s = await startSession(program); await fill(s.id); await closeSession(s.id, 'completed'); return (await db.sessions.get(s.id))! }

describe('historiek staat los van latere wijzigingen', () => {
  it('oefening wijzigen, variant hernoemen, oefening verwijderen, schema wijzigen: oude sessie blijft byte voor byte gelijk', async () => {
    const s = await finished()
    const before = JSON.stringify(s)
    const e = (await db.exercises.get('bench-press'))!
    await saveExercise({ ...e, name: 'Iets anders', muscle: 'Rug', load: 'body', unit: 'seconds' })
    await deleteExercise('lateral-raise')
    await setProgramItems('push-A', [])
    expect(JSON.stringify(await db.sessions.get(s.id))).toBe(before)
  })
  it('eigen training aanpassen of verwijderen laat oude sessies intact en leesbaar', async () => {
    const c = copyProgram((await db.programs.get('pull-A'))!, 'Mijn pull')
    await saveProgram(c)
    const s = await finished(c.id)
    const before = JSON.stringify(s)
    await saveProgram({ ...c, name: 'Andere naam', items: c.items.slice(0, 1) })
    await deleteProgram(c.id)
    expect(JSON.stringify(await db.sessions.get(s.id))).toBe(before)
    expect(s.title).toBe('Mijn pull')
  })
  it('een gewijzigde oefening geldt wel voor de volgende training', async () => {
    const e = (await db.exercises.get('bench-press'))!
    await saveExercise({ ...e, name: 'Bankdrukken' })
    expect((await startSession('push-A')).exercises[0].name).toBe('Bankdrukken')
  })
})

describe('lopende training', () => {
  it('gelijktijdig starten geeft altijd dezelfde training', async () => {
    const all = await Promise.all([startSession('push-A'), startSession('pull-A'), startSession('push-A')])
    expect(new Set(all.map((s) => s.id)).size).toBe(1)
    expect(await db.sessions.count()).toBe(1)
  })
  it('gelijktijdige wijzigingen gaan niet verloren', async () => {
    const s = await startSession('push-A')
    await Promise.all(s.exercises.map((e, i) => updateSession(s.id, (x) => ({ ...x, exercises: x.exercises.map((y) => (y.id === e.id ? { ...y, note: `n${i}` } : y)) }))))
    expect((await db.sessions.get(s.id))!.exercises.map((e) => e.note)).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5'])
  })
  it('oefening toevoegen en vervangen raakt het schema niet; een oefening met sets kan niet vervangen worden', async () => {
    const program = JSON.stringify(await db.programs.get('push-A'))
    const s = await startSession('push-A')
    await addToSession(s.id, ['plank', 'bestaat-niet'])
    await swapInSession(s.id, s.exercises[0].id, 'db-bench-press')
    let x = (await db.sessions.get(s.id))!
    expect(x.exercises).toHaveLength(7)
    expect(x.exercises[0]).toMatchObject({ id: s.exercises[0].id, exerciseId: 'db-bench-press', load: 'perHand', status: 'open' })
    await fill(s.id)
    await swapInSession(s.id, s.exercises[0].id, 'push-up')
    x = (await db.sessions.get(s.id))!
    expect(x.exercises[0].exerciseId).toBe('db-bench-press')
    expect(JSON.stringify(await db.programs.get('push-A'))).toBe(program)
    await closeSession(s.id, 'completed')
    await addToSession(s.id, ['squat'])
    expect((await db.sessions.get(s.id))!.exercises).toHaveLength(7)
  })
  it('weigert een lege of verdwenen training', async () => {
    await setProgramItems('push-A', [])
    await expect(startSession('push-A')).rejects.toThrow('geen oefeningen')
    await expect(startSession('nergens')).rejects.toThrow('bestaat niet meer')
    expect(await getActive()).toBeUndefined()
  })
  it('vergeten af te ronden: einde is je laatste registratie', async () => {
    const s = await startSession('push-A')
    await fill(s.id)
    const last = new Date(Date.now() - 5 * 3600000).toISOString()
    await db.sessions.update(s.id, { startedAt: new Date(Date.now() - 6 * 3600000).toISOString(), updatedAt: last })
    await closeSession(s.id, 'completed')
    expect((await db.sessions.get(s.id))!.endedAt).toBe(last)
    const t = { startedAt: '2026-01-01T10:00:00.000Z', updatedAt: '2026-01-01T11:00:00.000Z' }
    expect(endTime(t, '2026-01-01T12:59:00.000Z')).toBe('2026-01-01T12:59:00.000Z')
    expect(endTime(t, '2026-01-01T13:01:00.000Z')).toBe(t.updatedAt)
  })
  it('enkel cardio volstaat om af te ronden', async () => {
    const s = await startSession('push-A')
    expect(hasWork(s)).toBe(false)
    await updateSession(s.id, (x) => ({ ...x, cardio: [{ id: 'c', type: 'run', minutes: 20, distanceKm: null, pace: '', note: '' }] }))
    await closeSession(s.id, 'completed')
    expect(await db.sessions.get(s.id)).toMatchObject({ outcome: 'completed' })
  })
})

describe('assistentietoestel', () => {
  const e = (kg: number, reps: number): Session['exercises'][number] => ({ id: 'x', exerciseId: 'assisted-pull-up', name: '', muscle: '', art: null, load: 'total', unit: 'reps', variantId: null, variant: '', status: 'done', note: '', sets: [{ id: '1', weightKg: kg, reps }, { id: '2', weightKg: kg + 10, reps }] })
  it('minder tegengewicht is vooruitgang, meer is dat niet', () => {
    expect(topSet(e(20, 8))!.weightKg).toBe(20)
    expect(compare(e(15, 8), e(20, 8))!.highlights).toEqual(['Minder hulp: −5 kg tegengewicht'])
    expect(compare(e(25, 8), e(20, 8))!.highlights).toEqual([])
    const bench = (kg: number) => ({ ...e(kg, 8), exerciseId: 'bench-press' })
    expect(compare(bench(25), bench(20))!.highlights).toEqual(['Meer gewicht: +5 kg'])
  })
})
