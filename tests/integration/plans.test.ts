import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/db/db'
import { activatePlan, changePlan, closeSession, copyProgram, deleteProgram, deleteSession, ensureSeed, savePlan, saveProgram, saveSettings, startSession, updateSession } from '../../src/db/repo'
import type { Plan, PlanItem } from '../../src/db/types'
import { createBackup, importBackup, localRows, parseBackup, planMerge } from '../../src/lib/backup'
import { activate, activePlan, duplicatePlan, newPlan, nextItem, position, repairPlans, restart, stop, upNext, withItems } from '../../src/lib/plans'

let pull = ''
const items = (...p: string[]): PlanItem[] => p.map((programId, i) => ({ id: `i${i}`, programId }))
const make = async (name: string, ...p: string[]): Promise<string> => { const x = { ...newPlan(), name, items: items(...p) }; await savePlan(x); return x.id }
const next = async () => { const p = activePlan(await db.plans.toArray()); const i = p && nextItem(p); return i ? (await db.programs.get(i.programId))!.name : null }
const work = (id: string) => updateSession(id, (s) => ({ ...s, exercises: s.exercises.map((e, i) => (i ? e : { ...e, sets: [{ id: 'a', weightKg: 20, reps: 10 }] })) }))
const run = async (program: string, outcome: 'completed' | 'aborted' = 'completed') => { const s = await startSession(program); await work(s.id); await closeSession(s.id, outcome); return s.id }

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
  await ensureSeed(true)
  await saveSettings({ username: 'Sam', setupDone: true })
  const c = copyProgram((await db.programs.get('pull-B'))!, 'Custom Pull B')
  await saveProgram(c)
  pull = c.id
})

describe('acceptatiescenario’s trainingsreeksen', () => {
  it('1 tot 10, van begin tot einde', async () => {
    // 1-2
    const id = await make('Sam – Januari', 'push-A', pull, 'legs-A')
    expect(await next()).toBeNull()
    await activatePlan(id)
    expect(await next()).toBe('Push A')
    // 3
    await run('push-A')
    expect(await next()).toBe('Custom Pull B')
    // 4-5: zelf iets anders kiezen verschuift niets
    await run('fullbody-A')
    expect(await next()).toBe('Custom Pull B')
    // 6
    await run(pull)
    expect(await next()).toBe('Legs A')
    // 7
    await run('legs-A')
    expect(await next()).toBe('Push A')
    expect((await db.plans.get(id))!).toMatchObject({ round: 2 })
    // 8
    await run('push-A')
    await activatePlan('reeks-fullbody')
    expect(await next()).toBe('Full Body A')
    await run('fullbody-A')
    await activatePlan(id)
    expect(await next()).toBe('Custom Pull B')
    await activatePlan('reeks-fullbody')
    expect(await next()).toBe('Full Body B')
    await activatePlan(id)
    expect((await db.plans.toArray()).filter((p) => p.status === 'active')).toHaveLength(1)
    // 9: hernoemen, vooraan iets toevoegen en verplaatsen
    const p = (await db.plans.get(id))!
    await savePlan({ ...p, name: 'Sam – Februari', items: [{ id: 'nieuw', programId: 'cali-A' }, p.items[2], p.items[1], p.items[0]] })
    expect(await next()).toBe('Custom Pull B')
    const q = (await db.plans.get(id))!
    expect([q.name, position(q), q.log.length]).toEqual(['Sam – Februari', 3, 4])
    // 10
    const file = JSON.stringify(await createBackup())
    await Promise.all([db.plans, db.programs, db.sessions].map((t) => t.clear()))
    await importBackup(parseBackup(file), 'replace')
    expect(await next()).toBe('Custom Pull B')
    expect(await db.plans.get(id)).toEqual(q)
  })
})

