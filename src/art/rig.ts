/**
 * Tekenrig voor de oefenillustraties.
 *
 * Elke illustratie bestaat uit twee houdingen (positie 1 en 2) van dezelfde figuur.
 * De rig interpoleert ertussen, berekent de gewrichten en tekent alles als SVG.
 * Daardoor hebben alle oefeningen dezelfde stijl en proporties, werken ze offline
 * en kan de beweging echt afgespeeld worden.
 *
 * Hoeken: 0 = omlaag, 90 = naar rechts (kijkrichting), 180 = omhoog, -90 = naar links.
 * Romp (torso): 0 = rechtop, 90 = voorover (hoofd rechts), -90 = op de rug (hoofd links).
 */
export type P = [number, number]

export interface Limb {
  k: 'ik' | 'fk'
  /** ik: x, y — fk: hoek bovenste deel, hoek onderste deel */
  v: [number, number]
  bend?: 1 | -1
  /** verkorting (perspectief) van bovenste en onderste deel */
  s?: [number, number]
  /** hoeken relatief ten opzichte van de romp */
  rel?: boolean
}

export interface Pose {
  hip: P
  torso?: number
  head?: number
  arm: Limb
  arm2?: Limb
  leg: Limb
  leg2?: Limb
  foot?: number
  foot2?: number
  /** romp korter door perspectief (vooraanzicht, voorover gebogen) */
  tl?: number
  /** schouders optrekken (vooraanzicht) */
  shrug?: number
}

export type Muscle =
  | 'borst' | 'schouders' | 'achterschouder' | 'triceps' | 'biceps' | 'onderarm'
  | 'rug' | 'trapezius' | 'onderrug' | 'core' | 'billen' | 'quadriceps'
  | 'hamstrings' | 'kuiten' | 'adductoren' | 'abductoren'

export interface Joints {
  hip: P; sh: P; head: P
  elbow: P; hand: P; elbow2: P; hand2: P
  knee: P; ankle: P; knee2: P; ankle2: P
  toe: P; toe2: P
  torso: number
  /** punt relatief aan de romp: x = naar voren, y = richting hoofd, vanaf de schouder */
  at: (x: number, y: number) => P
  atHip: (x: number, y: number) => P
}

export interface Scene {
  view: 'side' | 'front' | 'back'
  a: Pose
  b: Pose
  muscles: Muscle[]
  back?: (j: Joints, t: number) => string
  mid?: (j: Joints, t: number) => string
  front?: (j: Joints, t: number) => string
  /** punt waarvan de bewegingsrichting met een pijl getoond wordt */
  track?: (j: Joints) => P
  off?: P
  /** rechte pijl van/naar vaste punten, als het gevolgde punt niets zegt */
  arrowTo?: [P, P]
  /** de hele figuur kantelen: hoek in positie 1 en 2, draaipunt in de figuur en plaats in beeld */
  spin?: { a: number; b: number; pivot: P; to: P }
  /** extra uitleg bij de illustratie, bv. een ander gezichtspunt */
  note?: string
  /** bovenaanzicht: geen vloerlijn */
  top?: boolean
  /** ook gespiegeld tonen (vooraanzicht) */
  mirrorArrow?: boolean
}

const L = { torso: 46, neck: 23, ua: 27, fa: 25, th: 38, sh: 35, foot: 15 }
const W = { ua: [7.6, 6.2], fa: [6.2, 4.6], th: [10.5, 7.8], sh: [7.8, 5] } as const
const OUT = 1.7

const rad = (d: number) => (d * Math.PI) / 180
export const dir = (a: number): P => [Math.sin(rad(a)), Math.cos(rad(a))]
export const add = (p: P, d: P, k = 1): P => [p[0] + d[0] * k, p[1] + d[1] * k]
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const n = (x: number) => (Math.round(x * 10) / 10).toString()
export const pt = (p: P) => `${n(p[0])},${n(p[1])}`

