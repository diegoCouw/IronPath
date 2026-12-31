/** Maakt na de build version.json (updatecontrole + changelog) en precache.json (bestandslijst met hashes). */
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { parseChangelog } from './changelog.mjs'
import { appVersion } from './version.mjs'

const dist = new URL('../dist/', import.meta.url).pathname
const version = appVersion()
const changelog = parseChangelog(readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'))
if (!changelog.some((r) => r.version === version.split('+')[0] && r.changes.length)) {
  console.error(`CHANGELOG.md heeft geen wijzigingen voor versie ${version.split('+')[0]}.`)
  process.exit(1)
}

const SKIP = new Set(['sw.js', 'version.json', 'precache.json', '.nojekyll'])
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => relative(dist, join(f.parentPath, f.name)).split(sep).join('/'))
  .filter((f) => !SKIP.has(f))
  .sort()
  .map((url) => ({ url, hash: createHash('sha256').update(readFileSync(join(dist, url))).digest('hex') }))

writeFileSync(join(dist, 'version.json'), JSON.stringify({ version, builtAt: new Date().toISOString(), changelog }))
writeFileSync(join(dist, 'precache.json'), JSON.stringify({ version, files }))
writeFileSync(join(dist, '.nojekyll'), '')
console.log(`IronPath ${version}: ${files.length} bestanden voor offline gebruik`)
