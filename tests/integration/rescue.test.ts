import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/db/db'
import { ensureSeed, saveSettings } from '../../src/db/repo'
import { importBackup, parseBackup } from '../../src/lib/backup'
import { rawBackup, storageMessage } from '../../src/lib/rescue'
import { isNewer } from '../../src/lib/update'

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); await ensureSeed(true) })

describe('noodback-up', () => {
  it('leest de ruwe opslag en is gewoon weer te importeren', async () => {
    await saveSettings({ username: 'Sam', birthDate: '1990-01-01', heightCm: 180, setupDone: true })
    await db.measurements.add({ id: 'm', date: '2026-01-10', weightKg: 80, bodyFatPct: 20, waistCm: null, createdAt: '2026-01-10T10:00:00Z', updatedAt: '2026-01-10T10:00:00Z' })
    const { json, fileName } = await rawBackup()
    expect(fileName).toMatch(/^Sam-\d\d-\d\d-\d{4}\.json$/)
    await db.measurements.clear()
    await importBackup(parseBackup(json), 'replace')
    expect(await db.measurements.count()).toBe(1)
  })
  it('maakt geen lege database aan als er geen is', async () => {
    await expect(rawBackup('bestaat-niet')).rejects.toBeTruthy()
    expect((await indexedDB.databases()).map((d) => d.name)).not.toContain('bestaat-niet')
  })
})

describe('opslagfouten in gewone taal', () => {
  it('herkent volle opslag, ook als Dexie ze inpakt', () => {
    expect(storageMessage({ name: 'QuotaExceededError' })).toContain('vol')
    expect(storageMessage({ name: 'AbortError', inner: { name: 'QuotaExceededError' } })).toContain('vol')
    expect(storageMessage({ name: 'DatabaseClosedError' })).toContain('niet bewaard')
    expect(storageMessage(new TypeError('x'))).toBeNull()
    expect(storageMessage(null)).toBeNull()
  })
})

describe('enkel echt nieuwere versies', () => {
  const m = (version: string, builtAt: string) => ({ version, builtAt, changelog: [] })
  const now = '2026-06-01T10:00:00.000Z'
  it('ouder of gelijk is nooit een update', () => {
    expect(isNewer(m('1.3.0+a', now), '1.2.0+b', now)).toBe(true)
    expect(isNewer(m('1.1.9+a', '2027-01-01T00:00:00Z'), '1.2.0+b', now)).toBe(false)
    expect(isNewer(m('1.2.0+b', now), '1.2.0+b', now)).toBe(false)
    expect(isNewer(m('1.2.0+a', '2026-05-01T00:00:00Z'), '1.2.0+b', now)).toBe(false)
    expect(isNewer(m('1.2.0+c', '2026-07-01T00:00:00Z'), '1.2.0+b', now)).toBe(true)
  })
})
