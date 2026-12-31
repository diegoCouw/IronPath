/**
 * Controleert de gebouwde app vóór publicatie. Alles wat hier faalt, zou op de iPhone een kapotte of niet-bijwerkbare app geven.
 * Gebruik: node scripts/check-dist.mjs [map]
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/** Grenzen in kB. Waarschuwing = bekijken; fout = niet publiceren. */
const BUDGET = { warn: 1100, fail: 2000 }

export function checkDist(dir) {
  const bad = []
  const warn = []
  const has = (f) => existsSync(join(dir, f)) && statSync(join(dir, f)).isFile()
  const read = (f) => readFileSync(join(dir, f), 'utf8')
  const need = ['index.html', 'sw.js', 'manifest.webmanifest', 'version.json', 'precache.json', '.nojekyll', 'icons/apple-touch-icon.png']
  for (const f of need) if (!has(f)) bad.push(`${f} ontbreekt`)
  if (bad.length) return { bad, warn, info: {} }

  // versie en offline bestandslijst
  const version = JSON.parse(read('version.json'))
  const pre = JSON.parse(read('precache.json'))
  if (!/^\d+\.\d+\.\d+\+[\w]+$/.test(version.version)) bad.push(`ongeldig versienummer: ${version.version}`)
  if (pre.version !== version.version) bad.push('version.json en precache.json hebben een andere versie')
  if (version.changelog[0]?.version !== version.version.split('+')[0]) bad.push('de nieuwste versie staat niet bovenaan in de changelog')
  if (Number.isNaN(Date.parse(version.builtAt))) bad.push('builtAt is geen datum')
  const skip = new Set(['sw.js', 'version.json', 'precache.json', '.nojekyll'])
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => relative(dir, join(f.parentPath, f.name)).split(sep).join('/'))
  const listed = new Map(pre.files.map((f) => [f.url, f.hash]))
  for (const f of files) if (!skip.has(f) && !listed.has(f)) bad.push(`${f} zit niet in de offline bestandslijst`)
  for (const [f, hash] of listed) {
    if (!has(f)) bad.push(`${f} staat in de offline lijst maar bestaat niet`)
    else if (createHash('sha256').update(readFileSync(join(dir, f))).digest('hex') !== hash) bad.push(`${f}: hash klopt niet`)
    if (skip.has(f)) bad.push(`${f} mag nooit in de offline lijst`)
  }

  // interne verwijzingen: alles relatief, zodat het werkt op /IronPath/
  const html = read('index.html')
  const css = files.filter((f) => f.endsWith('.css'))
  const refs = [...[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => ['index.html', m[1], '']), ...css.flatMap((f) => [...read(f).matchAll(/url\(([^)]+)\)/g)].map((m) => [f, m[1].replace(/["']/g, ''), 'assets/']))]
  for (const [from, ref, base] of refs) {
    if (/^(data:|#)/.test(ref)) continue
    if (/^([a-z]+:)?\/\//.test(ref)) bad.push(`${from} verwijst naar buiten: ${ref}`)
    else if (ref.startsWith('/')) bad.push(`${from}: absoluut pad werkt niet op GitHub Pages: ${ref}`)
    else if (!has(join(base, ref.split(/[?#]/)[0]).split(sep).join('/'))) bad.push(`${from}: kapotte verwijzing ${ref}`)
  }
  for (const f of files.filter((x) => x.endsWith('.js') && x !== 'sw.js')) for (const m of read(f).matchAll(/import\(\s*["'`]([^"'`]+)["'`]\s*\)/g))
    if (!has(join('assets', m[1]).split(sep).join('/'))) bad.push(`${f}: kapotte import ${m[1]}`)
  if (!/Content-Security-Policy/.test(html)) bad.push('index.html heeft geen Content-Security-Policy')

  // manifest en iconen
  const m = JSON.parse(read('manifest.webmanifest'))
  for (const [k, v] of Object.entries({ start_url: './', scope: './', display: 'standalone', name: 'IronPath' })) if (m[k] !== v) bad.push(`manifest: ${k} is ${m[k]}, verwacht ${v}`)
  for (const i of m.icons) {
    if (!has(i.src)) { bad.push(`manifest: ${i.src} ontbreekt`); continue }
    const b = readFileSync(join(dir, i.src))
    if (`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}` !== i.sizes) bad.push(`manifest: ${i.src} is geen ${i.sizes}`)
  }
  if (!m.icons.some((i) => i.sizes === '512x512' && i.purpose.includes('maskable'))) bad.push('manifest: maskable icoon ontbreekt')

  // service worker: updates enkel na bevestiging
  const sw = read('sw.js')
  if ((sw.match(/skipWaiting\(\)/g) ?? []).length !== 1 || !/ACTIVATE_WORKER'\) self\.skipWaiting/.test(sw)) bad.push('sw.js: skipWaiting mag enkel na bevestiging door de gebruiker')
  for (const f of ['version.json', 'precache.json']) if (!sw.includes(`'${f}'`)) bad.push(`sw.js: ${f} moet altijd vers van het net komen`)

  const kb = Math.round(files.reduce((n, f) => n + statSync(join(dir, f)).size, 0) / 1024)
  if (kb > BUDGET.fail) bad.push(`de app is ${kb} kB, meer dan ${BUDGET.fail} kB`)
  else if (kb > BUDGET.warn) warn.push(`de app is ${kb} kB, meer dan ${BUDGET.warn} kB`)
  return { bad, warn, info: { version: version.version, files: files.length, kb } }
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const { bad, warn, info } = checkDist(process.argv[2] ?? new URL('../dist/', import.meta.url).pathname)
  for (const w of warn) console.log(process.env.GITHUB_ACTIONS ? `::warning::${w}` : `Let op: ${w}`)
  if (bad.length) { console.error(`De build is niet klaar voor publicatie:\n- ${bad.join('\n- ')}`); process.exit(1) }
  console.log(`Build ${info.version} in orde: ${info.files} bestanden, ${info.kb} kB.`)
}
