/** Illustraties van de uitgebreide bibliotheek. Zelfde figuur en materiaal als in scenes.ts. */
import { add, fk, fkr, ik, type Joints, type Limb, type P, type Pose, type Scene } from './rig'
import { ball, band, bar, barbell, bench, block, cable, db, disc, grip, hub, kb, mat, pad, post, roller, rope, seat, seatFront, smithHook, smithRail, tower, wall, wheel } from './gear'
import { hand, lieBench, sitF, standF, standS } from './scenes'

const HEAD = fkr(118, 196, [0.85, 0.8]) // handen naast het hoofd
const CROSS = fkr(26, 148, [0.8, 0.85]) // armen gekruist voor de borst
const HIPS = fkr(-38, 62, [0.95, 0.9]) // handen op de heupen
const BACKBAR = fkr(-28, 170, [0.9, 0.95]) // stang op de rug
const onBack = (j: Joints) => j.at(-9, 1)
const sh = (j: Joints) => j.sh
const ankle = (j: Joints) => j.ankle
/** staand been in vooraanzicht op vaste vloerhoogte */
const floorS = { leg: ik(158, 207), leg2: ik(164, 206) }
const quad = (arm: Limb, leg: Limb, leg2: Limb = fk(2, -88)): Pose => ({ hip: [128, 167], torso: 84, head: -14, arm, arm2: ik(176, 207), leg, leg2, foot: -70, foot2: -70 })
const supine = (hip: P, torso: number, arm: Limb, leg: Limb, x: Partial<Pose> = {}): Pose => ({ hip, torso, arm, leg, foot: 178, ...x })
const flat = () => mat(54, 266)

