/** Vat coverage/coverage-summary.json samen per onderdeel, als Markdown-tabel voor GitHub en voor in de terminal. */
import { existsSync, readFileSync } from 'node:fs'
const file = 'coverage/coverage-summary.json'
if (!existsSync(file)) { console.log('Geen dekkingsgegevens.'); process.exit(0) }
const PARTS = [
  ['Reeksen en volgende training', /src\/lib\/plans\.ts$/], ['Sessies en vergelijken', /src\/lib\/session\.ts$/], ['Database en migraties', /src\/db\//],
  ['Back-up en noodback-up', /src\/lib\/(backup|backup-info|rescue)\.ts$/], ['Lichaamsberekeningen', /src\/lib\/body\.ts$/], ['Oefeningen, schema’s en richtlijnen', /src\/data\//],
  ['Illustraties', /src\/art\//], ['Overige logica', /src\/lib\/(?!plans|session|backup|rescue|body)/], ['Schermen (ook gedekt door de schermtests)', /src\/(pages|ui)\/|src\/App/],
]
const all = Object.entries(JSON.parse(readFileSync(file, 'utf8'))).filter(([f]) => f !== 'total')
const pct = (list, k) => { const c = list.reduce((n, [, x]) => n + x[k].covered, 0); const t = list.reduce((n, [, x]) => n + x[k].total, 0); return t ? `${((c / t) * 100).toFixed(1)} %` : '–' }
console.log('### Testdekking per onderdeel\n\n| Onderdeel | Regels | Vertakkingen | Functies |\n|---|---:|---:|---:|')
for (const [name, re] of [...PARTS, ['**Totaal**', /./]]) { const l = all.filter(([f]) => re.test(f.replaceAll('\\', '/'))); console.log(`| ${name} | ${pct(l, 'lines')} | ${pct(l, 'branches')} | ${pct(l, 'functions')} |`) }
