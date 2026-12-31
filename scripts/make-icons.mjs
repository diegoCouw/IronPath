/** Genereert alle app-iconen uit één tekening. Gebruik: npm run icons */
import { mkdirSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const mark = (s = 1) => `<g transform="translate(50 50) scale(${s}) translate(-50 -50)">
  <rect x="7" y="45.5" width="86" height="9" rx="4.5" fill="#c3ced8"/>
  <rect x="19.5" y="35" width="14.5" height="30" rx="5" fill="#f0b532"/>
  <rect x="38" y="25" width="14.5" height="50" rx="5" fill="#4f93ea"/>
  <rect x="56.5" y="13" width="16" height="74" rx="5" fill="#ee5240"/>
  <rect x="76.5" y="37" width="7.5" height="26" rx="3.2" fill="#f1f5f8"/>
</g>`
const svg = (s, bg = '<rect width="100" height="100" fill="#18242f"/>') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${bg}${mark(s)}</svg>`
const out = new URL('../public/icons/', import.meta.url).pathname
mkdirSync(out, { recursive: true })
const png = (name, size, s) => sharp(Buffer.from(svg(s)), { density: 72 * (size / 100) * 2 }).resize(size, size).flatten({ background: '#18242f' }).png({ compressionLevel: 9 }).toFile(out + name)
await Promise.all([
  png('apple-touch-icon.png', 180, 0.86), png('icon-192.png', 192, 0.86), png('icon-512.png', 512, 0.86),
  png('icon-maskable-512.png', 512, 0.68), png('icon-32.png', 32, 1),
])
writeFileSync(out + 'icon.svg', svg(1, '<rect width="100" height="100" rx="22" fill="#18242f"/>'))