export const LIBRARY_SCENES: Record<string, Scene> = {
  /* ---------------- BORST ---------------- */
  'smith-bench-press': {
    view: 'side', muscles: ['borst', 'triceps', 'schouders'], a: lieBench(fk(48, 180, [0.62, 1])), b: lieBench(fk(167, 167)),
    back: (j) => bench(86, 208, 160) + smithRail(152, 40) + disc(j.hand, 20), front: (j) => smithHook(j.hand), track: hand, off: [36, 0],
  },
  'decline-bench-press': {
    view: 'side', muscles: ['borst', 'triceps'],
    a: { hip: [172, 142], torso: -106, head: 6, arm: fk(48, 182, [0.62, 1]), leg: ik(208, 180), foot: 100 }, b: { hip: [172, 142], torso: -106, head: 6, arm: fk(178, 180), leg: ik(208, 180), foot: 100 },
    back: (j) => bar([[116, 210], [116, 172]], 4) + bar([[176, 210], [176, 158]], 4) + bar([[222, 210], [222, 168], [206, 166]], 4) + bar([[104, 210], [232, 210]], 4) + pad([92, 176], [186, 151], 9) + disc(j.hand, 20),
    front: (j) => hub(j.hand) + roller([207, 168], 7), track: hand, off: [36, 0],
  },
  'db-fly': {
    view: 'front', top: true, note: 'Bovenaanzicht: je ligt op de bank.', muscles: ['borst'],
    a: { hip: [160, 142], arm: fk(98, 92), leg: fk(26, 10) }, b: { hip: [160, 142], arm: fk(66, -56, [0.55, 0.75]), leg: fk(26, 10) },
    back: () => pad([160, 62], [160, 150], 36), front: (j) => db(j.hand, 90) + db(j.hand2, 90), track: hand, off: [2, 30], mirrorArrow: true,
  },
  'incline-db-fly': {
    view: 'front', note: 'Vooraanzicht op een schuine bank.', muscles: ['borst', 'schouders'],
    a: sitF(fk(104, 98)), b: sitF(fk(152, 206, [0.75, 0.95])),
    back: () => seatFront(160, 154), front: (j) => db(j.hand, 90) + db(j.hand2, 90), track: hand, off: [12, -10], mirrorArrow: true,
  },
  'smith-incline-press': {
    view: 'side', muscles: ['borst', 'schouders', 'triceps'],
    a: { hip: [178, 164], torso: -50, arm: fk(42, 180, [0.66, 1]), leg: ik(218, 207) }, b: { hip: [178, 164], torso: -50, arm: fk(166, 168), leg: ik(218, 207) },
    back: (j) => seat(j.hip, -50, { seat: 20 }) + smithRail(155) + disc(j.hand, 20), front: (j) => smithHook(j.hand), track: hand, off: [36, 0],
  },
  'band-chest-press': {
    view: 'side', muscles: ['borst', 'triceps'],
    a: { hip: [150, 138], torso: 8, arm: fk(-38, 92, [0.8, 0.9]), leg: ik(178, 206), leg2: ik(126, 203), foot2: 74 }, b: { hip: [150, 138], torso: 8, arm: fk(86, 88), leg: ik(178, 206), leg2: ik(126, 203), foot2: 74 },
    back: (j) => post(52, 74) + band([52, 96], j.hand2), front: (j) => band([52, 100], j.hand) + grip(j.hand, 0, 7), track: hand, off: [16, 18],
  },
  'cable-chest-press': {
    view: 'side', muscles: ['borst', 'triceps', 'schouders'],
    a: { hip: [156, 138], torso: 8, arm: fk(-38, 92, [0.8, 0.9]), leg: ik(184, 206), leg2: ik(132, 203), foot2: 74 }, b: { hip: [156, 138], torso: 8, arm: fk(86, 88), leg: ik(184, 206), leg2: ik(132, 203), foot2: 74 },
    back: (_, t) => tower(48, [82, 94], t), front: (j) => cable([82, 98], j.hand) + grip(j.hand, 0, 7), track: hand, off: [16, 18],
  },
  'db-pullover': {
    view: 'side', muscles: ['borst', 'rug'], a: lieBench(fk(250, 258)), b: lieBench(fk(182, 184)),
    back: () => bench(100, 208, 160), front: (j) => db(j.hand, 90), track: hand, off: [-12, -16],
  },
  'db-floor-press': {
    view: 'side', muscles: ['borst', 'triceps'],
    a: supine([176, 199], -90, fk(62, 182, [0.42, 1]), ik(220, 206), { foot: 90 }), b: supine([176, 199], -90, fk(180, 180), ik(220, 206), { foot: 90 }),
    back: () => mat(84, 240), front: (j) => db(j.hand, 0), track: hand, off: [36, 0],
  },
  /* ---------------- RUG ---------------- */
  'bent-over-row': {
    view: 'side', muscles: ['rug', 'biceps', 'achterschouder'],
    a: { hip: [126, 144], torso: 62, head: -16, arm: ik(167, 173), leg: ik(152, 207), leg2: ik(158, 206) }, b: { hip: [126, 144], torso: 62, head: -16, arm: ik(152, 150), leg: ik(152, 207), leg2: ik(158, 206) },
    back: (j) => disc(j.hand, 18), front: (j) => hub(j.hand), track: hand, off: [36, -4],
  },
  'smith-row': {
    view: 'side', muscles: ['rug', 'biceps'],
    a: { hip: [126, 144], torso: 58, head: -16, arm: ik(162, 171), leg: ik(150, 207), leg2: ik(156, 206) }, b: { hip: [126, 144], torso: 58, head: -16, arm: ik(162, 146), leg: ik(150, 207), leg2: ik(156, 206) },
    back: (j) => smithRail(162) + disc(j.hand, 17), front: (j) => smithHook(j.hand), track: hand, off: [34, 0],
  },
  'machine-row': {
    view: 'side', muscles: ['rug', 'biceps', 'trapezius'],
    a: { hip: [122, 162], torso: 6, arm: ik(174, 126), leg: ik(168, 207) }, b: { hip: [122, 162], torso: 2, arm: ik(144, 134), leg: ik(168, 207) },
    back: (_, t) => tower(262, [232, 60], t, 40) + seat([122, 162], 0, { back: 0, seat: 16 }) + bar([[196, 209], [196, 150], [152, 130]], 5),
    mid: (j) => bar([[214, 60], [210, 100], [j.hand[0] + 6, j.hand[1]]], 4) + pad([150, 112], [150, 142], 9), front: (j) => grip(j.hand, 4, 9), track: hand, off: [10, -24],
  },
  'assisted-pull-up': {
    view: 'back', muscles: ['rug', 'biceps'],
    a: { hip: [160, 135], arm: ik(41, 42, -1), leg: fk(4, 0, [1, 0.3]) }, b: { hip: [160, 98], arm: ik(41, 42, -1, [1, 1.15]), leg: fk(4, 0, [1, 0.3]) },
    back: (j) => bar([[76, 212], [76, 42], [244, 42], [244, 212]], 5) + bar([[160, j.knee[1] + 14], [160, 208]], 6) + bar([[128, 210], [192, 210]], 4),
    front: (j) => pad([138, j.knee[1] + 14], [182, j.knee[1] + 14], 9), track: (j) => j.hip, off: [62, -10],
  },
  'band-row': {
    view: 'side', muscles: ['rug', 'biceps'],
    a: { hip: [112, 199], torso: 12, arm: ik(166, 170), leg: ik(182, 203), foot: 168 }, b: { hip: [112, 199], torso: -6, arm: ik(130, 178), leg: ik(182, 203), foot: 168 },
    back: () => mat(72, 214), front: (j) => band([188, 198], j.hand) + grip(j.hand, 0, 6), track: hand, off: [4, -22],
  },
  'band-lat-pulldown': {
    view: 'side', muscles: ['rug', 'biceps'],
    a: { hip: [130, 168], torso: 4, arm: ik(158, 80), leg: fk(8, -88), foot: -70 }, b: { hip: [130, 168], torso: -4, arm: ik(150, 126), leg: fk(8, -88), foot: -70 },
    back: () => mat(66, 160) + bar([[214, 209], [214, 28], [166, 28]], 5) + bar([[198, 210], [230, 210]], 4), front: (j) => band([170, 32], j.hand) + hub(j.hand), track: hand, off: [28, 0],
  },
  'rack-pull': {
    view: 'side', muscles: ['rug', 'trapezius', 'billen'],
    a: { hip: [124, 146], torso: 46, head: -16, arm: ik(163, 164), leg: ik(154, 207), leg2: ik(160, 206) }, b: { hip: [153, 134.8], torso: 0, arm: ik(161, 141), leg: ik(154, 207), leg2: ik(162, 206) },
    back: (j) => bar([[206, 209], [206, 70]], 5) + bar([[206, 172], [150, 172]], 5) + disc(j.hand, 21), front: (j) => hub(j.hand), track: hand, off: [70, 0],
  },
  'single-arm-cable-row': {
    view: 'side', muscles: ['rug', 'biceps'],
    a: { hip: [126, 141], torso: 14, arm: fk(72, 76), arm2: HIPS, leg: ik(104, 204), leg2: ik(152, 206), foot: 76 }, b: { hip: [126, 141], torso: 2, arm: fk(-52, 80, [0.95, 0.95]), arm2: HIPS, leg: ik(104, 204), leg2: ik(152, 206), foot: 76 },
    back: (_, t) => tower(256, [222, 112], t), front: (j) => cable([222, 112], j.hand) + grip(j.hand, 6, 7), track: hand, off: [10, -22],
  },
  'scapular-pull-up': {
    view: 'back', muscles: ['trapezius', 'rug'],
    a: { hip: [160, 143], arm: fk(150, 150), leg: fk(4, 0, [1, 0.72]), shrug: 10 }, b: { hip: [160, 132], arm: fk(150, 150), leg: fk(4, 0, [1, 0.72]), shrug: -1 },
    back: () => bar([[76, 212], [76, 42], [244, 42], [244, 212]], 5), arrowTo: [[214, 140], [214, 118]],
  },
  'prone-y-raise': {
    view: 'side', muscles: ['trapezius', 'achterschouder'],
    a: { hip: [148, 200], torso: 88, head: -12, arm: fk(90, 92), leg: fk(-90, -90), foot: -84 }, b: { hip: [148, 200], torso: 80, head: -10, arm: fk(118, 120), leg: fk(-90, -90), foot: -84 },
    back: () => mat(52, 270), track: hand, off: [14, -8],
  },
  'trap-bar-deadlift': {
    view: 'side', muscles: ['quadriceps', 'billen', 'trapezius'],
    a: { hip: [122, 160], torso: 46, head: -22, arm: ik(157, 180), leg: ik(150, 207), leg2: ik(156, 206) }, b: { hip: [150, 134.8], torso: 0, arm: ik(154, 142), leg: ik(150, 207), leg2: ik(158, 206) },
    back: (j) => disc(add(j.hand, [0, 11]), 22), front: (j) => grip(j.hand, 90, 9), track: hand, off: [44, 4],
  },
  /* ---------------- SCHOUDERS ---------------- */
  'machine-shoulder-press': {
    view: 'side', muscles: ['schouders', 'triceps'],
    a: { hip: [132, 162], torso: -6, arm: ik(148, 98), leg: ik(182, 207) }, b: { hip: [132, 162], torso: -6, arm: ik(142, 68), leg: ik(182, 207) },
    back: (j, t) => tower(70, [94, 60], t, 40) + seat([132, 162], -6, { back: 58 }) + bar([[88, 74], [120, j.hand[1] - 8], [j.hand[0], j.hand[1]]], 5), front: (j) => grip(j.hand, 90, 8), track: hand, off: [28, 0],
  },
  'smith-shoulder-press': {
    view: 'side', muscles: ['schouders', 'triceps'],
    a: { hip: [130, 162], torso: -4, arm: ik(146, 100), leg: ik(180, 207) }, b: { hip: [130, 162], torso: -4, arm: ik(146, 70), leg: ik(180, 207) },
    back: (j) => seat([130, 162], -4, { back: 56 }) + smithRail(146) + disc(j.hand, 17), front: (j) => smithHook(j.hand), track: hand, off: [34, 0],
  },
  'front-raise': {
    view: 'side', muscles: ['schouders'], a: standS(136, 0, fk(8, 8)), b: standS(136, -2, fk(90, 92)),
    front: (j) => db(j.hand, 90), track: hand, off: [18, 8],
  },
  'upright-row': {
    view: 'front', muscles: ['schouders', 'trapezius'], a: standF(fk(8, -6)), b: standF(fk(110, -58, [1, 1.05])),
    front: (j) => barbell(160, j.hand[1], 66, 14), arrowTo: [[250, 142], [250, 104]], mirrorArrow: true,
  },
  'bent-over-reverse-fly': {
    view: 'back', note: 'Achteraanzicht: je romp is voorover gebogen.', muscles: ['achterschouder', 'trapezius'],
    a: { hip: [160, 138], tl: 0.62, arm: fk(6, 2), leg: fk(8, 1) }, b: { hip: [160, 138], tl: 0.62, arm: fk(92, 88), leg: fk(8, 1) },
    front: (j) => db(j.hand, 90) + db(j.hand2, 90), track: hand, off: [18, 6], mirrorArrow: true,
  },
  'band-pull-apart': {
    view: 'front', muscles: ['achterschouder', 'trapezius'], a: standF(fk(70, 40, [0.4, 0.35])), b: standF(fk(90, 90)),
    front: (j) => band(j.hand2, j.hand), track: hand, off: [0, 28], mirrorArrow: true,
  },
  'band-lateral-raise': {
    view: 'front', muscles: ['schouders'], a: standF(fk(8, 4)), b: standF(fk(86, 82)),
    front: (j) => band([176, 211], j.hand) + band([144, 211], j.hand2), track: hand, off: [18, 0], mirrorArrow: true,
  },
  'kettlebell-press': {
    view: 'front', muscles: ['schouders', 'triceps'], a: standF(fk(26, 176, [0.8, 0.95]), { arm2: fk(24, 6) }), b: standF(fk(172, 180), { arm2: fk(24, 6) }),
    front: (j) => kb(j.hand, -96), track: hand, off: [44, 6],
  },
  'push-press': {
    view: 'side', muscles: ['schouders', 'triceps', 'quadriceps'],
    a: { hip: [148, 150], torso: 2, arm: ik(166, 96), leg: ik(156, 207), leg2: ik(162, 206) }, b: { hip: [153, 134.8], torso: 0, arm: ik(158, 38), leg: ik(156, 207), leg2: ik(162, 206) },
    back: (j) => disc(j.hand, 18), front: (j) => hub(j.hand), track: hand, off: [36, 0],
  },
  'landmine-press': {
    view: 'side', muscles: ['schouders', 'borst', 'triceps'],
    a: { hip: [122, 140], torso: 8, arm: ik(148, 92), leg: ik(100, 205), leg2: ik(148, 206), foot: 80 }, b: { hip: [122, 140], torso: 14, arm: ik(170, 60), leg: ik(100, 205), leg2: ik(148, 206), foot: 80 },
    back: (j) => bar([[272, 206], j.hand], 5) + disc(add(j.hand, [8, 7]), 15) + hub([272, 206]), track: hand, off: [-2, -30],
  },
  'cable-reverse-fly': {
    view: 'back', muscles: ['achterschouder', 'trapezius'], a: standF(fk(62, -50, [0.55, 0.7])), b: standF(fk(92, 92)),
    back: (j, t) => tower(292, [268, 88], t) + tower(28, [52, 88], t) + cable([268, 88], j.hand2) + cable([52, 88], j.hand), track: hand, off: [0, 28], mirrorArrow: true,
  },
  'band-external-rotation': {
    view: 'front', muscles: ['achterschouder'], a: standF(fk(5, 86, [1, -0.7]), { arm2: fk(46, -58, [0.95, 0.95]) }), b: standF(fk(5, 86), { arm2: fk(46, -58, [0.95, 0.95]) }),
    back: () => post(56, 90), front: (j) => band([56, 116], j.hand), track: hand, off: [6, 24],
  },
  'wall-handstand': {
    view: 'side', muscles: ['schouders', 'triceps', 'core'],
    a: { hip: [150, 109], torso: 180, arm: ik(152, 206), leg: fk(196, 262), leg2: fk(176, 178), foot: 200, foot2: 200 }, b: { hip: [156, 108], torso: 178, arm: ik(152, 206), leg: fk(174, 176), leg2: fk(176, 178), foot: 200, foot2: 200 },
    back: () => wall(174, 18), track: ankle, off: [-24, -4],
  },
  /* ---------------- BICEPS ---------------- */
  'db-curl': {
    view: 'side', muscles: ['biceps'], a: standS(146, 0, fk(3, 10), { arm2: fk(-6, 2) }), b: standS(146, 0, fk(8, 146), { arm2: fk(-6, 2) }),
    front: (j) => db(j.hand, 20), track: hand, off: [28, 4],
  },
  'cable-curl': {
    view: 'side', muscles: ['biceps', 'onderarm'], a: standS(140, 0, fk(4, 16)), b: standS(140, -2, fk(12, 142)),
    back: (_, t) => tower(250, [212, 196], t), front: (j) => cable([212, 192], j.hand) + hub(j.hand), track: hand, off: [26, -6],
  },
  'ez-bar-curl': {
    view: 'front', muscles: ['biceps', 'onderarm'], a: standF(fk(5, -4)), b: standF(fk(5, -8, [1, -0.86])),
    front: (j) => { const y = j.hand[1]; return bar([[102, y], [128, y], [138, y + 5], [148, y - 4], [172, y - 4], [182, y + 5], [192, y], [218, y]], 3.4) + [110, 210].map((x) => `<rect x="${x - 4}" y="${y - 13}" width="8" height="26" rx="3" fill="var(--art-plate)" stroke="var(--art-ink)" stroke-width="1.8"/>`).join('') },
    arrowTo: [[238, 146], [238, 104]], mirrorArrow: true,
  },
  'concentration-curl': {
    view: 'side', muscles: ['biceps'],
    a: { hip: [122, 164], torso: 34, head: -8, arm: fk(20, 6), arm2: fk(52, 40), leg: ik(166, 207), leg2: ik(180, 206) }, b: { hip: [122, 164], torso: 34, head: -8, arm: fk(20, 152), arm2: fk(52, 40), leg: ik(166, 207), leg2: ik(180, 206) },
    back: () => bench(78, 146, 178), front: (j) => db(j.hand, 20), track: hand, off: [28, -2],
  },
  'spider-curl': {
    view: 'side', muscles: ['biceps'],
    a: { hip: [122, 158], torso: 48, arm: fk(2, 6), leg: ik(90, 206), foot: 80 }, b: { hip: [122, 158], torso: 48, arm: fk(2, 138), leg: ik(90, 206), foot: 80 },
    back: (j) => bar([[172, 210], [160, 164]], 5) + bar([[114, 210], [144, 178]], 5) + bar([[98, 211], [192, 211]], 4) + pad(j.at(19, -8), j.at(19, -52), 9), front: (j) => db(j.hand, 20), track: hand, off: [26, 2],
  },
  'band-curl': {
    view: 'front', muscles: ['biceps'], a: standF(fk(7, 2)), b: standF(fk(7, -6, [1, -0.86])),
    front: (j) => band([174, 211], j.hand) + band([146, 211], j.hand2), arrowTo: [[214, 146], [214, 104]], mirrorArrow: true,
  },
  'cable-hammer-curl': {
    view: 'side', muscles: ['biceps', 'onderarm'], a: standS(140, 0, fk(4, 18)), b: standS(140, -2, fk(10, 138)),
    back: (_, t) => tower(250, [212, 196], t), front: (j) => cable([212, 192], add(j.hand, [6, 6])) + rope(add(j.hand, [6, 6]), add(j.hand, [2, -8])), track: hand, off: [28, -6],
  },
  /* ---------------- TRICEPS ---------------- */
  'bench-dip': {
    view: 'side', muscles: ['triceps', 'schouders'],
    a: { hip: [146, 188], torso: -4, arm: ik(120, 160), leg: ik(200, 203), foot: 122 }, b: { hip: [140, 164], torso: -4, arm: ik(120, 160), leg: ik(200, 203), foot: 122 },
    back: () => bench(56, 126, 166), track: sh, off: [44, 0],
  },
  'triceps-kickback': {
    view: 'side', muscles: ['triceps'],
    a: { hip: [122, 143], torso: 64, head: -14, arm: fk(-72, 8), arm2: ik(186, 160), leg: ik(108, 206), leg2: ik(150, 206) }, b: { hip: [122, 143], torso: 64, head: -14, arm: fk(-76, -78), arm2: ik(186, 160), leg: ik(108, 206), leg2: ik(150, 206) },
    back: () => bench(168, 252, 166), front: (j) => db(j.hand, 0), track: hand, off: [-6, 24],
  },
  'db-overhead-extension': {
    view: 'side', muscles: ['triceps'],
    a: { hip: [140, 162], torso: -2, arm: fk(166, 304), leg: ik(188, 207) }, b: { hip: [140, 162], torso: -2, arm: fk(172, 176), leg: ik(188, 207) },
    back: () => seat([140, 162], -2, { back: 40 }), front: (j) => db(add(j.hand, [0, 2]), 90), track: hand, off: [-26, -4],
  },
  'machine-triceps-dip': {
    view: 'side', muscles: ['triceps', 'borst'],
    a: { hip: [132, 162], torso: 6, arm: ik(152, 132), leg: ik(182, 207) }, b: { hip: [132, 162], torso: 6, arm: ik(148, 164), leg: ik(182, 207) },
    back: (_, t) => tower(66, [92, 100], t, 40) + seat([132, 162], 0, { back: 52 }), mid: (j) => bar([[92, 150], [118, 158], j.hand], 5), front: (j) => grip(j.hand, 90, 8), track: hand, off: [32, -4],
  },
  'band-pushdown': {
    view: 'side', muscles: ['triceps'], a: standS(146, 9, fk(6, 118)), b: standS(146, 9, fk(2, 12)),
    back: () => bar([[248, 209], [248, 34], [200, 34]], 5) + bar([[232, 210], [264, 210]], 4), front: (j) => band([204, 36], j.hand), track: hand, off: [16, 4],
  },
  'bar-pushdown': {
    view: 'side', muscles: ['triceps'], a: standS(150, 9, fk(6, 118)), b: standS(150, 9, fk(2, 14)),
    back: (_, t) => tower(250, [206, 40], t), front: (j) => cable([206, 46], j.hand) + hub(j.hand), track: hand, off: [16, 4],
  },
  /* ---------------- CORE ---------------- */
  crunch: {
    view: 'side', muscles: ['core'], a: supine([160, 200], -90, HEAD, ik(204, 206), { foot: 90 }), b: supine([160, 200], -64, HEAD, ik(204, 206), { foot: 90, head: 10 }),
    back: flat, track: (j) => j.head, off: [-2, -28],
  },
  'bicycle-crunch': {
    view: 'side', muscles: ['core'], a: supine([162, 199], -64, HEAD, fk(158, 84), { leg2: fk(104, 100), head: 8 }), b: supine([162, 199], -64, HEAD, fk(104, 100), { leg2: fk(158, 84), head: 8 }),
    back: flat, track: (j) => j.knee, off: [6, -30],
  },
  'russian-twist': {
    view: 'front', muscles: ['core'], a: { hip: [160, 192], tl: 0.94, arm: ik(26, 166), arm2: ik(-26, 166), leg: fk(136, 12, [0.6, 0.9]) }, b: { hip: [160, 192], tl: 0.94, arm: ik(-26, 166), arm2: ik(26, 166), leg: fk(136, 12, [0.6, 0.9]) },
    back: () => mat(96, 224), front: (j) => ball([(j.hand[0] + j.hand2[0]) / 2, j.hand[1] + 2], 11), arrowTo: [[204, 98], [116, 98]],
  },
  'side-plank': {
    view: 'front', muscles: ['core', 'abductoren'], a: { hip: [160, 136], arm: fk(62, 150, [0.6, 1]), arm2: fk(40, -54, [0.95, 0.95]), leg: fk(2, 1), leg2: fk(2, 1) }, b: { hip: [160, 136], arm: fk(66, 156), arm2: fk(40, -54, [0.95, 0.95]), leg: fk(2, 1), leg2: fk(2, 1) },
    spin: { a: 77, b: 66, pivot: [160, 208], to: [70, 199] }, back: () => mat(52, 262), arrowTo: [[118, 152], [118, 126]],
  },
  'lying-leg-raise': {
    view: 'side', muscles: ['core'], a: supine([146, 201], -90, fk(88, 90), fk(94, 94), { foot: 160 }), b: supine([146, 201], -90, fk(88, 90), fk(172, 174), { foot: 230 }), back: flat, track: ankle, off: [14, -8],
  },
  'reverse-crunch': {
    view: 'side', muscles: ['core'], a: supine([150, 200], -90, fk(88, 90), fk(172, 96)), b: supine([142, 192], -80, fk(94, 92), fk(208, 128), { foot: 210 }), back: flat, track: (j) => j.knee, off: [-10, -20],
  },
  'v-up': {
    view: 'side', muscles: ['core'], a: supine([152, 201], -90, fk(266, 268), fk(92, 92), { foot: 150 }), b: supine([152, 201], -46, fk(112, 114), fk(134, 132), { foot: 176 }), back: () => mat(40, 252), track: ankle, off: [14, -8],
  },
  'pallof-press': {
    view: 'front', note: 'Je duwt recht naar voren, naar de kijker toe.', muscles: ['core'], a: standF(ik(6, 112)), b: standF(ik(6, 102, 1, [0.62, 0.62])),
    back: (_, t) => tower(36, [66, 106], t), front: (j) => cable([66, 106], j.hand2) + grip(j.hand2, 0, 8), arrowTo: [[160, 128], [160, 152]],
  },
  'cable-woodchop': {
    view: 'front', muscles: ['core', 'schouders'], a: standF(ik(-22, 70), { arm2: ik(26, 66) }), b: standF(ik(26, 128), { arm2: ik(-14, 126) }),
    back: (_, t) => tower(42, [74, 40], t), front: (j) => cable([74, 44], j.hand2) + grip(j.hand2, 40, 7), arrowTo: [[118, 96], [214, 150]],
  },
  'decline-sit-up': {
    view: 'side', muscles: ['core'],
    a: { hip: [160, 158], torso: -108, head: 6, arm: CROSS, leg: ik(208, 170), foot: 100 }, b: { hip: [160, 158], torso: -24, arm: CROSS, leg: ik(208, 170), foot: 100 },
    back: () => bar([[104, 210], [104, 194]], 4) + bar([[216, 210], [216, 162]], 4) + bar([[90, 210], [230, 210]], 4) + pad([82, 200], [178, 169], 9), front: () => roller([206, 158], 7), track: (j) => j.head, off: [-22, -16],
  },
  'flutter-kicks': {
    view: 'side', muscles: ['core'], a: supine([146, 200], -84, fk(86, 90), fk(98, 98), { leg2: fk(116, 116), foot: 140 }), b: supine([146, 200], -84, fk(86, 90), fk(116, 116), { leg2: fk(98, 98), foot: 140 }),
    back: flat, track: ankle, off: [24, 2],
  },
  'captains-chair-raise': {
    view: 'side', muscles: ['core'],
    a: { hip: [148, 128], torso: 0, arm: fk(4, 90), leg: fk(4, -4), foot: 60 }, b: { hip: [150, 127], torso: -4, arm: fk(4, 90), leg: fk(102, 8), foot: 90 },
    back: () => bar([[116, 210], [116, 66]], 6) + pad([124, 76], [124, 128], 9) + bar([[92, 210], [190, 210]], 4) + bar([[116, 134], [184, 134]], 5), front: () => pad([140, 130], [180, 130], 7) + grip([184, 122], 0, 8), track: (j) => j.knee, off: [12, 14],
  },
  /* ---------------- BENEN: QUADRICEPS ---------------- */
  'front-squat': {
    view: 'side', muscles: ['quadriceps', 'billen', 'core'],
    a: { hip: [130, 175], torso: 20, head: -8, arm: fkr(100, 246, [0.85, 0.75]), ...floorS }, b: { hip: [155, 134.8], torso: 2, arm: fkr(100, 246, [0.85, 0.75]), ...floorS },
    back: (j) => disc(j.at(13, 5), 21), front: (j) => hub(j.at(13, 5)), track: sh, off: [62, 8],
  },
  'goblet-squat': {
    view: 'side', muscles: ['quadriceps', 'billen'],
    a: { hip: [128, 175], torso: 22, head: -8, arm: fkr(34, 150, [0.9, 0.8]), ...floorS }, b: { hip: [155, 134.8], torso: 2, arm: fkr(34, 150, [0.9, 0.8]), ...floorS },
    mid: (j) => kb(add(j.hand, [3, -2]), 0), track: sh, off: [56, 8],
  },
  'smith-squat': {
    view: 'side', muscles: ['quadriceps', 'billen'],
    a: { hip: [134, 172], torso: 16, head: -8, arm: BACKBAR, leg: ik(166, 207), leg2: ik(172, 206) }, b: { hip: [149, 137], torso: 0, arm: BACKBAR, leg: ik(166, 207), leg2: ik(172, 206) },
    back: (j) => smithRail(139) + disc([139, onBack(j)[1]], 20), front: (j) => smithHook([139, onBack(j)[1]]), track: sh, off: [58, 6],
  },
  'wall-sit': {
    view: 'side', muscles: ['quadriceps', 'billen'],
    a: { hip: [122, 146], torso: 0, arm: fk(4, 6), leg: ik(158, 207), leg2: ik(164, 206) }, b: { hip: [122, 171], torso: 0, arm: fk(4, 6), leg: ik(158, 207), leg2: ik(164, 206) },
    back: () => wall(90), track: sh, off: [56, 10],
  },
  'split-squat': {
    view: 'side', muscles: ['quadriceps', 'billen'],
    a: { hip: [142, 170], torso: 6, arm: fk(0, 2), leg: ik(174, 207), leg2: ik(92, 201), foot2: 34 }, b: { hip: [142, 146], torso: 4, arm: fk(0, 2), leg: ik(174, 207), leg2: ik(92, 201), foot2: 40 },
    front: (j) => db(j.hand, 0), track: sh, off: [48, 0],
  },
  'barbell-lunge': {
    view: 'side', muscles: ['quadriceps', 'billen', 'hamstrings'],
    a: { hip: [150, 166], torso: 8, arm: BACKBAR, leg: ik(178, 207), leg2: ik(92, 200), foot2: 34 }, b: { hip: [172, 134.8], torso: 3, arm: BACKBAR, leg: ik(178, 207), leg2: ik(168, 206), foot2: 90 },
    back: (j) => disc(onBack(j), 20), front: (j) => hub(onBack(j)), track: sh, off: [44, 2],
  },
  'kettlebell-sumo-squat': {
    view: 'front', muscles: ['quadriceps', 'adductoren', 'billen'], a: { hip: [160, 158], arm: ik(5, 160), leg: fk(66, -4, [0.9, 1]) }, b: { hip: [160, 140], arm: ik(5, 143), leg: fk(30, 6) },
    front: (j) => kb([160, j.hand[1] + 3]), arrowTo: [[238, 132], [238, 104]], mirrorArrow: true,
  },
  'band-squat': {
    view: 'front', muscles: ['quadriceps', 'billen'], a: { hip: [160, 156], arm: fk(34, 170, [0.8, 0.8]), leg: fk(54, -6, [0.8, 1]) }, b: { hip: [160, 137], arm: fk(34, 170, [0.8, 0.8]), leg: fk(12, 3) },
    front: (j) => band([j.ankle[0] - 2, 211], j.hand) + band([j.ankle2[0] + 2, 211], j.hand2), arrowTo: [[232, 124], [232, 96]], mirrorArrow: true,
  },
  'box-jump': {
    view: 'side', muscles: ['quadriceps', 'billen', 'kuiten'],
    a: { hip: [102, 162], torso: 38, head: -14, arm: fk(-40, -30), leg: ik(120, 207), leg2: ik(126, 206) }, b: { hip: [196, 124], torso: 22, head: -8, arm: fk(70, 88), leg: ik(210, 165), leg2: ik(216, 164) },
    back: () => block(182, 172, 66), track: sh, off: [-6, -44],
  },
  'lateral-lunge': {
    view: 'front', muscles: ['quadriceps', 'adductoren', 'billen'],
    a: { hip: [160, 136], arm: ik(5, 116), leg: fk(5, 1), leg2: fk(5, 1) }, b: { hip: [198, 156], arm: ik(5, 134), leg: fk(56, -6, [0.82, 1]), leg2: fk(43, 43) }, arrowTo: [[212, 92], [248, 104]],
  },
  /* ---------------- HAMSTRINGS EN BILLEN ---------------- */
  'db-romanian-deadlift': {
    view: 'side', muscles: ['hamstrings', 'billen'],
    a: { hip: [122, 143], torso: 72, head: -12, arm: ik(162, 176), leg: ik(150, 207), leg2: ik(156, 206) }, b: { hip: [147, 134.8], torso: 0, arm: ik(154, 141), leg: ik(150, 207), leg2: ik(156, 206) },
    front: (j) => db(j.hand, 0), track: sh, off: [30, -22],
  },
  'single-leg-rdl': {
    view: 'side', muscles: ['hamstrings', 'billen'],
    a: { hip: [132, 138], torso: 76, head: -14, arm: fk(2, 0), leg: ik(136, 207), leg2: fk(-80, -84), foot2: -10 }, b: { hip: [138, 135], torso: 0, arm: fk(4, 4), leg: ik(136, 207), leg2: fk(2, -16), foot2: 74 },
    front: (j) => db(j.hand, 0), track: sh, off: [30, -22],
  },
  'good-morning': {
    view: 'side', muscles: ['hamstrings', 'onderrug', 'billen'],
    a: { hip: [122, 143], torso: 68, head: -12, arm: BACKBAR, leg: ik(150, 207), leg2: ik(156, 206) }, b: { hip: [147, 134.8], torso: 3, arm: BACKBAR, leg: ik(150, 207), leg2: ik(156, 206) },
    back: (j) => disc(onBack(j), 18), front: (j) => hub(onBack(j)), track: sh, off: [38, -16],
  },
  'nordic-curl': {
    view: 'side', muscles: ['hamstrings', 'billen'],
    a: { hip: [112, 168], torso: 2, arm: fkr(40, 110), leg: fk(-3, -90), foot: -70 }, b: { hip: [139, 180], torso: 50, arm: fk(48, 78), leg: fk(-49, -90), foot: -70 },
    back: () => mat(60, 236), front: () => pad([68, 194], [84, 194], 9) + bar([[76, 188], [76, 176]], 4), track: sh, off: [30, -6],
  },
  'kettlebell-swing': {
    view: 'side', muscles: ['billen', 'hamstrings', 'core'],
    a: { hip: [122, 148], torso: 58, head: -18, arm: fk(-26, -32), leg: ik(150, 207), leg2: ik(158, 206) }, b: { hip: [149, 134.8], torso: -2, arm: fk(84, 88), leg: ik(150, 207), leg2: ik(158, 206) },
    front: (j) => kb(j.hand, j.hand[0] < 160 ? 24 : -Math.min(80, (j.hand[0] - 160) * 1.7)), track: hand, off: [28, 26],
  },
  'sumo-deadlift': {
    view: 'front', note: 'Vooraanzicht: je romp helt naar voren.', muscles: ['billen', 'adductoren', 'quadriceps'], a: { hip: [160, 158], tl: 0.6, arm: ik(16, 181), leg: fk(64, -4, [0.88, 1]) }, b: { hip: [160, 142], arm: ik(20, 147), leg: fk(34, 8) },
    front: (j) => barbell(160, j.hand[1], 112, 26), arrowTo: [[292, 170], [292, 128]], mirrorArrow: true,
  },
  'cable-pull-through': {
    view: 'side', muscles: ['billen', 'hamstrings'],
    a: { hip: [150, 145], torso: 64, head: -16, arm: fk(-30, -34), leg: ik(180, 207), leg2: ik(186, 206) }, b: { hip: [176, 134.8], torso: 0, arm: fk(4, 8), leg: ik(180, 207), leg2: ik(186, 206) },
    back: (_, t) => tower(48, [82, 190], t), front: (j) => cable([82, 188], j.hand) + rope(add(j.hand, [-4, 0]), j.hand), track: (j) => j.hip, off: [74, 14],
  },
  'cable-glute-kickback': {
    view: 'side', muscles: ['billen', 'hamstrings'],
    a: { hip: [138, 137], torso: 24, arm: ik(202, 108), leg: fk(10, 2), leg2: ik(142, 207), foot: 90, foot2: 90 }, b: { hip: [138, 137], torso: 28, arm: ik(202, 108), leg: fk(-48, -54), leg2: ik(142, 207), foot: 30, foot2: 90 },
    back: (_, t) => tower(256, [220, 198], t) + bar([[243, 104], [202, 104]], 4), front: (j) => cable([220, 196], j.ankle), track: ankle, off: [-14, -12],
  },
  'donkey-kick': {
    view: 'side', muscles: ['billen'], a: quad(ik(178, 207), fk(4, -88)), b: { ...quad(ik(178, 207), fk(-94, -176)), foot: -100, foot2: -70 }, back: () => mat(70, 210), track: ankle, off: [-24, -4],
  },
  'band-lateral-walk': {
    view: 'front', muscles: ['abductoren', 'billen'],
    a: { hip: [140, 139], arm: fk(44, -58, [0.95, 0.95]), leg: fk(16, 0), leg2: fk(16, 0) }, b: { hip: [168, 146], arm: fk(44, -58, [0.95, 0.95]), leg: fk(32, 24), leg2: fk(32, 24) },
    front: (j) => band(add(j.knee2, [-6, 8]), add(j.knee, [6, 8])), arrowTo: [[214, 120], [254, 120]],
  },
  'smith-hip-thrust': {
    view: 'side', muscles: ['billen', 'hamstrings'],
    a: { hip: [138, 189], torso: -56, head: 22, arm: ik(136, 172), leg: ik(196, 207) }, b: { hip: [147, 162], torso: -88, head: 28, arm: ik(142, 146), leg: ik(196, 207) },
    back: (j) => bench(56, 118, 172) + smithRail(146) + disc([146, j.hip[1] - 17], 18), mid: (j) => pad(add(j.hip, [0, -13]), add(j.hip, [6, -13]), 8), front: (j) => smithHook([146, j.hip[1] - 17]), track: (j) => j.hip, off: [58, -28],
  },
  'ball-leg-curl': {
    view: 'side', muscles: ['hamstrings', 'billen'],
    a: { hip: [142, 184], torso: -112, head: 22, arm: fk(84, 90), leg: ik(212, 172), foot: 140 }, b: { hip: [144, 172], torso: -124, head: 34, arm: fk(80, 90), leg: ik(186, 168), foot: 110 },
    back: (j) => mat(56, 250) + ball([j.ankle[0] + 2, 193], 19), track: ankle, off: [0, -28],
  },
  'standing-leg-curl': {
    view: 'side', muscles: ['hamstrings'],
    a: { hip: [140, 135.4], torso: 10, arm: ik(186, 112), leg: fk(4, 0), leg2: ik(144, 207), foot: 90, foot2: 90 }, b: { hip: [140, 135.4], torso: 10, arm: ik(186, 112), leg: fk(4, -106), leg2: ik(144, 207), foot: -20, foot2: 90 },
    back: () => bar([[196, 209], [196, 84]], 6) + bar([[196, 108], [184, 112]], 5) + bar([[120, 210], [214, 210]], 4) + pad([160, 138], [160, 164], 8) + bar([[162, 150], [196, 150]], 4),
    front: (j) => { const d: P = [j.ankle[0] - j.knee[0], j.ankle[1] - j.knee[1]]; const f: P = [d[1] / 35, -d[0] / 35]; const r = add(add(j.knee, d, 0.86), f, -12); return bar([j.knee, add(j.knee, d, 0.86), r], 4) + roller(r, 7) + wheel(j.knee, 5) }, track: ankle, off: [-22, -6],
  },
  'kettlebell-deadlift': {
    view: 'side', muscles: ['billen', 'hamstrings'],
    a: { hip: [122, 160], torso: 56, head: -20, arm: ik(156, 181), leg: ik(150, 207), leg2: ik(156, 206) }, b: { hip: [148, 134.8], torso: 0, arm: ik(156, 141), leg: ik(150, 207), leg2: ik(158, 206) },
    front: (j) => kb(j.hand), track: hand, off: [32, 0],
  },
  'frog-pump': {
    view: 'side', note: 'Je voetzolen raken elkaar en je knieën vallen open.', muscles: ['billen'],
    a: supine([160, 199], -90, fk(88, 90), ik(196, 200, 1, [0.72, 0.72]), { foot: 160 }), b: { hip: [158, 180], torso: -113, head: 24, arm: fk(82, 90), leg: ik(196, 200, 1, [0.72, 0.72]), foot: 160 }, back: () => mat(70, 220), track: (j) => j.hip, off: [0, -30],
  },
  /* ---------------- KUITEN ---------------- */
  'smith-calf-raise': {
    view: 'side', muscles: ['kuiten'],
    a: { hip: [154, 128], torso: 0, arm: BACKBAR, leg: ik(158, 199), foot: 108 }, b: { hip: [156, 115], torso: 0, arm: BACKBAR, leg: ik(161, 186), foot: 48 },
    back: (j) => smithRail(146) + disc([146, onBack(j)[1]], 18) + block(160, 202, 34), front: (j) => smithHook([146, onBack(j)[1]]), track: sh, off: [48, 0],
  },
  'db-calf-raise': {
    view: 'side', muscles: ['kuiten'],
    a: { hip: [154, 128], torso: 0, arm: fk(0, 2), leg: ik(158, 199), foot: 108 }, b: { hip: [156, 115], torso: 0, arm: fk(0, 2), leg: ik(161, 186), foot: 48 },
    back: () => block(160, 202, 34), front: (j) => db(j.hand, 0), track: sh, off: [40, 0],
  },
  'tibialis-raise': {
    view: 'side', note: 'Je hielen blijven op de grond, enkel je tenen komen omhoog.', muscles: [],
    a: { hip: [124, 142], torso: 0, arm: fk(4, 6), leg: ik(150, 206), foot: 90 }, b: { hip: [124, 142], torso: 0, arm: fk(4, 6), leg: ik(150, 206), foot: 132 }, back: () => wall(92), track: (j) => j.toe, off: [16, -6],
  },
  /* ---------------- ONDERARMEN ---------------- */
  'wrist-curl': {
    view: 'side', note: 'Je handpalmen wijzen omhoog. Enkel je polsen bewegen.', muscles: ['onderarm'],
    a: { hip: [124, 164], torso: 24, arm: ik(178, 154), leg: ik(166, 207) }, b: { hip: [124, 164], torso: 24, arm: ik(178, 154), leg: ik(166, 207) },
    back: () => bench(80, 146, 178), front: (j, t) => disc(add(j.hand, [7 - t, 8 - t * 17]), 11), arrowTo: [[208, 168], [208, 136]],
  },
  'reverse-wrist-curl': {
    view: 'side', note: 'Je handpalmen wijzen omlaag. Enkel je polsen bewegen.', muscles: ['onderarm'],
    a: { hip: [124, 164], torso: 24, arm: ik(178, 154), leg: ik(166, 207) }, b: { hip: [124, 164], torso: 24, arm: ik(178, 154), leg: ik(166, 207) },
    back: () => bench(80, 146, 178), front: (j, t) => db(add(j.hand, [8 - t, 7 - t * 15]), 0), arrowTo: [[210, 168], [210, 136]],
  },
  'reverse-curl': {
    view: 'side', note: 'Je handpalmen wijzen omlaag, naar de grond.', muscles: ['onderarm', 'biceps'], a: standS(150, 0, fk(2, 12)), b: standS(150, -2, fk(8, 128)),
    back: (j) => disc(j.hand, 14), front: (j) => hub(j.hand), track: hand, off: [26, 4],
  },
  'farmers-walk': {
    view: 'side', muscles: ['onderarm', 'trapezius', 'core'],
    a: { hip: [150, 139], torso: 2, arm: fk(0, 0), leg: ik(174, 207), leg2: ik(128, 203), foot2: 64 }, b: { hip: [150, 139], torso: 2, arm: fk(0, 0), leg: ik(128, 203), leg2: ik(174, 207), foot: 64, foot2: 90 },
    front: (j) => db(j.hand, 0), arrowTo: [[204, 104], [250, 104]],
  },
  'dead-hang': {
    view: 'back', muscles: ['onderarm', 'rug'], a: { hip: [160, 137], arm: fk(169, 169), leg: fk(4, 0, [1, 0.72]), shrug: -2 }, b: { hip: [160, 143], arm: fk(169, 169), leg: fk(4, 0, [1, 0.72]), shrug: 4 },
    back: () => bar([[76, 212], [76, 42], [244, 42], [244, 212]], 5), arrowTo: [[214, 112], [214, 136]],
  },
  /* ---------------- FUNCTIONEEL ---------------- */
  'turkish-get-up': {
    view: 'side', muscles: ['core', 'schouders', 'billen'],
    a: { hip: [150, 199], torso: -90, arm: fk(180, 180), arm2: fk(80, 90), leg: ik(190, 206), leg2: fk(88, 90), foot: 90, foot2: 178 }, b: { hip: [146, 166], torso: 0, arm: fk(180, 180), arm2: fk(24, 16), leg: ik(180, 207), leg2: fk(-6, -88), foot: 90, foot2: -70 },
    back: () => mat(70, 250), front: (j) => kb(j.hand, 200), track: hand, off: [36, 0],
  },
  'sled-push': {
    view: 'side', muscles: ['quadriceps', 'billen', 'kuiten'],
    a: { hip: [122, 150], torso: 52, head: -20, arm: ik(202, 132), leg: ik(94, 200), leg2: ik(142, 206), foot: 60 }, b: { hip: [122, 150], torso: 52, head: -20, arm: ik(202, 132), leg: ik(142, 206), leg2: ik(94, 200), foot: 90, foot2: 60 },
    back: () => bar([[204, 204], [204, 112]], 5) + bar([[194, 207], [284, 207]], 7) + bar([[246, 204], [246, 158]], 5) + disc([246, 186], 18), arrowTo: [[226, 96], [274, 96]],
  },
  'med-ball-slam': {
    view: 'side', muscles: ['core', 'rug', 'schouders'],
    a: { hip: [140, 134.8], torso: -4, arm: fk(172, 184), leg: ik(144, 207), leg2: ik(150, 206) }, b: { hip: [122, 160], torso: 52, head: -14, arm: fk(20, 24), leg: ik(144, 207), leg2: ik(150, 206) },
    front: (j, t) => ball(add(j.hand, t < 0.5 ? [2, -10] : [6, 12]), 12), track: hand, off: [34, 0],
  },
  burpee: {
    view: 'side', muscles: ['borst', 'quadriceps', 'core'],
    a: { hip: [159, 174], torso: 69, head: -6, arm: ik(206, 207), leg: ik(90, 200), foot: 20 }, b: { hip: [160, 116], torso: 0, arm: ik(168, 20), leg: ik(158, 187), foot: 42 }, arrowTo: [[250, 150], [250, 84]],
  },
  'bear-crawl': {
    view: 'side', muscles: ['core', 'schouders', 'quadriceps'],
    a: { hip: [122, 162], torso: 84, head: -16, arm: ik(188, 206), arm2: ik(164, 206), leg: ik(92, 202), leg2: ik(112, 203), foot: 34 }, b: { hip: [122, 162], torso: 84, head: -16, arm: ik(164, 206), arm2: ik(188, 206), leg: ik(112, 203), leg2: ik(92, 202), foot: 34 }, arrowTo: [[204, 128], [250, 128]],
  },
  'suitcase-carry': {
    view: 'front', note: 'Slechts één kant is belast: blijf recht.', muscles: ['core', 'onderarm'],
    a: { hip: [160, 136], arm: fk(8, 2), arm2: fk(24, 10), leg: fk(5, 1), leg2: fk(5, 0, [0.95, 0.84]) }, b: { hip: [160, 136], arm: fk(8, 2), arm2: fk(24, 10), leg: fk(5, 0, [0.95, 0.84]), leg2: fk(5, 1) },
    front: (j) => kb(j.hand), arrowTo: [[160, 34], [160, 20]],
  },
  'db-thruster': {
    view: 'side', muscles: ['quadriceps', 'billen', 'schouders'],
    a: { hip: [130, 174], torso: 24, head: -10, arm: ik(166, 126), ...floorS }, b: { hip: [155, 134.8], torso: 0, arm: ik(160, 38), ...floorS }, front: (j) => db(j.hand, 0), track: hand, off: [36, 0],
  },
  'kettlebell-clean': {
    view: 'side', muscles: ['billen', 'rug', 'schouders'],
    a: { hip: [122, 150], torso: 52, head: -18, arm: ik(148, 170), arm2: fk(-30, -20), leg: ik(150, 207), leg2: ik(158, 206) }, b: { hip: [149, 134.8], torso: 0, arm: ik(166, 90), arm2: fk(-10, 8), leg: ik(150, 207), leg2: ik(158, 206) },
    front: (j) => kb(j.hand, j.hand[1] < 120 ? -40 : 0), track: hand, off: [36, 0],
  },
  'bird-dog': {
    view: 'side', muscles: ['core', 'onderrug', 'billen'],
    a: { ...quad(fk(6, 0, [0.88, 0.88]), fk(2, -88)), foot2: -70 }, b: { ...quad(fk(98, 98), fk(2, -88), fk(-94, -94)), foot2: 4 }, back: () => mat(60, 222), track: hand, off: [8, -8],
  },
  'wall-ball': {
    view: 'side', muscles: ['quadriceps', 'schouders', 'billen'],
    a: { hip: [122, 174], torso: 24, head: -10, arm: ik(158, 128), leg: ik(150, 207), leg2: ik(156, 206) }, b: { hip: [147, 134.8], torso: 0, arm: ik(164, 42), leg: ik(150, 207), leg2: ik(156, 206) },
    back: () => wall(240, 18), front: (j, t) => ball(add(j.hand, t > 0.95 ? [22, -14] : [6, -9]), 12), track: hand, off: [36, -4],
  },
  'l-sit': {
    view: 'side', muscles: ['core', 'triceps', 'quadriceps'],
    a: { hip: [140, 180], torso: 0, arm: ik(142, 184), leg: fk(106, 6), foot: 90 }, b: { hip: [140, 179], torso: 0, arm: ik(142, 183), leg: fk(92, 92), foot: 150 },
    back: () => bar([[112, 209], [112, 190], [172, 190], [172, 209]], 4), front: () => bar([[108, 210], [108, 192], [176, 192], [176, 210]], 5), track: ankle, off: [16, 6],
  },
  'single-leg-hip-thrust': {
    view: 'side', muscles: ['billen', 'hamstrings'],
    a: { hip: [138, 189], torso: -56, head: 22, arm: fk(100, 96), leg: ik(196, 207), leg2: fk(118, 110), foot: 90, foot2: 170 }, b: { hip: [147, 162], torso: -88, head: 28, arm: fk(70, 80), leg: ik(196, 207), leg2: fk(100, 98), foot: 90, foot2: 170 }, back: () => bench(56, 118, 172), track: (j) => j.hip, off: [0, -34],
  },
}
