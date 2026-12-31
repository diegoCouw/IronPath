import { test as base, expect, type Page } from '@playwright/test'
// @ts-expect-error eenvoudig JS-hulpscript
import { serve } from './server.mjs'

export interface Site { url: string; state: { dir: string; broken: string | null }; close: () => Promise<void> }
export const test = base.extend<{ site: Site; app: Page }>({
  site: async ({}, use) => { const s: Site = await serve(); await use(s); await s.close() },
  app: async ({ page, site }, use) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(site.url)
    await setup(page)
    await use(page)
    expect(errors, 'geen JavaScript-fouten').toEqual([])
  },
})
export { expect }

export async function setup(p: Page, name = 'Sam') {
  await p.getByLabel('Gebruikersnaam').fill(name)
  await p.getByLabel(/Geboortedatum/).fill('1992-05-14')
  await p.getByLabel(/^Lengte/).fill('180')
  await p.getByRole('button', { name: 'Beginnen' }).click()
  await expect(p.getByRole('heading', { name: `Dag ${name}` })).toBeVisible()
}
export const go = (p: Page, h: string) => p.evaluate((x) => { location.hash = x }, h)
export const tab = (p: Page, name: string) => p.getByRole('navigation').getByRole('link', { name: new RegExp(`^${name}( ?Update beschikbaar)?$`) }).click()
export async function measure(p: Page, date: string, kg: string, fat: string, waist = '') {
  await tab(p, 'Metingen')
  await p.getByRole('link', { name: 'Meting', exact: true }).click()
  await p.getByLabel('Datum').fill(date)
  await p.getByRole('textbox', { name: 'Gewicht' }).fill(kg)
  await p.getByRole('textbox', { name: 'Vetpercentage' }).fill(fat)
  if (waist) await p.getByLabel(/Tailleomtrek/).fill(waist)
  await p.getByRole('button', { name: 'Meting bewaren' }).click()
  await expect(p.getByRole('heading', { name: 'Metingen', exact: true })).toBeVisible()
}
export async function start(p: Page, cat: string, day: string) {
  await tab(p, 'Training')
  await p.getByRole('link', { name: cat }).first().click()
  await p.getByRole('link', { name: `${cat} ${day}` }).click()
  await p.getByRole('button', { name: 'Training starten' }).click()
  await expect(p.locator('.tile').first()).toBeVisible()
}
export async function log(p: Page, name: string, sets: [string | null, string][]) {
  await p.locator('.tile').filter({ hasText: name }).locator('a').click()
  for (const [i, [kg, reps]] of sets.entries()) {
    await p.getByRole('button', { name: 'Set toevoegen' }).click()
    if (kg !== null) await p.getByLabel(`Set ${i + 1} gewicht`, { exact: true }).fill(kg)
    await p.getByLabel(new RegExp(`^Set ${i + 1} (herhalingen|seconden)$`)).fill(reps)
  }
  await p.getByRole('button', { name: 'Oefening klaar' }).click()
  await expect(p.locator('.tile').filter({ hasText: name })).toHaveClass(/done/)
}
export async function finish(p: Page) {
  await p.getByRole('button', { name: 'Training afronden' }).click()
  await p.getByRole('button', { name: 'Afronden', exact: true }).click()
  await expect(p.getByRole('heading', { name: 'Had je ergens last van?' })).toBeVisible()
}
