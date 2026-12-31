import { afterEach, describe, expect, it, vi } from 'vitest'
import { match } from '../../src/lib/router'
import { checkForUpdate, newReleases } from '../../src/lib/update'

const answer = (body: unknown, ok = true) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => body })))
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
const m = (version: string) => ({ version, builtAt: '2099-01-01T00:00:00.000Z', changelog: [{ version: version.split('+')[0], date: '2027-01-01', changes: ['x'] }, { version: '1.0.0', date: '2026-01-01', changes: ['y'] }] })

describe('updatecontrole', () => {
  it('meldt enkel een nieuwere versie en vraagt nooit een bewaarde kopie op', async () => {
    answer(m('2.0.0+abc'))
    expect(await checkForUpdate('1.0.0+x')).toMatchObject({ state: 'available', manifest: { version: '2.0.0+abc' } })
    expect(vi.mocked(fetch).mock.calls[0]).toEqual([expect.stringMatching(/version\.json\?t=\d+/), expect.objectContaining({ cache: 'no-store' })])
    expect(await checkForUpdate('2.0.0+abc')).toEqual({ state: 'current' })
    expect(await checkForUpdate('3.0.0+x')).toEqual({ state: 'current' })
  })
  it('blijft rustig bij geen verbinding, een foutpagina of onzin', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    expect(await checkForUpdate()).toEqual({ state: 'offline' })
    vi.restoreAllMocks()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('netwerk') }))
    expect(await checkForUpdate()).toEqual({ state: 'offline' })
    answer({}, false)
    expect(await checkForUpdate()).toEqual({ state: 'error' })
    for (const junk of [null, 'hallo', {}, { version: 'x', changelog: [] }, { version: '1.0.0' }]) { answer(junk); expect(await checkForUpdate()).toEqual({ state: 'error' }) }
  })
  it('toont enkel wijzigingen sinds jouw versie', () => { expect(newReleases(m('2.0.0+a'), '1.0.0+b').map((r) => r.version)).toEqual(['2.0.0']) })
})

describe('adressen in de app', () => {
  it('herkent routes met en zonder parameter', () => {
    expect(match('/schema/:id/bewerken', '/schema/push-A/bewerken')).toEqual({ id: 'push-A' })
    expect(match('/oefeningen/:id', '/oefeningen/a%20b?x=1')).toEqual({ id: 'a b' })
    expect(match('/schema/:id', '/schema/push-A/bewerken')).toBeNull()
    expect(match('/mijn', '/reeksen')).toBeNull()
  })
})
