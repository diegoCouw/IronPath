import Dexie from 'dexie'
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, IronPathDB } from '../../src/db/db'
import { ensureSeed } from '../../src/db/repo'
import { importBackup, parseBackup } from '../../src/lib/backup'
import { activePlan, nextItem } from '../../src/lib/plans'

/** Echte export uit versie 1.0.1: Push A, Calisthenics A (diamond), Pull A, een eigen en een hernoemde oefening. */
const v1 = readFileSync('tests/fixture-v1.json', 'utf8')
const raw = JSON.parse(v1).data

describe('versie 1 → 2', () => {
  beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })

  it('database op het toestel: alles behouden en reeks verder waar je zat', async () => {
    const old = new Dexie('migratie')
    old.version(1).stores({ settings: 'key', measurements: 'id, date', exercises: 'id, muscle', programs: 'id, category', sessions: 'id, startedAt, programId, category', checklist: 'id, order', restorePoints: 'id, createdAt', meta: 'key' })
    await old.table('settings').put(raw.settings)
    for (const k of ['measurements', 'exercises', 'programs', 'sessions', 'checklist']) await old.table(k).bulkPut(raw[k])
    old.close()
    const n = new IronPathDB('migratie')
    const sessions = await n.sessions.orderBy('startedAt').toArray()
    expect(sessions.map((s) => [s.title, s.outcome])).toEqual([['Push A', 'completed'], ['Calisthenics A', 'completed'], ['Pull A', 'completed']])
    for (const [i, s] of sessions.entries()) {
      const o = raw.sessions.sort((a: { startedAt: string }, b: { startedAt: string }) => a.startedAt.localeCompare(b.startedAt))[i]
      expect(s).toMatchObject({ ...o, exercises: o.exercises })
    }
    expect(sessions[1].exercises.find((e) => e.exerciseId === 'push-up')).toMatchObject({ variant: 'Diamond', variantId: 'push-up--diamond' })
    expect(await n.measurements.toArray()).toEqual(raw.measurements)
    expect(await n.exercises.get('bench-press')).toMatchObject({ name: 'Bankdrukken', customized: true, categories: ['push', 'fullbody'], level: 2 })
    const own = (await n.exercises.toArray()).find((e) => !e.builtin)!
    expect(own).toMatchObject({ name: 'Mijn oefening', image: null, variants: [] })
    expect((await n.programs.get('push-A'))!).toMatchObject({ kind: 'standard', name: 'Push A' })
    expect((await n.programs.get('push-A'))!.items.map((i) => i.exerciseId)).toEqual(raw.programs.find((p: { id: string }) => p.id === 'push-A').exerciseIds)
    const plan = activePlan(await n.plans.toArray())!
    expect([plan.name, nextItem(plan)!.programId]).toEqual(['Push Pull Legs', 'legs-A'])
    n.close()
  })
  it('oude back-up (formaat 1) importeren geeft hetzelfde resultaat', async () => {
    await ensureSeed(true)
    await importBackup(parseBackup(v1), 'replace')
    expect(await db.sessions.count()).toBe(3)
    expect((await db.exercises.get('bench-press'))!.name).toBe('Bankdrukken')
    expect(await db.exercises.count()).toBe(174)
    expect(nextItem(activePlan(await db.plans.toArray())!)!.programId).toBe('legs-A')
  })
  it('een beschadigde oude back-up wordt netjes geweigerd', () => {
    expect(() => parseBackup(JSON.stringify({ app: 'IronPath', formatVersion: 1, data: {} }))).toThrow(/beschadigd/)
  })
})