export const ik = (x: number, y: number, bend?: 1 | -1, s?: [number, number]): Limb => ({ k: 'ik', v: [x, y], bend, s })
export const fk = (a: number, b: number, s?: [number, number]): Limb => ({ k: 'fk', v: [a, b], s })
export const fkr = (a: number, b: number, s?: [number, number]): Limb => ({ k: 'fk', v: [a, b], s, rel: true })

function mixLimb(a: Limb, b: Limb, t: number): Limb {
  const sa = a.s ?? [1, 1]
  const sb = b.s ?? [1, 1]
  return {
    k: a.k, rel: a.rel, bend: a.bend,
    v: [mix(a.v[0], b.v[0], t), mix(a.v[1], b.v[1], t)],
    s: [mix(sa[0], sb[0], t), mix(sa[1], sb[1], t)],
  }
}

export function mixPose(a: Pose, b: Pose, t: number): Pose {
  const m = (x: number | undefined, y: number | undefined, d: number) => mix(x ?? d, y ?? x ?? d, t)
  return {
    hip: [mix(a.hip[0], b.hip[0], t), mix(a.hip[1], b.hip[1], t)],
    torso: m(a.torso, b.torso, 0),
    head: m(a.head, b.head, 0),
    arm: mixLimb(a.arm, b.arm, t),
    arm2: a.arm2 && b.arm2 ? mixLimb(a.arm2, b.arm2, t) : undefined,
    leg: mixLimb(a.leg, b.leg, t),
    leg2: a.leg2 && b.leg2 ? mixLimb(a.leg2, b.leg2, t) : undefined,
    foot: m(a.foot, b.foot, 90),
    foot2: a.foot2 === undefined ? undefined : m(a.foot2, b.foot2, 90),
    shrug: m(a.shrug, b.shrug, 0),
    tl: m(a.tl, b.tl, 1),
  }
}

/** Waarschuwt tijdens de ontwikkeling voor onbereikbare doelpunten. */
export const reachIssues: string[] = []

function solve(root: P, l: Limb, l1: number, l2: number, defBend: 1 | -1, torso: number, mx = 1): [P, P] {
  const s = l.s ?? [1, 1]
  const A = l1 * s[0]
  const B = l2 * s[1]
  if (l.k === 'fk') {
    const off = l.rel ? torso : 0
    const d1 = dir(l.v[0] - off)
    const d2 = dir(l.v[1] - off)
    const e: P = [root[0] + d1[0] * A * mx, root[1] + d1[1] * A]
    return [e, [e[0] + d2[0] * B * mx, e[1] + d2[1] * B]]
  }
  const dx = l.v[0] - root[0]
  const dy = l.v[1] - root[1]
  const dist = Math.hypot(dx, dy) || 0.001
  const max = A + B - 0.3
  if (dist > max + 2) reachIssues.push(`${pt(root)} -> ${pt(l.v)}: ${n(dist)} > ${n(max)}`)
  const d = Math.min(Math.max(dist, Math.abs(A - B) + 0.3), max)
  const ux = dx / dist
  const uy = dy / dist
  const a = (A * A - B * B + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, A * A - a * a))
  const b = (l.bend ?? defBend) * mx
  const e: P = [root[0] + ux * a + uy * h * b, root[1] + uy * a - ux * h * b]
  return [e, [root[0] + ux * d, root[1] + uy * d]]
}

