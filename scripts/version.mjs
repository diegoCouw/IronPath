/** Eén bron voor de versie: package.json (MAJOR.MINOR.PATCH) + korte commit. */
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

export function appVersion() {
  if (process.env.APP_VERSION) return process.env.APP_VERSION
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  let commit = process.env.GITHUB_SHA?.slice(0, 7)
  if (!commit) try { commit = execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() } catch { commit = 'lokaal' }
  return `${version}+${commit}`
}
