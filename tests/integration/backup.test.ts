import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/db/db'
import { activatePlan, ensureSeed, saveSettings, toggleFavorite, startSession, updateSession } from '../../src/db/repo'
import type { Measurement } from '../../src/db/types'
import { backupFileName, backupState } from '../../src/lib/backup-info'
import { createBackup, importBackup, localRows, parseBackup, planMerge } from '../../src/lib/backup'
import { finishSession } from '../../src/lib/session'

const m = (id: string, kg: number, updatedAt = '2026-01-01T00:00:00.000Z'): Measurement => ({ id, date: '2026-01-01', weightKg: kg, bodyFatPct: 20, waistCm: null, createdAt: updatedAt, updatedAt })
const dump = async () => JSON.stringify((await createBackup()).data)
const json = async () => JSON.parse(JSON.stringify(await createBackup()))

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
  await ensureSeed(true)
  await saveSettings({ username: 'Sam', setupDone: true })
})

describe('bestandsnaam', () => {
  const d = new Date(2026, 11, 31)
  it('volgt gebruikersnaam-dd-mm-yyyy.json', () => { expect(backupFileName('Sam', d)).toBe('Sam-31-12-2026.json') })
  it('verwerkt spaties en speciale tekens', () => {
    expect(backupFileName(' Sam  Couw ', d)).toBe('Sam_Couw-31-12-2026.json')
    expect(backupFileName('José/../:*?"<>|', d)).toBe('José-31-12-2026.json'.replace('José', 'José'))
    expect(backupFileName('///', d)).toBe('IronPath-31-12-2026.json')
  })
})

describe('30 dagen', () => {
  const now = Date.parse('2026-12-31T12:00:00Z')
  const vers = '2026-12-31T11:00:00Z'
  const oud = '2026-01-01T00:00:00Z'
  it.each([['2026-12-30T12:00:00Z', false], ['2026-12-01T12:00:00Z', false], ['2026-12-01T11:59:00Z', true]])('laatste back-up %s → %s', (at, due) => { expect(backupState({ lastExportAt: at, firstUseAt: oud }, now).due).toBe(due) })
  it('nog nooit een back-up: pas een maand na het eerste gebruik', () => {
    expect(backupState({ lastExportAt: null, firstUseAt: vers }, now)).toEqual({ due: false, days: null })
    expect(backupState({ lastExportAt: null, firstUseAt: null }, now).due).toBe(false)
    expect(backupState({ lastExportAt: null, firstUseAt: '2026-12-01T11:59:00Z' }, now).due).toBe(true)
  })
  it('bestaande installatie krijgt een begindatum uit de oudste registratie, of vandaag', async () => {
    await ensureSeed()
    expect(Date.now() - Date.parse((await db.settings.get('settings'))!.firstUseAt!)).toBeLessThan(60000)
    await db.settings.update('settings', { firstUseAt: null })
    await db.measurements.add(m('a', 80, '2026-03-01T00:00:00.000Z'))
    await ensureSeed()
    expect((await db.settings.get('settings'))!.firstUseAt).toBe('2026-03-01T00:00:00.000Z')
  })
  it('aanvaardt een back-up van versie 1.0.0, zonder begindatum', async () => {
    const b = await json()
    delete b.data.settings.firstUseAt
    expect(parseBackup(JSON.stringify(b)).data.settings.firstUseAt).toBeNull()
  })
})

