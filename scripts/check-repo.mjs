/**
 * Bewaakt de publieke repository: geen geheimen, geen persoonlijke back-ups, geen onbedoelde of te grote bestanden.
 * Gebruik: node scripts/check-repo.mjs [map]   (standaard: alle bestanden die git volgt)
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { extname } from 'node:path'

const MAX = 500 * 1024
const BIG_OK = new Set([])
const ALLOWED_EXT = new Set(['.ts', '.tsx', '.mjs', '.js', '.json', '.css', '.html', '.md', '.yml', '.svg', '.png', '.cmd', '.webmanifest', '.webp', '.woff2', ''])
const NAMES = [[/(^|\/)\.env(\.|$)/, 'omgevingsbestand met mogelijke geheimen'], [/\.(pem|key|p12|pfx|keystore)$/i, 'sleutelbestand'], [/-\d{2}-\d{2}-\d{4}\.json$/, 'back-up met persoonlijke gegevens'], [/^(dist|coverage|test-results|node_modules)\//, 'gegenereerd bestand']]
const SECRETS = [
  [/-----BEGIN (RSA |EC |OPENSSH |PGP )?PRIVATE KEY/, 'privésleutel'], [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub-token'], [/\bgithub_pat_[A-Za-z0-9_]{40,}/, 'GitHub-token'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS-sleutel'], [/\bsk-[A-Za-z0-9_-]{24,}/, 'API-sleutel'], [/\bAIza[0-9A-Za-z_-]{35}\b/, 'Google-sleutel'], [/\bxox[abprs]-[A-Za-z0-9-]{10,}/, 'Slack-token'], [/\bnpm_[A-Za-z0-9]{36}\b/, 'npm-token'],
  [/(password|passwd|secret|api[_-]?key|token)\s*[:=]\s*['"][^'"\s]{12,}['"]/i, 'mogelijk wachtwoord of sleutel'],
]
/** Testback-ups mogen enkel een verzonnen naam bevatten */
const TEST_NAMES = new Set(['Sam', 'Test'])

export function checkFiles(files, read) {
  const bad = []
  for (const f of files) {
    for (const [re, why] of NAMES) if (re.test(f)) bad.push(`${f}: ${why}`)
    if (!ALLOWED_EXT.has(extname(f)) && !f.split('/').pop().startsWith('.')) bad.push(`${f}: onverwacht bestandstype`)
    const { size, text } = read(f)
    if (size > MAX && !BIG_OK.has(f)) bad.push(`${f}: ${Math.round(size / 1024)} kB, meer dan ${MAX / 1024} kB`)
    if (text === null) continue
    for (const [re, why] of SECRETS) { const m = text.match(re); if (m) bad.push(`${f}:${text.slice(0, m.index).split('\n').length}: ${why}`) }
    const name = extname(f) === '.json' && /"app"\s*:\s*"IronPath"/.test(text) && text.match(/"username"\s*:\s*"([^"]*)"/)
    if (name && !TEST_NAMES.has(name[1])) bad.push(`${f}: back-up met een echte naam`)
  }
  return bad
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  // ook nieuwe, nog niet toegevoegde bestanden (behalve wat .gitignore uitsluit)
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).split('\n').filter(Boolean)
  const bin = new Set(['.png', '.webp', '.woff2'])
  const bad = checkFiles(files, (f) => ({ size: statSync(f).size, text: bin.has(extname(f)) ? null : readFileSync(f, 'utf8') }))
  if (bad.length) { console.error(`Niet geschikt voor een publieke repository:\n- ${bad.join('\n- ')}`); process.exit(1) }
  console.log(`${files.length} bestanden gecontroleerd: geen geheimen, back-ups of onbedoelde bestanden.`)
}