export function joints(p: Pose, view: Scene['view']): Joints {
  const t = p.torso ?? 0
  const up: P = [Math.sin(rad(t)), -Math.cos(rad(t))]
  const fr: P = [Math.cos(rad(t)), Math.sin(rad(t))]
  const sh0 = add(p.hip, up, L.torso * (p.tl ?? 1))
  if (view === 'side') {
    const sh = sh0
    const hd = t + (p.head ?? 0)
    const head = add(sh, [Math.sin(rad(hd)), -Math.cos(rad(hd))], L.neck)
    const [elbow, hand] = solve(sh, p.arm, L.ua, L.fa, -1, t)
    const [elbow2, hand2] = solve(sh, p.arm2 ?? p.arm, L.ua, L.fa, -1, t)
    const [knee, ankle] = solve(p.hip, p.leg, L.th, L.sh, 1, t)
    const [knee2, ankle2] = solve(p.hip, p.leg2 ?? p.leg, L.th, L.sh, 1, t)
    const toe = add(ankle, dir(p.foot ?? 90), L.foot)
    const toe2 = add(ankle2, dir(p.foot2 ?? p.foot ?? 90), L.foot)
    const at = (x: number, y: number): P => add(add(sh, fr, x), up, y)
    const atHip = (x: number, y: number): P => add(add(p.hip, fr, x), up, y)
    return { hip: p.hip, sh, head, elbow, hand, elbow2, hand2, knee, ankle, knee2, ankle2, toe, toe2, torso: t, at, atHip }
  }
  // voor-/achteraanzicht: hoofdledematen = rechts in beeld, *2 = gespiegeld links in beeld
  const sy = sh0[1] - (p.shrug ?? 0)
  const sR: P = [sh0[0] + 20, sy]
  const sL: P = [sh0[0] - 20, sy]
  const hR: P = [p.hip[0] + 9, p.hip[1]]
  const hL: P = [p.hip[0] - 9, p.hip[1]]
  const abs = (l: Limb, mx: number): Limb => (l.k === 'ik' ? { ...l, v: [p.hip[0] + l.v[0] * mx, l.v[1]] } : l)
  const [elbow, hand] = solve(sR, abs(p.arm, 1), L.ua, L.fa, 1, 0, 1)
  const [elbow2, hand2] = solve(sL, abs(p.arm2 ?? p.arm, -1), L.ua, L.fa, 1, 0, -1)
  const [knee, ankle] = solve(hR, abs(p.leg, 1), L.th, L.sh, 1, 0, 1)
  const [knee2, ankle2] = solve(hL, abs(p.leg2 ?? p.leg, -1), L.th, L.sh, 1, 0, -1)
  const head: P = [sh0[0], sh0[1] - L.neck]
  const at = (x: number, y: number): P => [sh0[0] + x, sh0[1] - y]
  const atHip = (x: number, y: number): P => [p.hip[0] + x, p.hip[1] - y]
  return { hip: p.hip, sh: sh0, head, elbow, hand, elbow2, hand2, knee, ankle, knee2, ankle2, toe: ankle, toe2: ankle2, torso: 0, at, atHip }
}

/* ---------- vormen ---------- */

/** Taps toelopende capsule tussen twee cirkels. */
export function cap(p: P, q: P, r1: number, r2: number): string {
  const dx = q[0] - p[0]
  const dy = q[1] - p[1]
  const d = Math.hypot(dx, dy)
  if (d <= Math.abs(r1 - r2) + 0.01) {
    const c = r1 >= r2 ? p : q
    const r = Math.max(r1, r2)
    return `M${n(c[0] - r)},${n(c[1])}a${n(r)},${n(r)} 0 1 0 ${n(r * 2)},0a${n(r)},${n(r)} 0 1 0 ${n(-r * 2)},0Z`
  }
  const ang = Math.atan2(dy, dx)
  const off = Math.acos((r1 - r2) / d)
  const v = (c: P, r: number, a: number): P => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]
  const p1 = v(p, r1, ang + off)
  const p2 = v(p, r1, ang - off)
  const q1 = v(q, r2, ang + off)
  const q2 = v(q, r2, ang - off)
  const big1 = r1 >= r2 ? 1 : 0
  const big2 = r1 >= r2 ? 0 : 1
  return `M${pt(p2)}L${pt(q2)}A${n(r2)},${n(r2)} 0 ${big2} 1 ${pt(q1)}L${pt(p1)}A${n(r1)},${n(r1)} 0 ${big1} 1 ${pt(p2)}Z`
}

