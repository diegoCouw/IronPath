/** Toestellen en materiaal, als SVG-fragmenten in dezelfde lijnstijl als de figuur. */
import { add, dir, pt, type P } from './rig'

const n = (x: number) => (Math.round(x * 10) / 10).toString()
const INK = 'var(--art-ink)'
const STEEL = 'var(--art-steel)'
const PAD = 'var(--art-pad)'
const PLATE = 'var(--art-plate)'
const HUB = '#cdd6de'

const tube = (d: string, w: number, c = STEEL) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 3.2}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`

/** Stalen buis langs punten */
export const bar = (pts: P[], w = 4) => tube('M' + pts.map(pt).join('L'), w)
/** Gestoffeerd kussen */
export const pad = (a: P, b: P, w = 9) => tube(`M${pt(a)}L${pt(b)}`, w, PAD)
export const cable = (a: P, b: P) => `<path d="M${pt(a)}L${pt(b)}" stroke="${INK}" stroke-width="2.2"/>`

/** Halterschijf, van opzij gezien (kop van de stang) */
export const disc = (c: P, r = 20) =>
  `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${r}" fill="${PLATE}" stroke="${INK}" stroke-width="1.8"/>` +
  `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${n(r * 0.68)}" fill="none" stroke="${INK}" stroke-opacity=".45" stroke-width="1.6"/>` +
  `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${n(Math.max(3.4, r * 0.22))}" fill="${HUB}" stroke="${INK}" stroke-width="1.4"/>`
export const hub = (c: P) => `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="3.4" fill="${HUB}" stroke="${INK}" stroke-width="1.4"/>`

/** Dumbbell in de lengte, hoek in graden (0 = horizontaal) */
export const db = (c: P, ang = 0) =>
  `<g transform="translate(${n(c[0])} ${n(c[1])}) rotate(${n(ang)})"><rect x="-13" y="-2.4" width="26" height="4.8" fill="${HUB}" stroke="${INK}" stroke-width="1.6"/>` +
  `<rect x="-17" y="-8" width="9" height="16" rx="2.6" fill="${PLATE}" stroke="${INK}" stroke-width="1.8"/><rect x="8" y="-8" width="9" height="16" rx="2.6" fill="${PLATE}" stroke="${INK}" stroke-width="1.8"/></g>`
/** Dumbbell, kopse kant */
export const dbEnd = (c: P) =>
  `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="9" fill="${PLATE}" stroke="${INK}" stroke-width="1.8"/><circle cx="${n(c[0])}" cy="${n(c[1])}" r="3" fill="${HUB}" stroke="${INK}" stroke-width="1.2"/>`

/** Lange halter in vooraanzicht */
export const barbell = (cx: number, y: number, half = 92, r = 21) => {
  const p = (x: number, h: number, w: number) => `<rect x="${n(x - w / 2)}" y="${n(y - h)}" width="${w}" height="${n(h * 2)}" rx="3" fill="${PLATE}" stroke="${INK}" stroke-width="1.8"/>`
  return bar([[cx - half, y], [cx + half, y]], 3.4) + [-1, 1].map((s) => p(cx + s * (half - 14), r, 8) + p(cx + s * (half - 23), r, 8)).join('')
}

/** Vlakke bank, pads bovenkant op y */
export const bench = (x1: number, x2: number, y: number) =>
  bar([[x1 + 14, y + 8], [x1 + 14, 210]]) + bar([[x2 - 14, y + 8], [x2 - 14, 210]]) + pad([x1, y + 5], [x2, y + 5], 9)

/** Zit met rugleuning achter de romp; volgt de hoek van de romp */
export const seat = (hip: P, torso: number, o: { back?: number; seat?: number; post?: number } = {}) => {
  const t = (torso * Math.PI) / 180
  const up: P = [Math.sin(t), -Math.cos(t)]
  const fr: P = [Math.cos(t), Math.sin(t)]
  const b0 = add(add(hip, fr, -19), up, 2)
  const b1 = add(b0, up, o.back ?? 56)
  const sy = hip[1] + 17
  const px = o.post ?? hip[0] + 6
  let s = bar([[px, sy], [px, 208]], 5) + bar([[px - 20, 210], [px + 20, 210]], 4)
  if (o.back !== 0) s += bar([add(b0, up, 14), [px, sy + 14]], 4) + pad(b0, b1, 8)
  return s + pad([hip[0] - 10, sy], [hip[0] + (o.seat ?? 24), sy], 8)
}

/** Zit in vooraanzicht */
export const seatFront = (cx: number, hipY: number, back = true) =>
  bar([[cx, hipY + 16], [cx, 208]], 6) + bar([[cx - 24, 210], [cx + 24, 210]], 4) +
  (back ? `<rect x="${cx - 19}" y="${hipY - 66}" width="38" height="72" rx="8" fill="${PAD}" stroke="${INK}" stroke-width="1.8"/>` : '') +
  `<rect x="${cx - 24}" y="${hipY + 4}" width="48" height="14" rx="6" fill="${PAD}" stroke="${INK}" stroke-width="1.8"/>`

