// Ontwikkelhulp: rendert alle illustraties naar één PNG om ze visueel te controleren.
// Gebruik: npx vite-node scripts/contact-sheet.ts [licht|donker] [filter,filter]
import sharp from 'sharp'
import { SCENES } from '../src/art/scenes'
import { reachIssues, renderScene } from '../src/art/rig'
const [mode = 'licht', filter, scale = '1'] = process.argv.slice(2)
const V: Record<string, string> = mode === 'licht'
  ? { bg: '#dfe7ee', ink: '#1b2733', steel: '#8b9bab', pad: '#4a6078', plate: '#3a4a5b', floor: '#b4c2cf', arrow: '#1668d8', shorts2: '#22344a', shorts: '#31475d' }
  : { bg: '#2c3e50', ink: '#0c141c', steel: '#9fb0c0', pad: '#66809a', plate: '#5b7084', floor: '#4a6176', arrow: '#ffc23d', shorts2: '#3c5672', shorts: '#4f7093' }
const keys = Object.keys(SCENES).filter((k) => !filter || filter.split(',').includes(k))
const cols = Math.min(6, keys.length * 2)
const w = 320, h = 256
let body = ''
keys.forEach((k, i) => [0, 1].forEach((t, z) => {
  const c = (i * 2 + z) % cols, r = Math.floor((i * 2 + z) / cols)
  const before = reachIssues.length
  body += `<svg x="${c * w}" y="${r * h}" width="${w}" height="${h}" viewBox="0 0 320 256"><rect width="318" height="238" fill="${V.bg}"/>${renderScene(SCENES[k], t, t === 0)}<text x="6" y="252" font-size="13" font-family="Arial">${k} ${t}</text></svg>`
  for (const x of reachIssues.slice(before)) console.log(k, t, x)
}))
const H = Math.ceil((keys.length * 2) / cols) * h
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * w * +scale}" height="${H * +scale}" viewBox="0 0 ${cols * w} ${H}"><rect width="100%" height="100%" fill="#fff"/>${body}</svg>`
for (const [k, v] of Object.entries(V)) svg = svg.replaceAll(`var(--art-${k})`, v)
await sharp(Buffer.from(svg)).png().toFile('/tmp/sheet.png')
console.log(keys.length, 'illustraties')