const path = (d: string, fill: string, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`
const circ = (c: P, r: number, fill: string, extra = '') => `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${n(r)}" fill="${fill}"${extra}/>`

const C = {
  ink: 'var(--art-ink)', skin: '#e9b18a', skin2: '#c98d66', shirt: '#f7f9fb', shirt2: '#d5dde5',
  shorts: 'var(--art-shorts)', shorts2: 'var(--art-shorts2)', hair: '#3a2a24', shoe: '#ffffff', shoe2: '#cfd8e0', sole: '#e2533d',
  hot: '#ef4b35',
}

/** Gemarkeerde spier: ovaal binnen een segment. side: +1 = voorkant, -1 = achterkant */
function bulge(p: P, q: P, f: number, side: number, w: number, len: number): string {
  const dx = q[0] - p[0]
  const dy = q[1] - p[1]
  const d = Math.hypot(dx, dy) || 1
  const u: P = [dx / d, dy / d]
  const fr: P = [u[1], -u[0]]
  const c = add(add(p, u, d * f), fr, side * w * 0.42)
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI
  return `<ellipse cx="${n(c[0])}" cy="${n(c[1])}" rx="${n(d * len)}" ry="${n(w * 0.56)}" fill="${C.hot}" transform="rotate(${n(ang)} ${n(c[0])} ${n(c[1])})"/>`
}

function foot(ankle: P, a: number, near: boolean): string {
  const f = dir(a)
  const sole: P = [-f[1], f[0]]
  const heel = add(add(ankle, f, -3.2), sole, 1.6)
  const toe = add(add(ankle, f, 11.5), sole, 2.4)
  const s1 = add(add(ankle, f, -6), sole, 5.4)
  const s2 = add(add(ankle, f, 14.5), sole, 5.4)
  return path(cap(heel, toe, 5 + OUT, 3.8 + OUT), C.ink) +
    path(cap(heel, toe, 5, 3.8), near ? C.shoe : C.shoe2) +
    `<path d="M${pt(s1)}L${pt(s2)}" stroke="${C.sole}" stroke-width="2.4" stroke-linecap="round"/>`
}

function legSide(hip: P, knee: P, ankle: P, fa: number, near: boolean, m: Set<Muscle>): string {
  const [t1, t2] = W.th
  const [s1, s2] = W.sh
  const skin = near ? C.skin : C.skin2
  const mid = add(hip, [knee[0] - hip[0], knee[1] - hip[1]], 0.52)
  let o = path(cap(hip, knee, t1 + OUT, t2 + OUT), C.ink) + path(cap(knee, ankle, s1 + OUT, s2 + OUT), C.ink)
  o += foot(ankle, fa, near)
  o += path(cap(knee, ankle, s1, s2), skin)
  o += path(cap(hip, knee, t1, t2), skin)
  if (near && m.has('kuiten')) o += bulge(knee, ankle, 0.36, -1, 8, 0.3)
  o += path(cap(hip, mid, t1 + 0.6, 9.6), near ? C.shorts : C.shorts2)
  if (near && m.has('quadriceps')) o += bulge(hip, knee, 0.55, 1, 9.5, 0.36)
  if (near && m.has('hamstrings')) o += bulge(hip, knee, 0.56, -1, 9, 0.34)
  return o
}

function armSide(sh: P, el: P, ha: P, near: boolean, m: Set<Muscle>): string {
  const [u1, u2] = W.ua
  const [f1, f2] = W.fa
  const skin = near ? C.skin : C.skin2
  let o = path(cap(sh, el, u1 + OUT, u2 + OUT), C.ink) + path(cap(el, ha, f1 + OUT, f2 + OUT), C.ink) + circ(ha, 5.4 + OUT, C.ink)
  o += path(cap(sh, el, u1, u2), skin) + path(cap(el, ha, f1, f2), skin)
  if (near) {
    if (m.has('biceps')) o += bulge(sh, el, 0.6, 1, 7, 0.32)
    if (m.has('triceps')) o += bulge(sh, el, 0.58, -1, 7, 0.34)
    if (m.has('onderarm')) o += bulge(el, ha, 0.35, 1, 5.5, 0.3)
    if (m.has('schouders') || m.has('achterschouder')) o += circ(add(sh, [el[0] - sh[0], el[1] - sh[1]], 0.1), 6.3, C.hot)
  }
  o += circ(ha, 5.4, skin)
  return o
}

function headSide(j: Joints, p: Pose): string {
  const a = (j.torso + (p.head ?? 0)).toFixed(1)
  const [x, y] = j.head
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${a})">` +
    `<circle r="${14 + OUT}" fill="${C.ink}"/><path d="M12.6,-1l5.2,5.4q.6,1.6-1.6,1.8l-3,.2Z" fill="${C.ink}" stroke="${C.ink}" stroke-width="2.6" stroke-linejoin="round"/>` +
    `<circle r="14" fill="${C.skin}"/><path d="M12.4,-1l4.6,5.2q.2,1-1.2,1l-3.4,.2Z" fill="${C.skin}"/>` +
    `<path d="M13.2,-4.8C12,-13.4 4,-16.4 -4,-15.2C-13,-13.6 -16.4,-5 -14.4,3C-13.6,6.6 -11.4,9 -9,10.2L-5.6,3.4L-3.4,-3.6Q4,-3.4 7.4,-7.6Q10,-5 13.2,-4.8Z" fill="${C.hair}"/>` +
    `<ellipse cx="-3.4" cy="2" rx="2.7" ry="3.6" fill="${C.skin}" stroke="${C.ink}" stroke-width="1.1"/>` +
    `<circle cx="8" cy="0.4" r="1.55" fill="${C.ink}"/><path d="M5.8,-3.4L10.4,-3.2" stroke="${C.hair}" stroke-width="1.7" stroke-linecap="round"/>` +
    `<path d="M7.4,8.2Q9.8,9.2 11.6,7.6" stroke="${C.ink}" stroke-width="1.4" stroke-linecap="round" fill="none"/></g>`
}