describe('regels', () => {
  it('annuleren of afbreken schuift niet door', async () => {
    const id = await make('X', 'push-A', 'pull-A')
    await activatePlan(id)
    const s = await startSession('push-A')
    await deleteSession(s.id)
    expect(await next()).toBe('Push A')
    await run('push-A', 'aborted')
    expect(await next()).toBe('Push A')
    await run('push-A')
    expect(await next()).toBe('Pull A')
  })
  it('dezelfde training meermaals na elkaar telt per plaats', async () => {
    await activatePlan(await make('X', 'push-A', 'push-A', 'legs-A'))
    await run('push-A')
    expect(await next()).toBe('Push A')
    await run('push-A')
    expect(await next()).toBe('Legs A')
  })
  it('een sessie telt maar één keer en enkel voor de reeks waarin ze gestart werd', async () => {
    const a = await make('A', 'push-A', 'pull-A')
    const b = await make('B', 'push-A', 'legs-A')
    await activatePlan(a)
    const s = await startSession('push-A')
    await work(s.id)
    await activatePlan(b)
    await closeSession(s.id, 'completed')
    await closeSession(s.id, 'completed')
    expect(await next()).toBe('Push A')
    expect(nextItem((await db.plans.get(a))!)!.programId).toBe('pull-A')
  })
  it('geschiedenis wissen verandert de positie niet, wel het aantal', async () => {
    const id = await make('A', 'push-A', 'pull-A')
    await activatePlan(id)
    await deleteSession(await run('push-A'))
    expect(await next()).toBe('Pull A')
    expect((await db.plans.get(id))!.log).toEqual([])
  })
  it('een verwijderde eigen training verdwijnt uit reeksen; de reeks schuift door naar de volgende', async () => {
    const id = await make('A', 'push-A', pull, 'legs-A')
    await activatePlan(id)
    await run('push-A')
    await deleteProgram(pull)
    expect(await next()).toBe('Legs A')
    expect((await db.plans.get(id))!.items).toHaveLength(2)
  })
  it('hernoemde training: de reeks volgt mee', async () => {
    await activatePlan(await make('A', pull, 'push-A'))
    await saveProgram({ ...(await db.programs.get(pull))!, name: 'Zware Pull' })
    expect(await next()).toBe('Zware Pull')
  })
  it('pauzeren, beëindigen, herstarten en dupliceren', async () => {
    const id = await make('A', 'push-A', 'pull-A')
    await activatePlan(id)
    await run('push-A')
    await changePlan(id, (p) => stop(p, 'paused'))
    expect(await next()).toBeNull()
    expect((await db.plans.get(id))!.activations[0].to).toBeTruthy()
    await activatePlan(id)
    expect(await next()).toBe('Pull A')
    await changePlan(id, (p) => restart(p))
    expect(await next()).toBe('Push A')
    const c = duplicatePlan((await db.plans.get(id))!, 'Kopie')
    expect(c).toMatchObject({ status: 'new', log: [], round: 1 })
    expect(c.items.map((i) => i.programId)).toEqual(['push-A', 'pull-A'])
    expect(c.items[0].id).not.toBe('i0')
  })
  it('weigert een lege naam of lege reeks', async () => {
    await expect(make('  ', 'push-A')).rejects.toThrow('naam')
    await expect(make('X')).rejects.toThrow('training')
  })
  it('een reeks die je nog niet startte, begint na herschikken bij de nieuwe eerste training', async () => {
    const id = await make('A', 'push-A', 'pull-A', 'legs-A')
    const p = (await db.plans.get(id))!
    await savePlan({ ...p, items: [...p.items].reverse() })
    await activatePlan(id)
    expect(await next()).toBe('Legs A')
    // eens gestart blijft de volgende training dezelfde, waar ze ook staat
    const q = (await db.plans.get(id))!
    await savePlan({ ...q, items: [...q.items].reverse() })
    expect(await next()).toBe('Legs A')
  })
  it('positie bij weghalen van het huidige en laatste item', () => {
    const p: Plan = { ...newPlan(), status: 'paused', items: items('a', 'b', 'c'), cursor: 'i2' }
    expect(withItems(p, p.items.slice(0, 2)).cursor).toBe('i0')
    expect(withItems({ ...p, cursor: 'i1' }, [p.items[2], p.items[0]]).cursor).toBe('i2')
    expect(withItems(p, []).cursor).toBeNull()
    expect(activate([{ ...p, items: [] }], p.id)).toEqual([])
  })
  it('een lege training kan niet als afgerond tellen', async () => {
    const id = await make('A', 'push-A', 'pull-A')
    await activatePlan(id)
    const s = await startSession('push-A')
    await expect(closeSession(s.id, 'completed')).rejects.toThrow('minstens één set')
    expect((await db.sessions.get(s.id))!.endedAt).toBeNull()
    expect(await next()).toBe('Push A')
  })
  it('herstelt verwijzingen naar verdwenen trainingen en dubbele actieve reeksen', async () => {
    const programs = [{ id: 'b', deletedAt: null }, { id: 'c', deletedAt: null }, { id: 'x', deletedAt: '2026-01-01' }]
    const base = (id: string, at: string): Plan => ({ ...newPlan('2026-01-01T00:00:00.000Z'), id, name: id, status: 'active', items: items('a', 'b', 'c'), cursor: 'i0', updatedAt: at })
    const out = repairPlans([base('oud', '2026-01-02T00:00:00.000Z'), base('nieuw', '2026-01-03T00:00:00.000Z'), { ...base('leeg', '2026-01-01T00:00:00.000Z'), items: items('x') }], programs)
    const by = Object.fromEntries(out.map((p) => [p.id, p]))
    expect([by.oud.status, by.nieuw.status, by.leeg.status]).toEqual(['paused', 'active', 'paused'])
    expect([by.nieuw.items.map((i) => i.programId), by.nieuw.cursor]).toEqual([['b', 'c'], 'i1'])
    expect(repairPlans([by.nieuw], programs)).toEqual([])
  })
  it('na een import met ontbrekende trainingen toont het dashboard meteen een echte training', async () => {
    const id = await make('A', pull, 'push-A')
    await activatePlan(id)
    const b = JSON.parse(JSON.stringify(await createBackup()))
    b.data.programs = b.data.programs.filter((p: { id: string }) => p.id !== pull)
    await importBackup(parseBackup(JSON.stringify(b)), 'replace')
    expect(upNext(await db.plans.toArray(), await db.programs.toArray())).toMatchObject({ program: { id: 'push-A' }, position: 1, total: 1 })
  })
  it('samenvoegen: hoogstens één actieve reeks, die van dit toestel', async () => {
    await activatePlan('reeks-fullbody')
    const b = JSON.parse(JSON.stringify(await createBackup()))
    await activatePlan('reeks-ppl')
    b.data.plans = [{ ...b.data.plans.find((p: Plan) => p.id === 'reeks-fullbody'), id: 'ander', name: 'Ander toestel' }]
    const plan = planMerge(await localRows(), parseBackup(JSON.stringify(b)).data as never)
    expect(plan.rows.plans.map((p) => p.status)).toEqual(['paused'])
    await importBackup(parseBackup(JSON.stringify(b)), 'merge')
    expect((await db.plans.toArray()).filter((p) => p.status === 'active').map((p) => p.id)).toEqual(['reeks-ppl'])
  })
})
