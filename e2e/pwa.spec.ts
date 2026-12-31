import { createHash } from 'node:crypto'
import { cpSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, measure, setup, tab, test, type Site } from './helpers'

const dist = new URL('../dist/', import.meta.url).pathname
/** Maakt uit de echte build een "nieuwere" versie, zoals GitHub Actions die zou publiceren. */
function release(version: string, changes: string[]) {
  const dir = mkdtempSync(join(tmpdir(), 'ironpath-')) + '/'
  cpSync(dist, dir, { recursive: true })
  const cur = JSON.parse(readFileSync(dir + 'version.json', 'utf8'))
  for (const f of readdirSync(dir + 'assets')) if (f.endsWith('.js')) writeFileSync(dir + 'assets/' + f, readFileSync(dir + 'assets/' + f, 'utf8').replaceAll(cur.version, version))
  writeFileSync(dir + 'version.json', JSON.stringify({ ...cur, version, changelog: [{ version: version.split('+')[0], date: '2027-01-15', changes }, ...cur.changelog] }))
  const pre = JSON.parse(readFileSync(dir + 'precache.json', 'utf8'))
  writeFileSync(dir + 'precache.json', JSON.stringify({ version, files: pre.files.map((f: { url: string }) => ({ url: f.url, hash: createHash('sha256').update(readFileSync(dir + f.url)).digest('hex') })) }))
  return { dir, old: cur.version as string }
}
const ready = (p: Page) => p.evaluate(async () => { await navigator.serviceWorker.ready; while (!(await caches.keys()).some((k) => /^ironpath-\d/.test(k)) || !navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50)) })
const version = async (p: Page, v: string) => { await tab(p, 'Instellingen'); await expect(p.getByText(v, { exact: true })).toBeVisible() }
const boot = async (p: Page, site: Site) => { await p.goto(site.url); await setup(p); await ready(p) }

test('installeerbaar: manifest, iconen en standalone', async ({ page, site, request }) => {
  await page.goto(site.url)
  const m = await (await request.get(site.url + 'manifest.webmanifest')).json()
  expect(m).toMatchObject({ name: 'IronPath', display: 'standalone', start_url: './', scope: './' })
  const touch = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  for (const [src, size] of [[touch!, 180], ...m.icons.map((i: { src: string; sizes: string }) => [i.src, parseInt(i.sizes)])] as [string, number][]) {
    const b = await (await request.get(site.url + src.replace('./', ''))).body()
    expect([b.readUInt32BE(16), b.readUInt32BE(20)], src).toEqual([size, size])
  }
})

test('werkt volledig offline, ook na opnieuw openen', async ({ page: p, site, context, browserName }) => {
  await boot(p, site)
  await site.close() // server weg = echt offline, ook voor de service worker
  // Playwrights setOffline blokkeert in WebKit ook de service worker; daar volstaat de verdwenen server
  if (browserName !== 'webkit') await context.setOffline(true)
  await p.reload()
  await expect(p.getByRole('heading', { name: 'Dag Diego' })).toBeVisible()
  await measure(p, '2026-01-10', '85', '22')
  await p.reload()
  await p.getByRole('button', { name: 'Later' }).click() // back-upherinnering
  await expect(p.locator('.stat').filter({ hasText: 'Vetmassa' })).toContainText('18,7')
  await tab(p, 'Instellingen')
  await p.getByRole('button', { name: 'Controleer op updates' }).click()
  await expect(p.getByText('Geen internetverbinding.')).toBeVisible()
  await p.getByRole('button', { name: 'Wat is er gewijzigd?' }).click()
  await expect(p.getByRole('dialog')).toContainText('Eerste versie van IronPath.')
  expect(await p.evaluate(() => document.fonts.check('16px Archivo'))).toBe(true)
})