function torsoSide(j: Joints, m: Set<Muscle>): string {
  const chest = j.at(1.5, -7)
  const waist = j.atHip(0, 10)
  const hip = j.hip
  const neck = j.at(1, 9)
  let o = path(cap(j.sh, neck, 6 + OUT, 5.4 + OUT), C.ink)
  o += path(cap(chest, waist, 13.6 + OUT, 10.6 + OUT), C.ink) + path(cap(waist, hip, 10.6 + OUT, 11.4 + OUT), C.ink)
  if (m.has('billen')) o += circ(j.atHip(-4.5, -2), 11 + OUT, C.ink)
  o += path(cap(j.sh, neck, 6, 5.4), C.skin)
  o += path(cap(waist, hip, 10.6, 11.4), C.shorts)
  o += path(cap(chest, waist, 13.6, 10.6), C.shirt)
  const el = (x: number, y: number, rx: number, ry: number, rot = 0) => {
    const c = j.at(x, y)
    return `<ellipse cx="${n(c[0])}" cy="${n(c[1])}" rx="${rx}" ry="${ry}" fill="${C.hot}" transform="rotate(${n(j.torso + rot)} ${n(c[0])} ${n(c[1])})"/>`
  }
  if (m.has('borst')) o += el(8, -7, 5.4, 8.6, 6)
  if (m.has('rug')) o += el(-6.6, -13, 4.8, 13, -4)
  if (m.has('trapezius')) o += el(-5, 3, 4.6, 6, -20)
  if (m.has('onderrug')) o += el(-6, -30, 3.8, 9, 2)
  if (m.has('core')) o += el(5.4, -27, 4.4, 11, 3)
  if (m.has('billen')) {
    const c = j.atHip(-4.5, -2)
    o += circ(c, 11, C.shorts) + circ(add(c, [0, 0]), 8, C.hot)
  }
  return o
}

/* ---------- voor-/achteraanzicht ---------- */

