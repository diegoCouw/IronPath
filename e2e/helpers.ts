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

/** Zet n afgeronde trainingen rechtstreeks in de database, de nieuwste van gisteren (id s0 … s{n-1}). */
export const seedHistory = (p: Page, n: number) => p.evaluate(async (n) => {
  const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('ironpath'); o.onsuccess = () => r(o.result) })
  const tx = db.transaction(['sessions', 'programs', 'exercises'], 'readwrite')
  const all = <T>(s: string) => new Promise<T[]>((r) => { const q = tx.objectStore(s).getAll(); q.onsuccess = () => r(q.result as T[]) })
  const programs = (await all<{ id: string; name: string; category: string; day: string; items: { exerciseId: string }[] }>('programs'))
  const ex = new Map((await all<{ id: string; name: string; muscle: string; art: string; load: string; unit: string }>('exercises')).map((e) => [e.id, e]))
  for (let i = 0; i < n; i++) {
    const g = programs[i % programs.length]
    const t = new Date(Date.now() - (n - i) * 26 * 3600000)
    const e = new Date(+t + 3600000).toISOString()
    tx.objectStore('sessions').put({
      id: `s${i}`, programId: g.id, title: g.name, category: g.category, day: g.day, startedAt: t.toISOString(), endedAt: e, outcome: 'completed', plan: null, updatedAt: e, cardio: [], complaints: [], notes: [],
      exercises: g.items.map((it, k) => { const x = ex.get(it.exerciseId)!; return { id: `s${i}e${k}`, exerciseId: x.id, name: x.name, muscle: x.muscle, art: x.art, load: x.load, unit: x.unit, variantId: null, variant: '', status: 'done', note: '', sets: [0, 1, 2, 3].map((z) => ({ id: `s${i}-${k}-${z}`, weightKg: 40 + (i % 50), reps: 8 + z })) } }),
    })
  }
  await new Promise<void>((r) => { tx.oncomplete = () => r() })
  db.close()
}, n)
