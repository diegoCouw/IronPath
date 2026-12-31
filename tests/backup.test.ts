import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../src/db/db'
import { ensureSeed, saveSettings, startSession, updateSession } from '../src/db/repo'
import type { Measurement } from '../src/db/types'
import { backupFileName, backupState, createBackup, importBackup, localRows, parseBackup, planMerge } from '../src/lib/backup'
import { finishSession } from '../src/lib/session'

const m = (id: string, kg: number, updatedAt = '2026-01-01T00:00:00.000Z'): Measurement => ({ id, date: '2026-01-01', weightKg: kg, bodyFatPct: 20, waistCm: null, createdAt: updatedAt, updatedAt })
const dump = async () => JSON.stringify((await createBackup()).data)
const json = async () => JSON.parse(JSON.stringify(await createBackup()))

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
  await ensureSeed(true)
  await saveSettings({ username: 'Diego', setupDone: true })
})

describe('bestandsnaam', () => {
  const d = new Date(2026, 11, 31)
  it('volgt gebruikersnaam-dd-mm-yyyy.json', () => { expect(backupFileName('Diego', d)).toBe('Diego-31-12-2026.json') })
  it('verwerkt spaties en speciale tekens', () => {
    expect(backupFileName(' Diego  Couw ', d)).toBe('Diego_Couw-31-12-2026.json')
    expect(backupFileName('José/../:*?"<>|', d)).toBe('José-31-12-2026.json'.replace('José', 'José'))
    expect(backupFileName('///', d)).toBe('IronPath-31-12-2026.json')
  })
})

describe('30 dagen', () => {
  const now = Date.parse('2026-12-31T12:00:00Z')
  it.each([[null, true], ['2026-12-30T12:00:00Z', false], ['2026-12-01T12:00:00Z', false], ['2026-12-01T11:59:00Z', true]])('%s → %s', (at, due) => { expect(backupState(at, now).due).toBe(due) })
})

describe('import', () => {
  it('heen en terug geeft exact dezelfde gegevens, ook voor Full Body en Calisthenics', async () => {
    await db.measurements.add(m('a', 80))
    for (const p of ['fullbody-A', 'cali-A']) {
      const s = await startSession(p)
      await updateSession(s.id, (x) => ({ ...finishSession({ ...x, exercises: x.exercises.map((e, i) => (i ? e : { ...e, variant: 'Diamond', sets: [{ id: 's1', weightKg: 0, reps: 15 }] })) }), cardio: [{ id: 'c', type: 'row', minutes: 20, distanceKm: null, pace: '', note: '' }], complaints: [{ itemId: 'std-nek', group: 'Rug', label: 'Nek', checked: true }], notes: [{ id: 'n', text: 'Druk', createdAt: x.startedAt }] }))
    }
    const before = await dump()
    const file = JSON.stringify(await createBackup())
    await db.sessions.clear()
    await db.measurements.clear()
    await importBackup(parseBackup(file), 'replace')
    const after = JSON.parse(await dump())
    const old = JSON.parse(before)
    expect(after.sessions).toEqual(old.sessions)
    expect(after.measurements).toEqual(old.measurements)
    expect(after.programs).toEqual(old.programs)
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
    b.data.checklist.push(b.data.checklist[0]) // dubbele sleutel: laatste tabel mislukt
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
    expect((await db.settings.get('settings'))!.username).toBe('Diego')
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