function legFront(hip: P, knee: P, ankle: P, mx: number, m: Set<Muscle>, back: boolean): string {
  const [t1, t2] = W.th
  const [s1, s2] = W.sh
  const mid = add(hip, [knee[0] - hip[0], knee[1] - hip[1]], 0.62)
  const f1: P = [ankle[0], ankle[1] + 1]
  const f2: P = [ankle[0] + 3.4 * mx, ankle[1] + 2.4]
  let o = path(cap(hip, knee, t1 - 0.6 + OUT, t2 + OUT), C.ink) + path(cap(knee, ankle, s1 - 0.6 + OUT, s2 + OUT), C.ink)
  o += path(cap(f1, f2, 5.6 + OUT, 5.4 + OUT), C.ink) + path(cap(f1, f2, 5.6, 5.4), C.shoe)
  o += `<path d="M${n(f1[0] - 5.4)},${n(f1[1] + 5.6)}L${n(f2[0] + 5.4)},${n(f1[1] + 5.6)}" stroke="${C.sole}" stroke-width="2.2" stroke-linecap="round"/>`
  o += path(cap(knee, ankle, s1 - 0.6, s2), C.skin) + path(cap(hip, knee, t1 - 0.6, t2), C.skin)
  if (m.has('kuiten') && back) o += bulge(knee, ankle, 0.38, 0, 9, 0.3)
  o += path(cap(hip, mid, t1, 9.4), C.shorts)
  if (m.has('quadriceps')) o += bulge(hip, knee, 0.55, 0, 10, 0.36)
  if (m.has('adductoren')) o += bulge(hip, knee, 0.5, -mx, 8, 0.4)
  if (m.has('abductoren')) o += bulge(hip, knee, 0.3, mx, 8, 0.4)
  return o
}

function armFront(sh: P, el: P, ha: P, m: Set<Muscle>, back: boolean, mx: number): string {
  const [u1, u2] = W.ua
  const [f1, f2] = W.fa
  let o = path(cap(sh, el, u1 + OUT, u2 + OUT), C.ink) + path(cap(sh, el, u1, u2), C.skin)
  if (m.has('biceps') && !back) o += bulge(sh, el, 0.6, 0, 8.5, 0.32)
  if (m.has('triceps')) o += bulge(sh, el, 0.6, back ? 0 : -mx, 7, 0.32)
  if (m.has('schouders') || m.has('achterschouder')) o += circ(add(sh, [el[0] - sh[0], el[1] - sh[1]], 0.08), 6.8, C.hot)
  o += path(cap(el, ha, f1 + OUT, f2 + OUT), C.ink) + circ(ha, 5.4 + OUT, C.ink) + path(cap(el, ha, f1, f2), C.skin)
  if (m.has('onderarm')) o += bulge(el, ha, 0.35, 0, 6.5, 0.28)
  o += circ(ha, 5.4, C.skin)
  return o
}