describe('import', () => {
  it('heen en terug geeft exact dezelfde gegevens, ook voor Full Body en Calisthenics', async () => {
    await db.measurements.add(m('a', 80))
    await toggleFavorite('dips')
    await activatePlan('reeks-ppl')
    for (const p of ['fullbody-A', 'cali-A', 'push-A']) {
      const s = await startSession(p)
      await updateSession(s.id, (x) => ({ ...finishSession({ ...x, exercises: x.exercises.map((e, i) => (i ? e : { ...e, variantId: 'push-up--diamond', variant: 'Diamond', sets: [{ id: 's1', weightKg: 0, reps: 15 }] })) }), cardio: [{ id: 'c', type: 'row', minutes: 20, distanceKm: null, pace: '', note: '' }], complaints: [{ itemId: 'std-nek', group: 'Rug', label: 'Nek', checked: true }], notes: [{ id: 'n', text: 'Druk', createdAt: x.startedAt }] }))
    }
    const before = await dump()
    const file = JSON.stringify(await createBackup())
    await Promise.all([db.sessions, db.measurements, db.favorites, db.plans, db.programs].map((t) => t.clear()))
    await importBackup(parseBackup(file), 'replace')
    const after = JSON.parse(await dump())
    const old = JSON.parse(before)
    expect(after.sessions).toEqual(old.sessions)
    expect(after.measurements).toEqual(old.measurements)
    for (const k of ['programs', 'plans', 'favorites', 'exercises']) expect(after[k], k).toEqual(old[k])
    expect(after.plans.find((p: { id: string }) => p.id === 'reeks-ppl').status).toBe('active')
  })
  it('weigert ongeldige bestanden zonder iets te wijzigen', async () => {
    await db.measurements.add(m('a', 80))
    const before = await dump()
    const good = await json()
    const bad: [string, RegExp][] = [
      ['geen json', /geldig JSON/], ['{}', /geen back-up/], ['null', /geen back-up/],
      [JSON.stringify({ ...good, formatVersion: 99 }), /nieuwere versie/],
      [JSON.stringify({ ...good, formatVersion: 'x' }), /onbekend/],
      [JSON.stringify({ ...good, data: { ...good.data, measurements: [{ id: 'z' }] } }), /beschadigd/],
      [JSON.stringify({ ...good, data: { ...good.data, sessions: undefined } }), /beschadigd/],
      [JSON.stringify({ ...good, data: { ...good.data, measurements: [m('d', 1), m('d', 2)] } }), /dubbele/],
      [JSON.stringify({ ...good, data: { ...good.data, settings: { ...good.data.settings, username: '  ' } } }), /beschadigd/],
    ]
    for (const [t, re] of bad) expect(() => parseBackup(t)).toThrow(re)
    expect(await dump()).toBe(before)
  })
  it('een fout tijdens het schrijven draait alles terug', async () => {
    await db.measurements.add(m('a', 80))
    const b = parseBackup(JSON.stringify(await json()))
    b.data.plans.push(b.data.plans[0]) // dubbele sleutel: laatste tabel mislukt
    const before = await dump()
    await expect(importBackup(b, 'replace')).rejects.toThrow()
    expect(await dump()).toBe(before)
  })
  it('samenvoegen: nieuw erbij, dubbel herkend, nieuwste versie wint, profiel blijft', async () => {
    await db.measurements.bulkAdd([m('gelijk', 80), m('lokaal-nieuwer', 81, '2026-05-01T00:00:00.000Z'), m('back-up-nieuwer', 82)])
    const b = await json()
    b.data.settings.username = 'Iemand anders'
    b.data.measurements = [m('gelijk', 80), m('lokaal-nieuwer', 70), m('back-up-nieuwer', 71, '2026-06-01T00:00:00.000Z'), m('nieuw', 72)]
    const p = parseBackup(JSON.stringify(b))
    expect(planMerge(await localRows(), p.data as never).stats.measurements).toEqual({ added: 1, same: 1, updated: 1, kept: 1 })
    await importBackup(p, 'merge')
    const r = Object.fromEntries((await db.measurements.toArray()).map((x) => [x.id, x.weightKg]))
    expect(r).toEqual({ gelijk: 80, 'lokaal-nieuwer': 81, 'back-up-nieuwer': 71, nieuw: 72 })
    expect((await db.settings.get('settings'))!.username).toBe('Sam')
    expect(await db.restorePoints.count()).toBe(1)
  })
  it('samenvoegen start nooit een tweede lopende training', async () => {
    const s = await startSession('push-A')
    const b = await json()
    b.data.sessions[0].id = 'andere'
    await importBackup(parseBackup(JSON.stringify(b)), 'merge')
    expect((await db.sessions.toArray()).map((x) => x.id)).toEqual([s.id])
  })
  it('bewaart hoogstens drie herstelpunten en elk ervan is terug te zetten', async () => {
    const p = parseBackup(JSON.stringify(await json()))
    for (let i = 0; i < 5; i++) await importBackup(p, 'merge')
    const pts = await db.restorePoints.toArray()
    expect(pts).toHaveLength(3)
    expect(() => parseBackup(pts[0].json)).not.toThrow()
  })
})
