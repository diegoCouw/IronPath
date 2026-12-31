import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error eenvoudig JS-hulpscript
import { checkDist } from '../../scripts/check-dist.mjs'
// @ts-expect-error eenvoudig JS-hulpscript
import { checkFiles } from '../../scripts/check-repo.mjs'

const scan = (name: string, text: string, size = text.length): string[] => checkFiles([name], () => ({ size, text }))
const workflow = readFileSync('.github/workflows/deploy.yml', 'utf8')

describe('repositorycontrole vangt wat er niet in hoort', () => {
  it('geheimen, back-ups en rare bestanden', () => {
    expect(scan('src/a.ts', 'const x = 1')).toEqual([])
    expect(scan('src/a.ts', `const t = '${'gh'}p_${'a'.repeat(36)}'`)[0]).toContain('GitHub-token')
    expect(scan('src/a.ts', `\nconst api${'Key'} = "${'x'.repeat(20)}"`)[0]).toContain('src/a.ts:2')
    expect(scan('.env', 'A=1')[0]).toContain('omgevingsbestand')
    expect(scan('data/Jan-31-12-2026.json', '{}')[0]).toContain('back-up')
    expect(scan('data/x.json', '{"app":"IronPath","data":{"settings":{"username":"Echte Naam"}}}')[0]).toContain('echte naam')
    expect(scan('tests/x.json', '{"app":"IronPath","data":{"settings":{"username":"Sam"}}}')).toEqual([])
    expect(scan('foto.heic', '')[0]).toContain('onverwacht')
    expect(scan('src/a.ts', '', 9e5)[0]).toContain('kB')
  })
})

describe.skipIf(!existsSync('dist/index.html'))('buildcontrole vangt een kapotte publicatie', () => {
  const broken = (change: (dir: string) => void): string => {
    const dir = mkdtempSync(join(tmpdir(), 'dist-'))
    cpSync('dist', dir, { recursive: true })
    change(dir)
    const { bad } = checkDist(dir)
    rmSync(dir, { recursive: true })
    return bad.join('\n')
  }
  const edit = (f: string, from: string | RegExp, to: string) => (d: string) => writeFileSync(join(d, f), readFileSync(join(d, f), 'utf8').replace(from, to))
  it('goede build is in orde; elk soort fout wordt gevonden', () => {
    expect(broken(() => {})).toBe('')
    expect(broken((d) => rmSync(join(d, 'icons/icon-512.png')))).toContain('icon-512.png')
    expect(broken(edit('index.html', './assets/', '/assets/'))).toContain('absoluut pad')
    expect(broken(edit('index.html', /Content-Security-Policy/, 'x'))).toContain('Content-Security-Policy')
    expect(broken(edit('sw.js', "self.addEventListener('install'", "self.skipWaiting()\nself.addEventListener('install'"))).toContain('skipWaiting')
    expect(broken(edit('version.json', /"version":"[^"]+"/, '"version":"9.9.9+abc"'))).toContain('andere versie')
    expect(broken(edit('manifest.webmanifest', '"start_url": "./"', '"start_url": "/"'))).toContain('start_url')
  })
})

describe('publicatie kan niet om de controles heen', () => {
  it('publiceren hangt af van elke verplichte controle, en geen enkele controle mag falen zonder gevolg', () => {
    const job = (name: string) => workflow.split(new RegExp(`^  ${name}:$`, 'm'))[1].split(/^ {2}[\w-]+:$/m)[0]
    const needs = (name: string) => job(name).match(/needs: \[?([^\]\n]+)/)![1].split(',').map((x) => x.trim())
    expect(needs('poort').sort()).toEqual(['beveiliging', 'build', 'kwaliteit', 'schermtests', 'tests'])
    expect(needs('publiceren')).toEqual(['poort'])
    expect(workflow).not.toMatch(/continue-on-error: true/)
    expect(job('publiceren')).toContain("github.ref == 'refs/heads/main'")
  })
  it('acties staan vast op een exacte versie en rechten zijn minimaal', () => {
    for (const [, ref] of workflow.matchAll(/uses: \S+@(\S+)/g)) expect(ref).toMatch(/^[0-9a-f]{40}$/)
    expect(workflow.split(/^jobs:/m)[0]).toMatch(/permissions:\n {2}contents: read\n/)
    expect(workflow.match(/timeout-minutes:/g)!.length).toBe(workflow.match(/runs-on:/g)!.length)
  })
})