function torsoFront(j: Joints, p: Pose, m: Set<Muscle>, back: boolean): string {
  const [x, y] = j.sh
  const hy = j.hip[1]
  const s = p.shrug ?? 0
  const T = (o: number) =>
    `M${n(x - 9 - o)},${n(y - 7 - o - s * 0.6)}Q${n(x - 22 - o)},${n(y - 6 - o - s)} ${n(x - 22 - o)},${n(y + 4)}Q${n(x - 19 - o)},${n(y + 20)} ${n(x - 15 - o)},${n(hy - 12)}L${n(x + 15 + o)},${n(hy - 12)}Q${n(x + 19 + o)},${n(y + 20)} ${n(x + 22 + o)},${n(y + 4)}Q${n(x + 22 + o)},${n(y - 6 - o - s)} ${n(x + 9 + o)},${n(y - 7 - o - s * 0.6)}Z`
  const H = (o: number) => `M${n(x - 15 - o)},${n(hy - 14 - o)}h${n(30 + 2 * o)}l4,16q-2,${n(7 + o)} -9,${n(7 + o)}h${n(-20 - 2 * o)}q-7,0 -9,${n(-7 - o)}Z`
  let o = path(H(OUT), C.ink) + path(T(OUT), C.ink)
  o += `<rect x="${n(x - 6.5 - OUT)}" y="${n(y - 16)}" width="${n(13 + 2 * OUT)}" height="14" fill="${C.ink}"/><rect x="${n(x - 6.5)}" y="${n(y - 16)}" width="13" height="14" fill="${C.skin}"/>`
  o += path(H(0), C.shorts) + path(T(0), C.shirt)
  if (!back) o += `<path d="M${n(x - 7.5)},${n(y - 7.4 - s * 0.6)}q7.5,9 15,0Z" fill="${C.skin}"/>`
  const e = (cx: number, cy: number, rx: number, ry: number, r = 0) =>
    `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${rx}" ry="${ry}" fill="${C.hot}" transform="rotate(${r} ${n(cx)} ${n(cy)})"/>`
  if (m.has('borst')) o += e(x - 8.8, y + 7, 7.8, 6, -8) + e(x + 8.8, y + 7, 7.8, 6, 8)
  if (m.has('core')) o += `<rect x="${n(x - 6.5)}" y="${n(y + 16)}" width="13" height="17" rx="5" fill="${C.hot}"/>`
  if (m.has('rug')) o += `<path d="M${n(x - 3)},${n(y + 32)}Q${n(x - 17)},${n(y + 24)} ${n(x - 18)},${n(y + 5)}Q${n(x - 9)},${n(y + 5)} ${n(x - 3)},${n(y + 10)}ZM${n(x + 3)},${n(y + 32)}Q${n(x + 17)},${n(y + 24)} ${n(x + 18)},${n(y + 5)}Q${n(x + 9)},${n(y + 5)} ${n(x + 3)},${n(y + 10)}Z" fill="${C.hot}"/>`
  if (m.has('trapezius')) o += `<path d="M${n(x - 6)},${n(y - 11)}Q${n(x - 8)},${n(y - 5 - s)} ${n(x - 17)},${n(y - 3 - s)}L${n(x)},${n(y + (back ? 14 : 3))}L${n(x + 17)},${n(y - 3 - s)}Q${n(x + 8)},${n(y - 5 - s)} ${n(x + 6)},${n(y - 11)}Z" fill="${C.hot}"/>`
  return o
}

function headFront(j: Joints, back: boolean): string {
  const [x, y] = j.head
  let o = `<g transform="translate(${n(x)} ${n(y)})"><ellipse cx="0" cy="0" rx="${13 + OUT}" ry="${14.4 + OUT}" fill="${C.ink}"/>` +
    `<ellipse cx="-13" cy="1.6" rx="${2.6 + 1.2}" ry="${3.6 + 1.2}" fill="${C.ink}"/><ellipse cx="13" cy="1.6" rx="${2.6 + 1.2}" ry="${3.6 + 1.2}" fill="${C.ink}"/>` +
    `<ellipse cx="-13" cy="1.6" rx="2.6" ry="3.6" fill="${C.skin}"/><ellipse cx="13" cy="1.6" rx="2.6" ry="3.6" fill="${C.skin}"/>` +
    `<ellipse cx="0" cy="0" rx="13" ry="14.4" fill="${C.skin}"/>`
  if (back) o += `<path d="M-13.2,3.4C-15,-10 -8,-16 0,-16S15,-10 13.2,3.4C12,8 9,9.6 7,10H-7C-9,9.6 -12,8 -13.2,3.4Z" fill="${C.hair}"/>`
  else o += `<path d="M-13.2,-1C-15,-11 -8,-16.4 0,-16.4S15,-11 13.2,-1C11.4,-3 11,-6 10,-8Q4,-4.6 -5,-7.4Q-10,-7 -13.2,-1Z" fill="${C.hair}"/>` +
    `<circle cx="-5" cy="0.6" r="1.6" fill="${C.ink}"/><circle cx="5" cy="0.6" r="1.6" fill="${C.ink}"/>` +
    `<path d="M-7.4,-3.2h4.6M2.8,-3.2h4.6" stroke="${C.hair}" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M-3.4,7.6Q0,9.6 3.4,7.6" stroke="${C.ink}" stroke-width="1.4" stroke-linecap="round" fill="none"/>`
  return o + '</g>'
}