test('update pas na bevestiging, gegevens blijven behouden', async ({ page: p, site, context }) => {
  await boot(p, site)
  await measure(p, '2026-01-10', '85', '22')
  const r = release('1.1.0+abc1234', ['Nieuwe grafiek voor je slaap.'])
  site.state.dir = r.dir
  await p.reload()
  // de herinnering voor een back-up gaat voor; daarna volgt het updatevenster
  await p.getByRole('button', { name: 'Later' }).click()
  await expect(p.getByRole('dialog')).toContainText('Nieuwe grafiek voor je slaap.')
  await expect(p.getByRole('dialog')).toContainText(r.old)
  await expect(p.getByRole('dialog')).toContainText('1.1.0+abc1234')
  await p.getByRole('button', { name: 'Later' }).click()
  await version(p, r.old)
  // alles sluiten en opnieuw openen mag de nieuwe versie NIET vanzelf activeren
  await p.close()
  const q = await context.newPage()
  await q.goto(site.url)
  await q.getByRole('button', { name: 'Later' }).click()
  await q.getByRole('button', { name: 'Later' }).click()
  await version(q, r.old)
  await q.getByRole('button', { name: 'Controleer op updates' }).click()
  await q.getByRole('button', { name: 'Update nu' }).click()
  await q.getByRole('button', { name: 'Later' }).click() // back-upherinnering na het herladen
  await version(q, '1.1.0+abc1234')
  await tab(q, 'Metingen')
  await expect(q.locator('.stat').filter({ hasText: 'Gewicht' })).toContainText('85,0')
  await expect(q.evaluate(async () => (await caches.keys()).filter((k) => /^ironpath-\d/.test(k)))).resolves.toEqual(['ironpath-1.1.0+abc1234'])
})

test('mislukte update: oude versie blijft werken, daarna lukt het alsnog', async ({ page: p, site }) => {
  await boot(p, site)
  const r = release('1.0.1+def5678', ['Bugfix.'])
  site.state.dir = r.dir
  site.state.broken = 'icon-512.png'
  await p.reload()
  await p.getByRole('button', { name: 'Update nu' }).click()
  await expect(p.getByText('De update is niet gelukt.')).toBeVisible()
  await p.getByRole('button', { name: 'Later' }).click()
  await p.reload()
  await p.getByRole('button', { name: 'Later' }).click()
  await version(p, r.old)
  site.state.broken = null
  await p.getByRole('button', { name: 'Controleer op updates' }).click()
  await p.getByRole('button', { name: 'Update nu' }).click()
  await expect(p.getByText('1.0.1+def5678', { exact: true })).toBeVisible()
})

test('beschadigd bestand wordt nooit geactiveerd', async ({ page: p, site }) => {
  await boot(p, site)
  const r = release('1.0.2+bad0000', ['Kapot.'])
  const js = readdirSync(r.dir + 'assets').find((f) => f.startsWith('index-') && f.endsWith('.js'))!
  writeFileSync(r.dir + 'assets/' + js, 'half bestand')
  site.state.dir = r.dir
  await p.reload()
  await p.getByRole('button', { name: 'Update nu' }).click()
  await expect(p.getByText('De update is niet gelukt.')).toBeVisible()
  await p.getByRole('button', { name: 'Later' }).click()
  await p.reload()
  await p.getByRole('button', { name: 'Later' }).click()
  await version(p, r.old)
})

test('ook een vernieuwde service worker wacht op bevestiging', async ({ page: p, site }) => {
  await boot(p, site)
  const r = release('1.2.0+aaa1111', ['Nieuw.'])
  writeFileSync(r.dir + 'sw.js', readFileSync(r.dir + 'sw.js', 'utf8') + '\n// v2')
  site.state.dir = r.dir
  await p.reload()
  await p.getByRole('button', { name: 'Later' }).click()
  await p.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update() })
  await expect.poll(() => p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())!.waiting)).toBe(true)
  await version(p, r.old)
  await p.getByRole('button', { name: 'Controleer op updates' }).click()
  await p.getByRole('button', { name: 'Update nu' }).click()
  await expect(p.getByText('1.2.0+aaa1111', { exact: true })).toBeVisible()
  await expect.poll(() => p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())!.waiting).catch(() => null)).toBe(false)
})
