/** Eén bron voor de versie: package.json (MAJOR.MINOR.PATCH) + korte commit. */
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

/** Tijdstip van de commit: zo kan de app een oudere publicatie herkennen, ook bij hetzelfde versienummer. */
export function builtAt() {
  if (process.env.APP_BUILT_AT) return process.env.APP_BUILT_AT
  try { return new Date(execSync('git show -s --format=%cI HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()).toISOString() } catch { return new Date(0).toISOString() }
}

export function appVersion() {
  if (process.env.APP_VERSION) return process.env.APP_VERSION
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  let commit = process.env.GITHUB_SHA?.slice(0, 7)
  if (!commit) try { commit = execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() } catch { commit = 'lokaal' }
  return `${version}+${commit}`
}