/* ---------- pijl ---------- */

function arrow(s: Scene): string {
  if (!s.track && !s.arrowTo) return ''
  const N = 14
  const off = s.off ?? [0, 0]
  const pts: P[] = []
  if (s.arrowTo) for (let i = 0; i <= N; i++) pts.push([mix(s.arrowTo[0][0], s.arrowTo[1][0], i / N), mix(s.arrowTo[0][1], s.arrowTo[1][1], i / N)])
  else for (let i = 0; i <= N; i++) pts.push(add(s.track!(joints(mixPose(s.a, s.b, 0.06 + (i / N) * 0.88), s.view)), off))
  const draw = (q: P[]) => {
    const e = q[N]
    const b = q[N - 3]
    const a = Math.atan2(e[1] - b[1], e[0] - b[0])
    const w = (d: number): P => [e[0] - Math.cos(a + d) * 10, e[1] - Math.sin(a + d) * 10]
    const line = 'M' + q.map(pt).join('L')
    const tip = `M${pt(w(0.62))}L${pt(e)}L${pt(w(-0.62))}`
    const st = 'fill="none" stroke-linecap="round" stroke-linejoin="round"'
    return `<path d="${line}${tip}" ${st} stroke="var(--art-bg)" stroke-width="8"/><path d="${line}${tip}" ${st} stroke="var(--art-arrow)" stroke-width="4"/>`
  }
  let o = draw(pts)
  if (s.mirrorArrow) o += draw(pts.map(([x, y]) => [320 - x, y] as P))
  return o
}

/** Tekent de binnenkant van de SVG (viewBox 0 0 320 240). */
export function renderScene(s: Scene, t: number, withArrow = true): string {
  const p = mixPose(s.a, s.b, t)
  const j = joints(p, s.view)
  const m = new Set(s.muscles)
  let o = s.top ? '' : `<path d="M18,214H302" stroke="var(--art-floor)" stroke-width="3" stroke-linecap="round"/>`
  o += s.back?.(j, t) ?? ''
  if (s.spin) {
    const { a, b, pivot, to } = s.spin
    o += `<g transform="translate(${pt(to)}) rotate(${n(mix(a, b, t))}) translate(${n(-pivot[0])},${n(-pivot[1])})">`
  }
  if (s.view === 'side') {
    o += armSide(j.sh, j.elbow2, j.hand2, false, m)
    o += legSide(j.hip, j.knee2, j.ankle2, p.foot2 ?? p.foot ?? 90, false, m)
    o += torsoSide(j, m) + headSide(j, p)
    o += legSide(j.hip, j.knee, j.ankle, p.foot ?? 90, true, m)
    o += s.mid?.(j, t) ?? ''
    o += armSide(j.sh, j.elbow, j.hand, true, m)
  } else {
    const back = s.view === 'back'
    const x = j.hip[0]
    const hy = j.hip[1]
    const sy = j.sh[1] - (p.shrug ?? 0)
    o += legFront([x - 9, hy], j.knee2, j.ankle2, -1, m, back) + legFront([x + 9, hy], j.knee, j.ankle, 1, m, back)
    o += torsoFront(j, p, m, back) + headFront(j, back)
    o += s.mid?.(j, t) ?? ''
    o += armFront([x - 20, sy], j.elbow2, j.hand2, m, back, -1) + armFront([x + 20, sy], j.elbow, j.hand, m, back, 1)
  }
  if (s.spin) o += '</g>'
  o += s.front?.(j, t) ?? ''
  if (withArrow) o += arrow(s)
  return o
}
