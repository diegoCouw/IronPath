import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
// @ts-expect-error eenvoudig JS-hulpscript
import { parseChangelog } from '../../scripts/changelog.mjs'
import { cmpVersion, newReleases, type Release } from '../../src/lib/update'

const log: Release[] = parseChangelog(readFileSync('CHANGELOG.md', 'utf8'))
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))

describe('versie en changelog', () => {
  it('package.json heeft een geldige versie met een eigen stuk in CHANGELOG.md', () => {
    expect(version).toMatch(/^\d+\.\d+\.\d+$/)
    expect(log[0].version, 'nieuwste versie staat bovenaan en is gelijk aan package.json').toBe(version)
    expect(log[0].changes.length).toBeGreaterThan(0)
    for (let i = 1; i < log.length; i++) expect(cmpVersion(log[i - 1].version, log[i].version)).toBeGreaterThan(0)
  })
  it('toont enkel wijzigingen sinds de huidige versie', () => {
    const changelog = ['1.10.0', '1.9.1', '1.9.0'].map((v) => ({ version: v, date: '2026-01-01', changes: ['x'] }))
    const list = (v: string) => newReleases({ version: '1.10.0+b', builtAt: '', changelog }, v).map((r) => r.version)
    expect(list('1.9.0+a')).toEqual(['1.10.0', '1.9.1'])
    expect(list('1.10.0+a')).toEqual([])
  })
})