/** Kabelstation: kolom met gewichtenblok en katrol. t laat het gewicht meebewegen. */
export const tower = (x: number, pulley: P, t: number, top = 24) => {
  const lift = t * 22
  const y0 = 150 - lift
  let blocks = ''
  for (let i = 0; i < 4; i++) blocks += `<rect x="${x - 9}" y="${n(y0 + i * 8)}" width="18" height="7" rx="1.6" fill="${PLATE}" stroke="${INK}" stroke-width="1.3"/>`
  let rest = ''
  for (let i = 0; i < 3; i++) rest += `<rect x="${x - 9}" y="${182 + i * 8}" width="18" height="7" rx="1.6" fill="${PLATE}" stroke="${INK}" stroke-width="1.3"/>`
  return bar([[x - 13, 208], [x - 13, top], [x + 13, top], [x + 13, 208]], 4) + cable([x, top], [x, y0]) + rest + blocks +
    bar([[x + (pulley[0] < x ? -13 : 13), pulley[1]], pulley], 3.4) + wheel(pulley)
}
export const wheel = (c: P, r = 6) => `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${r}" fill="${HUB}" stroke="${INK}" stroke-width="1.8"/><circle cx="${n(c[0])}" cy="${n(c[1])}" r="1.6" fill="${INK}"/>`

/** Touw met knopen */
export const rope = (from: P, to: P) => {
  const l = add(to, [-3, 7])
  return `<path d="M${pt(from)}L${pt(to)}L${pt(l)}" fill="none" stroke="${INK}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${n(l[0])}" cy="${n(l[1])}" r="3.6" fill="${HUB}" stroke="${INK}" stroke-width="1.4"/>`
}
export const grip = (c: P, ang = 0, len = 11) => {
  const d = dir(ang)
  return bar([add(c, d, len), add(c, d, -len)], 4)
}
export const roller = (c: P, r = 7) => `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${r}" fill="${PAD}" stroke="${INK}" stroke-width="1.8"/><circle cx="${n(c[0])}" cy="${n(c[1])}" r="1.8" fill="${HUB}"/>`
export const mat = (x1: number, x2: number) => tube(`M${x1},212H${x2}`, 4, PAD)
export const block = (x: number, y: number, w: number) => `<rect x="${n(x)}" y="${n(y)}" width="${w}" height="${n(213 - y)}" rx="3" fill="${PAD}" stroke="${INK}" stroke-width="1.8"/>`

/** Kettlebell; de hand houdt het handvat vast. ang: 0 = hangt recht naar beneden */
export const kb = (hand: P, ang = 0) =>
  `<g transform="translate(${n(hand[0])} ${n(hand[1])}) rotate(${n(ang)})"><path d="M-6,1C-8,-5 8,-5 6,1L8,9H-8Z" fill="none" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M-6,1C-8,-5 8,-5 6,1L8,9H-8Z" fill="none" stroke="${STEEL}" stroke-width="3.8" stroke-linejoin="round"/>` +
  `<circle cx="0" cy="17" r="11" fill="${PLATE}" stroke="${INK}" stroke-width="1.8"/><circle cx="0" cy="17" r="4.4" fill="none" stroke="${INK}" stroke-opacity=".5" stroke-width="1.5"/></g>`
export const ball = (c: P, r = 12) => `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${r}" fill="${PAD}" stroke="${INK}" stroke-width="1.8"/><path d="M${n(c[0] - r * 0.8)},${n(c[1] - r * 0.3)}Q${n(c[0])},${n(c[1] + r * 0.4)} ${n(c[0] + r * 0.8)},${n(c[1] - r * 0.3)}" fill="none" stroke="${INK}" stroke-opacity=".5" stroke-width="1.5"/>`
/** Weerstandsband */
export const band = (...pts: P[]) => tube('M' + pts.map(pt).join('L'), 2.6, '#f2b632')
/** Rail van de Smith machine, achter de figuur */
export const smithRail = (x: number, top = 26) => bar([[x, 209], [x, top]], 5) + bar([[x - 16, 210], [x + 16, 210]], 4) + bar([[x - 10, top], [x + 10, top]], 4)
/** Haak waarmee de stang aan de rail vastzit */
export const smithHook = (c: P) => `<rect x="${n(c[0] - 6)}" y="${n(c[1] - 9)}" width="12" height="18" rx="3" fill="${STEEL}" stroke="${INK}" stroke-width="1.8"/>`
export const wall = (x: number, w = 18) => `<rect x="${x}" y="40" width="${w}" height="173" fill="${PAD}" stroke="${INK}" stroke-width="1.8"/>`
export const post = (x: number, y: number) => bar([[x, 209], [x, y]], 5) + bar([[x - 14, 210], [x + 14, 210]], 4)
