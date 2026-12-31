import { expect, test } from '@playwright/test'

/** Controleert de echte, gepubliceerde app. Draait in GitHub Actions na elke publicatie. */
const url = process.env.LIVE_URL ?? 'https://diegocouw.github.io/IronPath/'

test('online app: juiste versie, service worker actief en alles offline beschikbaar', async ({ page, request }) => {
  const sha = process.env.GITHUB_SHA?.slice(0, 7)
  // GitHub Pages heeft soms even nodig om overal de nieuwe versie te tonen
  await expect.poll(async () => (await (await request.get(`${url}version.json?t=${Date.now()}`)).json()).version, { timeout: 180000, intervals: [5000] }).toMatch(new RegExp(`^\\d+\\.\\d+\\.\\d+\\+${sha ?? '\\w+'}$`))
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  await page.getByLabel('Gebruikersnaam').fill('Test')
  await page.getByLabel(/Geboortedatum/).fill('1990-01-01')
  await page.getByLabel(/^Lengte/).fill('180')
  await page.getByRole('button', { name: 'Beginnen' }).click()
  await expect(page.getByRole('heading', { name: 'Dag Test' })).toBeVisible()
  // De service worker neemt pas over als elk bestand gedownload en gecontroleerd is
  await page.evaluate(async () => { while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50)) })
  const r = await page.evaluate(async () => {
    const files = (await (await fetch('precache.json', { cache: 'no-store' })).json()).files as { url: string }[]
    const cache = await caches.open((await caches.keys()).find((k) => /^ironpath-\d/.test(k))!)
    return { want: files.length, have: (await cache.keys()).length, state: (await navigator.serviceWorker.ready).active?.state }
  })
  expect(r.have).toBe(r.want)
  expect(r.state).toBe('activated')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Dag Test' })).toBeVisible()
  expect(errors).toEqual([])
})
