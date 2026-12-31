/** De oefenillustraties: telkens twee houdingen + materiaal. */
import { add, fk, fkr, ik, type Joints, type P, type Pose, type Scene } from './rig'
import { bar, barbell, bench, block, cable, db, dbEnd, disc, grip, hub, mat, pad, roller, rope, seat, seatFront, tower, wheel } from './gear'

const hand = (j: Joints) => j.hand

/** staand, opzij */
const standS = (x: number, torso: number, arm: Pose['arm'], extra: Partial<Pose> = {}): Pose =>
  ({ hip: [x, 134.8], torso, arm, leg: ik(x + 3, 207), leg2: ik(x + 10, 206), ...extra })
/** staand, vooraan */
const standF = (arm: Pose['arm'], extra: Partial<Pose> = {}): Pose => ({ hip: [160, 136], arm, leg: fk(5, 1), ...extra })
/** zittend, vooraan */
const sitF = (arm: Pose['arm'], extra: Partial<Pose> = {}): Pose => ({ hip: [160, 154], arm, leg: fk(40, -4, [0.55, 0.94]), ...extra })

const lieBench = (arm: Pose['arm']): Pose => ({ hip: [186, 146], torso: -90, arm, leg: ik(214, 207) })
const legPress = (ax: number, ay: number, foot: number): Pose => ({ hip: [104, 178], torso: -48, arm: fk(10, 62), leg: ik(ax, ay), foot })

const pressSled = (c: P) => {
  const u: P = [0.707, -0.707]
  const v: P = [-0.707, -0.707]
  const a = add(add(c, u, 7), v, 24)
  const b = add(add(c, u, 7), v, -22)
  const w = add(c, u, 24)
  return bar([[126, 210], [250, 86]], 5) + bar([[250, 86], [250, 210]], 5) + disc(add(w, [0.4, 0.4], 4), 19) + bar([add(c, u, 9), add(c, u, 34)], 5) + pad(a, b, 7)
}
const pressSeat = (j: Joints) => pad(j.atHip(-19, -4), j.atHip(-19, 66), 9) + pad(j.atHip(-16, -17), j.atHip(16, -21), 9) + bar([[100, 206], [92, 186]], 5) + bar([[60, 210], [140, 210]], 4) + bar([[70, 208], [66, 158]], 4)

export const SCENES: Record<string, Scene> = {
  /* ---------------- PUSH A ---------------- */
  'bench-press': {
    view: 'side', muscles: ['borst', 'triceps', 'schouders'],
    a: lieBench(fk(48, 180, [0.62, 1])), b: lieBench(fk(180, 180)),
    back: (j) => bar([[118, 208], [118, 84], [126, 84]], 5) + bench(86, 208, 160) + disc(j.hand, 21), front: (j) => hub(j.hand),
    track: hand, off: [38, 0],
  },
  'db-shoulder-press': {
    view: 'front', muscles: ['schouders', 'triceps'],
    a: sitF(fk(78, 182)), b: sitF(fk(160, 186)),
    back: () => seatFront(160, 154), front: (j) => db(j.hand) + db(j.hand2),
    track: hand, off: [30, 0], mirrorArrow: true,
  },
  'incline-db-press': {
    view: 'side', muscles: ['borst', 'schouders', 'triceps'],
    a: { hip: [178, 164], torso: -56, arm: fk(30, 180, [0.72, 1]), leg: ik(218, 207) },
    b: { hip: [178, 164], torso: -56, arm: fk(176, 176), leg: ik(218, 207) },
    back: (j) => seat(j.hip, -56, { seat: 20 }), front: (j) => db(j.hand, 0),
    track: hand, off: [36, 0],
  },
  'cable-fly': {
    view: 'front', muscles: ['borst'],
    a: standF(fk(104, 96)), b: standF(fk(40, -66, [0.9, 1.05])),
    back: (_, t) => tower(292, [268, 48], t) + tower(28, [52, 48], t),
    front: (j) => cable([268, 48], j.hand) + cable([52, 48], j.hand2) + grip(j.hand, 20, 7) + grip(j.hand2, -20, 7),
    track: hand, off: [16, 20], mirrorArrow: true,
  },
  'lateral-raise': {
    view: 'front', muscles: ['schouders'],
    a: standF(fk(8, 4)), b: standF(fk(88, 82)),
    front: (j) => dbEnd(j.hand) + dbEnd(j.hand2),
    track: hand, off: [16, 8], mirrorArrow: true,
  },
  'triceps-pushdown': {
    view: 'side', muscles: ['triceps'],
    a: standS(150, 9, fk(6, 118)), b: standS(150, 9, fk(2, 12)),
    back: (_, t) => tower(250, [206, 40], t),
    front: (j) => cable([206, 46], add(j.hand, [2, -8])) + rope(add(j.hand, [2, -9]), add(j.hand, [1, 2])),
    track: hand, off: [16, 4],
  },
  /* ---------------- PUSH B ---------------- */
  'overhead-press': {
    view: 'front', muscles: ['schouders', 'triceps', 'trapezius'],
    a: standF(fk(38, 172, [0.8, 1])), b: standF(fk(163, 178)),
    front: (j) => barbell(160, j.hand[1], 88, 19), track: hand, off: [66, -2], mirrorArrow: true,
  },
  'incline-barbell-press': {
    view: 'side', muscles: ['borst', 'schouders', 'triceps'],
    a: { hip: [178, 164], torso: -50, arm: fk(42, 180, [0.66, 1]), leg: ik(218, 207) },
    b: { hip: [178, 164], torso: -50, arm: fk(178, 178), leg: ik(218, 207) },
    back: (j) => bar([[116, 208], [116, 62], [126, 62]], 5) + seat(j.hip, -50, { seat: 20 }) + disc(j.hand, 21), front: (j) => hub(j.hand),
    track: hand, off: [38, 0],
  },
  dips: {
    view: 'side', muscles: ['borst', 'triceps'],
    a: { hip: [146, 146], torso: 26, arm: ik(160, 130), leg: fk(14, -78), foot: 20 },
    b: { hip: [150, 124], torso: 10, arm: ik(160, 130), leg: fk(10, -74), foot: 20 },
    back: () => bar([[116, 208], [116, 126], [204, 126], [204, 208]], 4),
    front: () => bar([[110, 208], [110, 134], [210, 134], [210, 208]], 5),
    track: (j) => j.sh, off: [46, 0],
  },
  'cable-lateral-raise': {
    view: 'front', muscles: ['schouders'],
    a: standF(fk(-14, -18), { arm2: fk(46, -58, [0.95, 0.95]) }), b: standF(fk(86, 80), { arm2: fk(46, -58, [0.95, 0.95]) }),
    back: (_, t) => tower(48, [78, 196], t),
    front: (j) => cable([78, 192], j.hand) + grip(j.hand, 40, 7), track: hand, off: [18, 14],
  },
  'pec-deck': {
    view: 'front', muscles: ['borst'],
    a: sitF(fk(92, 96)), b: sitF(fk(66, -72, [0.6, 1.1])),
    back: () => bar([[160, 90], [160, 40]], 6) + bar([[92, 40], [228, 40]], 6) + seatFront(160, 154),
    front: (j) => [j.hand, j.hand2].map((h, i) => bar([[160 + (i ? -1 : 1) * (26 + Math.abs(h[0] - 160) * 0.5), 44], [h[0], h[1] - 26], [h[0], h[1] + 12]], 4)).join(''),
    track: hand, off: [6, 26], mirrorArrow: true,
  },
  'overhead-triceps': {
    view: 'side', muscles: ['triceps'],
    a: { hip: [150, 140], torso: 16, arm: fk(150, 292), leg: ik(182, 206), leg2: ik(122, 202), foot2: 74 },
    b: { hip: [150, 140], torso: 16, arm: fk(146, 150), leg: ik(182, 206), leg2: ik(122, 202), foot2: 74 },
    back: (j, t) => tower(48, [82, 78], t) + cable([82, 74], j.hand), front: (j) => rope(add(j.hand, [-5, 3]), add(j.hand, [2, -2])),
    track: hand, off: [14, -16],
  },
  /* ---------------- PUSH C ---------------- */
  'close-grip-bench': {
    view: 'side', muscles: ['triceps', 'borst'],
    a: lieBench(fk(62, 186, [0.92, 1])), b: lieBench(fk(178, 180)),
    back: (j) => bar([[118, 208], [118, 84], [126, 84]], 5) + bench(86, 208, 160) + disc(j.hand, 17), front: (j) => hub(j.hand),
    track: hand, off: [36, 0],
  },
  'arnold-press': {
    view: 'front', muscles: ['schouders', 'triceps'],
    a: sitF(fk(14, 172, [0.8, 0.95])), b: sitF(fk(160, 184)),
    back: () => seatFront(160, 154), front: (j) => db(j.hand, 0) + db(j.hand2, 0),
    track: hand, off: [32, 0], mirrorArrow: true,
  },
  'machine-chest-press': {
    view: 'side', muscles: ['borst', 'triceps'],
    a: { hip: [132, 162], torso: -6, arm: ik(156, 128), leg: ik(182, 207) },
    b: { hip: [132, 162], torso: -6, arm: ik(178, 122), leg: ik(182, 207) },
    back: (j, t) => tower(76, [100, 60], t, 40) + seat(j.hip, -6, { back: 62 }),
    mid: (j) => bar([[150, 44], [104, 44]], 5) + bar([[150, 44], [j.hand[0] + 14, 84], [j.hand[0] + 12, j.hand[1]], j.hand], 5) + wheel([150, 44], 5),
    front: (j) => grip(j.hand, 6, 9), track: hand, off: [26, 12],
  },
  'low-cable-fly': {
    view: 'front', muscles: ['borst', 'schouders'],
    a: standF(fk(42, 34)), b: standF(fk(66, 243, [0.72, 1.12])),
    back: (_, t) => tower(292, [268, 194], t) + tower(28, [52, 194], t),
    front: (j) => cable([268, 190], j.hand) + cable([52, 190], j.hand2) + grip(j.hand, -20, 7) + grip(j.hand2, 20, 7),
    track: hand, off: [20, -4], mirrorArrow: true,
  },
  'machine-lateral-raise': {
    view: 'front', muscles: ['schouders'],
    a: sitF(fk(12, 10, [1, 0.5])), b: sitF(fk(88, 70, [1, 0.5])),
    back: () => bar([[160, 90], [160, 34]], 6) + bar([[116, 60], [204, 60]], 6) + seatFront(160, 154),
    front: (j) => [j.elbow, j.elbow2].map((e, i) => { const o = add(e, [i ? -9 : 9, 3]); return bar([[i ? 118 : 202, 62], o], 4) + roller(o, 8) }).join(''),
    track: (j) => j.elbow, off: [26, 8], mirrorArrow: true,
  },
  skullcrusher: {
    view: 'side', muscles: ['triceps'],
    a: lieBench(fk(188, 288)), b: lieBench(fk(188, 186)),
    back: (j) => bench(86, 208, 160) + disc(j.hand, 13), front: (j) => hub(j.hand), track: hand, off: [-14, -14],
  },
  /* ---------------- PULL A ---------------- */
  'pull-up': {
    view: 'back', muscles: ['rug', 'biceps'],
    a: { hip: [160, 134], arm: ik(44, 42), leg: fk(4, 0, [1, 0.8]) }, b: { hip: [160, 106], arm: ik(44, 42), leg: fk(4, 0, [1, 0.8]) },
    back: () => bar([[76, 212], [76, 42], [244, 42], [244, 212]], 5),
    track: (j) => j.hip, off: [64, -16],
  },
  'chest-supported-row': {
    view: 'side', muscles: ['rug', 'achterschouder', 'biceps'],
    a: { hip: [128, 160], torso: 52, arm: fk(0, 2), leg: ik(94, 206), foot: 80 }, b: { hip: [128, 160], torso: 52, arm: fk(-72, 4), leg: ik(94, 206), foot: 80 },
    back: (j) => bar([[176, 210], [168, 164]], 5) + bar([[120, 210], [150, 178]], 5) + bar([[104, 211], [196, 211]], 4) + pad(j.at(19, 6), j.at(19, -50), 9),
    front: (j) => db(j.hand, 8), track: hand, off: [32, -16],
  },
  'straight-arm-pulldown': {
    view: 'side', muscles: ['rug'],
    a: standS(126, 24, fk(122, 128)), b: standS(126, 12, fk(14, 24)),
    back: (_, t) => tower(256, [222, 40], t), front: (j) => cable([222, 46], j.hand) + hub(j.hand), track: hand, off: [18, 8],
  },
  'face-pull': {
    view: 'side', muscles: ['achterschouder', 'trapezius'],
    a: standS(122, 0, fk(98, 96)), b: standS(122, -5, fk(110, 150, [0.35, 0.72])),
    back: (_, t) => tower(256, [222, 74], t),
    front: (j) => cable([222, 74], add(j.hand, [10, 0])) + rope(add(j.hand, [10, -1]), j.hand), track: hand, off: [2, -22],
  },
  'barbell-curl': {
    view: 'side', muscles: ['biceps', 'onderarm'],
    a: standS(150, 0, fk(2, 12)), b: standS(150, -2, fk(10, 146)),
    back: (j) => disc(j.hand, 18), front: (j) => hub(j.hand), track: hand, off: [28, 4],
  },
  'hanging-leg-raise': {
    view: 'side', muscles: ['core'],
    a: { hip: [150, 134], torso: 2, arm: fk(178, 176), leg: fk(2, -4), foot: 60 }, b: { hip: [152, 133], torso: -10, arm: fk(174, 170), leg: fk(98, 82), foot: 150 },
    back: () => bar([[96, 212], [96, 34], [178, 34]], 5), front: (j) => hub(j.hand), track: (j) => j.ankle, off: [22, 6],
  },
  /* ---------------- PULL B ---------------- */
  deadlift: {
    view: 'side', muscles: ['hamstrings', 'billen', 'onderrug', 'rug'],
    a: { hip: [121, 160], torso: 66, arm: ik(167, 192), leg: ik(156, 207), leg2: ik(160, 206), head: -26 }, b: { hip: [153, 134.8], torso: 0, arm: ik(161, 141), leg: ik(156, 207), leg2: ik(162, 206) },
    back: (j) => disc(j.hand, 22), front: (j) => hub(j.hand), track: hand, off: [38, 0],
  },
  'one-arm-row': {
    view: 'side', muscles: ['rug', 'biceps'],
    a: { hip: [124, 138], torso: 78, head: -20, arm: fk(4, 0), arm2: ik(182, 178), leg: ik(118, 207), leg2: fk(16, -88), foot2: -70 },
    b: { hip: [124, 138], torso: 78, head: -20, arm: fk(-72, 2), arm2: ik(182, 178), leg: ik(118, 207), leg2: fk(16, -88), foot2: -70 },
    back: () => bench(88, 220, 184), front: (j) => db(j.hand, 0), track: hand, off: [36, -12],
  },
  'lat-pulldown': {
    view: 'back', muscles: ['rug', 'biceps'],
    a: { hip: [160, 156], arm: ik(46, 66), leg: fk(38, -4, [0.5, 0.94]) }, b: { hip: [160, 156], arm: ik(46, 106), leg: fk(38, -4, [0.5, 0.94]) },
    back: (j) => bar([[160, 212], [160, 20]], 7) + wheel([160, 24], 7) + cable([160, 30], [160, j.hand[1]]) + bar([[94, j.hand[1] + 8], [106, j.hand[1]], [214, j.hand[1]], [226, j.hand[1] + 8]], 4) + seatFront(160, 156, false),
    track: hand, off: [36, 0], mirrorArrow: true,
  },
  'cable-row': {
    view: 'side', muscles: ['rug', 'biceps', 'trapezius'],
    a: { hip: [112, 172], torso: 14, arm: ik(174, 144), leg: ik(182, 172), foot: 122 }, b: { hip: [112, 172], torso: -4, arm: ik(132, 150), leg: ik(182, 172), foot: 122 },
    back: (_, t) => tower(268, [236, 144], t) + bench(86, 172, 184) + bar([[204, 210], [204, 150]], 5),
    front: (j) => cable([230, 144], j.hand) + grip(j.hand, 14, 7), track: hand, off: [10, -22],
  },
  'hammer-curl': {
    view: 'front', muscles: ['biceps', 'onderarm'],
    a: standF(fk(9, 2)), b: standF(fk(9, -4, [1, -0.86])),
    front: (j) => db(j.hand, 90) + db(j.hand2, 90), track: hand, off: [28, 0], mirrorArrow: true,
  },
  'cable-crunch': {
    view: 'side', muscles: ['core'],
    a: { hip: [118, 169], torso: 14, arm: fkr(118, 196, [0.85, 0.8]), leg: fk(8, -88), foot: -70 }, b: { hip: [114, 170], torso: 82, head: 18, arm: fkr(118, 196, [0.85, 0.8]), leg: fk(4, -88), foot: -70 },
    back: (_, t) => mat(56, 206) + tower(256, [214, 40], t), front: (j) => cable([214, 46], j.hand) + rope(add(j.hand, [2, -4]), j.hand), track: (j) => j.head, off: [30, -2],
  },
  /* ---------------- PULL C ---------------- */
  't-bar-row': {
    view: 'side', muscles: ['rug', 'achterschouder', 'biceps'],
    a: { hip: [128, 150], torso: 50, head: -14, arm: ik(178, 172), leg: ik(150, 207), leg2: ik(158, 206) }, b: { hip: [128, 150], torso: 50, head: -14, arm: ik(168, 146), leg: ik(150, 207), leg2: ik(158, 206) },
    back: (j) => bar([[62, 204], add(j.hand, [30, -7])], 5) + disc(add(j.hand, [24, -5]), 18) + hub([62, 204]), front: (j) => grip(j.hand, 80, 7), track: hand, off: [54, 4],
  },
  'close-pulldown': {
    view: 'side', muscles: ['rug', 'biceps'],
    a: { hip: [126, 164], torso: -4, arm: ik(148, 72), leg: ik(172, 207) }, b: { hip: [126, 164], torso: -16, arm: ik(140, 116), leg: ik(172, 207) },
    back: (_, t) => tower(244, [156, 30], t, 20) + seat([126, 164], 0, { back: 0, seat: 22 }) + bar([[200, 208], [200, 140], [172, 140]], 4),
    front: (j) => cable([152, 36], j.hand) + grip(j.hand, 80, 7) + roller([166, 142], 7), track: hand, off: [28, 0],
  },
  'reverse-pec-deck': {
    view: 'back', muscles: ['achterschouder', 'trapezius'],
    a: sitF(fk(74, 60, [0.5, 0.45])), b: sitF(fk(90, 92)),
    back: (j) => bar([[160, 208], [160, 36]], 7) + bar([[112, 40], [208, 40]], 6) + [j.hand, j.hand2].map((h, i) => bar([[i ? 114 : 206, 42], [h[0], h[1] - 22], [h[0], h[1] + 12]], 4)).join('') + seatFront(160, 154, false),
    track: hand, off: [6, 26], mirrorArrow: true,
  },
  'incline-curl': {
    view: 'side', muscles: ['biceps'],
    a: { hip: [156, 164], torso: -38, arm: fk(-8, 2), leg: ik(200, 207) }, b: { hip: [156, 164], torso: -38, arm: fk(-2, 138), leg: ik(200, 207) },
    back: (j) => seat(j.hip, -38, { seat: 22 }), front: (j) => db(j.hand, 40), track: hand, off: [24, 6],
  },
  'preacher-curl': {
    view: 'side', muscles: ['biceps', 'onderarm'],
    a: { hip: [122, 164], torso: 14, arm: fk(52, 58), leg: ik(160, 207) }, b: { hip: [122, 164], torso: 14, arm: fk(52, 172), leg: ik(160, 207) },
    back: (j) => seat([122, 164], 0, { back: 0, seat: 18 }) + bar([[176, 210], [168, 160]], 5) + bar([[120, 210], [196, 210]], 4) + disc(j.hand, 13),
    mid: (j) => pad(add(j.sh, [10, 18]), add(j.sh, [44, 45]), 10), front: (j) => hub(j.hand), track: hand, off: [22, -8],
  },
  shrug: {
    view: 'front', muscles: ['trapezius'],
    a: standF(fk(9, 2)), b: standF(fk(9, 2), { shrug: 9 }),
    front: (j) => db(j.hand, 0) + db(j.hand2, 0), track: (j) => [j.elbow[0], j.elbow[1] * 2.4 - 166], off: [34, 0], mirrorArrow: true,
  },
  /* ---------------- LEGS A ---------------- */
  squat: {
    view: 'side', muscles: ['quadriceps', 'billen'],
    a: { hip: [126, 174], torso: 36, head: -18, arm: fkr(-28, 170, [0.9, 0.95]), leg: ik(158, 207), leg2: ik(164, 206) }, b: { hip: [155, 134.8], torso: 5, arm: fkr(-28, 170, [0.9, 0.95]), leg: ik(158, 207), leg2: ik(164, 206) },
    back: (j) => disc(j.at(-9, 1), 22), front: (j) => hub(j.at(-9, 1)), track: (j) => j.at(0, 0), off: [54, 8],
  },
  'leg-press': {
    view: 'side', muscles: ['quadriceps', 'billen'],
    a: legPress(140, 142, 225), b: legPress(154, 129, 225),
    back: (j) => pressSled(j.ankle) + pressSeat(j), front: (j) => grip(j.hand, 90, 6), track: (j) => j.ankle, off: [-14, -44],
  },
  'leg-extension': {
    view: 'side', muscles: ['quadriceps'],
    a: { hip: [126, 152], torso: -12, arm: fk(-2, 24), leg: fk(88, 0), foot: 95 }, b: { hip: [126, 152], torso: -12, arm: fk(-2, 24), leg: fk(88, 82), foot: 172 },
    back: (j) => seat(j.hip, -12, { seat: 30, back: 60 }), front: (j) => { const d: P = [j.ankle[0] - j.knee[0], j.ankle[1] - j.knee[1]]; const f: P = [d[1] / 35, -d[0] / 35]; const r = add(add(j.knee, d, 0.82), f, 13); return bar([[158, 169], add(j.knee, f, -2), add(add(j.knee, d, 0.82), f, -2), r], 4) + roller(r, 7) + wheel(j.knee, 5) },
    track: (j) => j.ankle, off: [24, 12],
  },
  'lying-leg-curl': {
    view: 'side', muscles: ['hamstrings', 'kuiten'],
    a: { hip: [168, 152], torso: 90, head: -16, arm: fk(18, 70), leg: fk(-90, -92), foot: 2 }, b: { hip: [168, 152], torso: 90, head: -16, arm: fk(18, 70), leg: fk(-90, -188), foot: -98 },
    back: () => bench(126, 236, 166), front: (j) => { const d: P = [j.ankle[0] - j.knee[0], j.ankle[1] - j.knee[1]]; const f: P = [d[1] / 35, -d[0] / 35]; const r = add(add(j.knee, d, 0.84), f, -13); return bar([[136, 172], add(j.knee, f, 2), add(add(j.knee, d, 0.84), f, 2), r], 4) + roller(r, 7) + wheel(j.knee, 5) },
    track: (j) => j.ankle, off: [-16, -14],
  },
  'standing-calf-raise': {
    view: 'side', muscles: ['kuiten'],
    a: { hip: [154, 128], torso: 0, arm: fk(26, 158, [0.9, 0.9]), leg: ik(158, 199), foot: 108 }, b: { hip: [156, 115], torso: 0, arm: fk(26, 158, [0.9, 0.9]), leg: ik(161, 186), foot: 48 },
    back: (j, t) => tower(228, [204, 60], t, 24) + bar([[204, j.sh[1] - 8], [j.sh[0] - 4, j.sh[1] - 13]], 5) + block(160, 202, 34),
    front: (j) => pad(j.at(-14, 11), j.at(0, 11), 6), track: (j) => j.sh, off: [-36, 0],
  },
  plank: {
    view: 'side', muscles: ['core'],
    a: { hip: [149, 188], torso: 83, head: -6, arm: fk(0, 90), leg: ik(79, 202), foot: 12 }, b: { hip: [149, 183], torso: 88, head: -4, arm: fk(0, 90), leg: ik(78, 201), foot: 14 },
    back: () => mat(58, 246), front: (j) => `<path d="M${j.ankle[0]},${j.ankle[1] - 24}L${j.sh[0] - 6},${j.sh[1] - 26}" stroke="var(--art-arrow)" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 7"/>`,
    track: (j) => [j.hip[0] - 14, j.hip[1] * 3.4 - 480], off: [0, 0],
  },
  /* ---------------- LEGS B ---------------- */
  'romanian-deadlift': {
    view: 'side', muscles: ['hamstrings', 'billen', 'onderrug'],
    a: { hip: [122, 143], torso: 72, head: -12, arm: ik(162, 178), leg: ik(150, 207), leg2: ik(156, 206) }, b: { hip: [147, 134.8], torso: 0, arm: ik(155, 141), leg: ik(150, 207), leg2: ik(156, 206) },
    back: (j) => disc(j.hand, 18), front: (j) => hub(j.hand), track: (j) => j.sh, off: [30, -22],
  },
  'hip-thrust': {
    view: 'side', muscles: ['billen', 'hamstrings'],
    a: { hip: [138, 189], torso: -56, head: 22, arm: ik(136, 172), leg: ik(196, 207) }, b: { hip: [147, 162], torso: -88, head: 28, arm: ik(142, 146), leg: ik(196, 207) },
    back: (j) => bench(56, 118, 172) + disc(add(j.hip, [2, -17]), 19), mid: (j) => pad(add(j.hip, [-1, -13]), add(j.hip, [5, -13]), 8), front: (j) => hub(add(j.hip, [2, -17])),
    track: (j) => j.hip, off: [58, -28],
  },
  'seated-leg-curl': {
    view: 'side', muscles: ['hamstrings'],
    a: { hip: [122, 146], torso: -16, arm: fk(0, 34), leg: fk(88, 78), foot: 168 }, b: { hip: [122, 146], torso: -16, arm: fk(0, 34), leg: fk(88, -14), foot: 76 },
    back: (j) => seat(j.hip, -16, { seat: 28, back: 60 }), front: (j) => { const d: P = [j.ankle[0] - j.knee[0], j.ankle[1] - j.knee[1]]; const f: P = [d[1] / 35, -d[0] / 35]; const r = add(add(j.knee, d, 0.84), f, -13); return bar([[154, 163], add(j.knee, f, 2), add(add(j.knee, d, 0.84), f, 2), r], 4) + roller(r, 7) + wheel(j.knee, 5) + pad(add(j.knee, [-20, -15]), add(j.knee, [-8, -14]), 8) },
    track: (j) => j.ankle, off: [16, 16],
  },
  'hip-abduction': {
    view: 'front', muscles: ['abductoren', 'billen'],
    a: sitF(fk(22, 20, [1, 1]), { leg: fk(12, 4, [0.62, 0.94]) }), b: sitF(fk(22, 20, [1, 1]), { leg: fk(66, 16, [0.95, 0.94]) }),
    back: () => seatFront(160, 154),
    front: (j) => [j.knee, j.knee2].map((k, i) => { const s = i ? -1 : 1; return bar([[160 + s * 20, 208], [k[0] + s * 13, k[1] + 18], [k[0] + s * 13, k[1]]], 4) + pad([k[0] + s * 12, k[1] - 7], [k[0] + s * 12, k[1] + 7], 8) }).join(''),
    track: (j) => j.knee, off: [26, -14], mirrorArrow: true,
  },
  'seated-calf-raise': {
    view: 'side', muscles: ['kuiten'],
    a: { hip: [122, 160], torso: 0, arm: ik(152, 142), leg: ik(158, 201), foot: 106 }, b: { hip: [122, 160], torso: 0, arm: ik(152, 136), leg: ik(162, 190), foot: 52 },
    back: (j) => seat(j.hip, 0, { back: 0, seat: 16, post: 112 }) + bar([[214, 210], [214, 176], add(j.knee, [4, -16])], 5) + bar([[120, 210], [222, 210]], 4) + disc(add(j.knee, [36, -4]), 15) + block(164, 202, 32),
    front: (j) => pad(add(j.knee, [-16, -14]), add(j.knee, [-1, -14]), 9), track: (j) => j.knee, off: [-2, -36],
  },
  'ab-wheel': {
    view: 'side', muscles: ['core', 'rug'],
    a: { hip: [106, 171], torso: 58, arm: ik(154, 199), leg: fk(-12, -90), foot: -70 }, b: { hip: [130, 184], torso: 80, head: -8, arm: ik(221, 201), leg: fk(-54, -90), foot: -70 },
    back: () => mat(40, 130), front: (j) => { const c: P = [j.hand[0], 201]; return `<circle cx="${c[0]}" cy="${c[1]}" r="11" fill="none" stroke="var(--art-ink)" stroke-width="8"/><circle cx="${c[0]}" cy="${c[1]}" r="11" fill="none" stroke="var(--art-plate)" stroke-width="5"/>` + grip(j.hand, 90, 5) },
    track: hand, off: [4, -46],
  },
  /* ---------------- LEGS C ---------------- */
  'hack-squat': {
    view: 'side', muscles: ['quadriceps', 'billen'],
    a: { hip: [150, 160], torso: -28, arm: fkr(24, 150, [0.8, 0.8]), leg: ik(186, 194), foot: 112 }, b: { hip: [139, 139], torso: -28, arm: fkr(24, 150, [0.8, 0.8]), leg: ik(178, 197), foot: 112 },
    back: (j) => bar([[82, 58], [168, 212]], 5) + bar([[82, 58], [82, 210]], 5) + bar([[60, 210], [230, 210]], 4) + disc(j.at(-26, 2), 17) + pad(j.atHip(-17, -6), j.atHip(-17, 62), 9) + bar([[162, 206], [206, 190]], 7),
    front: (j) => pad(j.at(-13, 12), j.at(0, 11), 6), track: (j) => j.sh, off: [54, 2],
  },
  'bulgarian-split-squat': {
    view: 'side', muscles: ['quadriceps', 'billen'],
    a: { hip: [146, 166], torso: 14, arm: fk(0, 2), leg: ik(182, 207), leg2: ik(92, 172), foot2: -78 }, b: { hip: [154, 145], torso: 8, arm: fk(0, 2), leg: ik(182, 207), leg2: ik(92, 172), foot2: -78 },
    back: () => bench(46, 104, 182), front: (j) => db(j.hand, 0), track: (j) => j.sh, off: [46, 0],
  },
  'back-extension': {
    view: 'side', muscles: ['onderrug', 'billen', 'hamstrings'],
    a: { hip: [150, 136], torso: 128, arm: fkr(26, 148, [0.8, 0.85]), leg: ik(98, 184), foot: 128 }, b: { hip: [150, 136], torso: 46, arm: fkr(26, 148, [0.8, 0.85]), leg: ik(98, 184), foot: 128 },
    back: () => bar([[84, 206], [168, 150]], 5) + bar([[150, 208], [150, 164]], 5) + bar([[78, 210], [196, 210]], 4) + pad([140, 160], [162, 144], 11) + bar([[96, 200], [116, 208]], 5) + roller([84, 176], 7),
    track: (j) => j.sh, off: [26, 4],
  },
  'hip-adduction': {
    view: 'front', muscles: ['adductoren'],
    a: sitF(fk(22, 20), { leg: fk(66, 16, [0.95, 0.94]) }), b: sitF(fk(22, 20), { leg: fk(18, 4, [0.62, 0.94]) }),
    back: () => seatFront(160, 154),
    front: (j) => [j.knee, j.knee2].map((k, i) => { const s = i ? -1 : 1; return pad([k[0] - s * 10, k[1] - 6], [k[0] - s * 10, k[1] + 8], 6) }).join(''),
    track: (j) => j.knee, off: [22, -18], mirrorArrow: true,
  },
  'leg-press-calf': {
    view: 'side', muscles: ['kuiten'],
    a: legPress(152, 130, 252), b: legPress(154, 128, 200),
    back: (j) => { const c = add(j.toe, [0.707, -0.707], 1); return pressSled(add(c, [0.707, 0.707], 10)) + pressSeat(j) },
    front: (j) => grip(j.hand, 90, 6), track: (j) => j.toe, off: [-18, -34],
  },
  'dead-bug': {
    view: 'side', muscles: ['core'],
    a: { hip: [164, 198], torso: -90, arm: fk(180, 180), arm2: fk(176, 176), leg: fk(176, 90), leg2: fk(172, 92), foot: 178, foot2: 178 },
    b: { hip: [164, 198], torso: -90, arm: fk(262, 262), arm2: fk(176, 176), leg: fk(176, 90), leg2: fk(100, 94), foot: 178, foot2: 178 },
    back: () => mat(54, 266), track: hand, off: [-12, -16],
  },
  /* ---------------- FULL BODY (nieuw) ---------------- */
  'db-bench-press': {
    view: 'side', muscles: ['borst', 'triceps', 'schouders'],
    a: lieBench(fk(48, 180, [0.62, 1])), b: lieBench(fk(180, 180)),
    back: () => bench(86, 208, 160), front: (j) => db(j.hand, 0), track: hand, off: [36, 0],
  },
  'db-walking-lunge': {
    view: 'side', muscles: ['quadriceps', 'billen'],
    a: { hip: [150, 166], torso: 6, arm: fk(0, 2), leg: ik(178, 207), leg2: ik(92, 200), foot2: 34 }, b: { hip: [172, 134.8], torso: 2, arm: fk(0, 2), leg: ik(178, 207), leg2: ik(168, 206), foot2: 90 },
    front: (j) => db(j.hand, 0), track: (j) => j.sh, off: [38, 0],
  },
  /* ---------------- CALISTHENICS ---------------- */
  'push-up': {
    view: 'side', muscles: ['borst', 'triceps', 'schouders'],
    a: { hip: [161, 194], torso: 86, head: -12, arm: ik(206, 207), leg: ik(90, 200), foot: 14 }, b: { hip: [159, 174], torso: 69, head: -6, arm: ik(206, 207), leg: ik(90, 200), foot: 20 },
    track: (j) => j.sh, off: [48, 0],
  },
  'pike-push-up': {
    view: 'side', muscles: ['schouders', 'triceps'],
    a: { hip: [159, 153], torso: 137, head: 6, arm: ik(216, 208), leg: ik(112, 206), foot: 74 }, b: { hip: [148, 143], torso: 135, head: 8, arm: ik(216, 208), leg: ik(112, 206), foot: 78 },
    track: (j) => j.sh, off: [36, -26],
  },
  'decline-push-up': {
    view: 'side', muscles: ['borst', 'schouders', 'triceps'],
    a: { hip: [142, 176], torso: 104, head: -18, arm: ik(192, 207), leg: ik(72, 160), foot: 8 }, b: { hip: [144, 160], torso: 90, head: -12, arm: ik(192, 207), leg: ik(72, 160), foot: 14 },
    back: () => bench(40, 96, 172), track: (j) => j.sh, off: [50, 0],
  },
  'bodyweight-squat': {
    view: 'side', muscles: ['quadriceps', 'billen'],
    a: { hip: [126, 174], torso: 34, head: -16, arm: fk(92, 92), leg: ik(158, 207), leg2: ik(164, 206) }, b: { hip: [155, 134.8], torso: 2, arm: fk(28, 40), leg: ik(158, 207), leg2: ik(164, 206) },
    track: (j) => j.hip, off: [-34, 0],
  },
  'glute-bridge': {
    view: 'side', muscles: ['billen', 'hamstrings'],
    a: { hip: [160, 199], torso: -90, arm: fk(88, 90), leg: ik(204, 206) }, b: { hip: [158, 176], torso: -118, head: 28, arm: fk(82, 90), leg: ik(204, 206) },
    back: () => mat(70, 226), track: (j) => j.hip, off: [0, -28],
  },
  'inverted-row': {
    view: 'side', muscles: ['rug', 'biceps', 'achterschouder'],
    a: { hip: [163, 178], torso: -69, head: 6, arm: ik(144, 116), leg: ik(230, 203), foot: 160 }, b: { hip: [174, 158], torso: -51, head: 4, arm: ik(144, 116, -1, [0.6, 1]), leg: ik(230, 203), foot: 150 },
    back: () => bar([[92, 212], [92, 84], [152, 84], [152, 212]], 5) + bar([[92, 116], [152, 116]], 4), front: (j) => hub(j.hand), track: (j) => j.sh, off: [54, -28],
  },
  'reverse-lunge': {
    view: 'side', muscles: ['quadriceps', 'billen', 'hamstrings'],
    a: { hip: [148, 166], torso: 5, arm: fkr(-38, 62, [0.95, 0.9]), leg: ik(174, 207), leg2: ik(90, 200), foot2: 34 }, b: { hip: [170, 134.8], torso: 0, arm: fkr(-38, 62, [0.95, 0.9]), leg: ik(174, 207), leg2: ik(180, 206), foot2: 90 },
    track: (j) => j.sh, off: [36, 0],
  },
  superman: {
    view: 'side', muscles: ['onderrug', 'billen'],
    a: { hip: [148, 200], torso: 89, head: -14, arm: fk(90, 90), leg: fk(-90, -90), foot: -84 }, b: { hip: [148, 200], torso: 72, head: -4, arm: fk(108, 112), leg: fk(-106, -106), foot: -98 },
    back: () => mat(52, 270), track: hand, off: [14, -12],
  },
  'single-leg-calf-raise': {
    view: 'side', muscles: ['kuiten'],
    a: { hip: [154, 128], torso: 0, arm: ik(196, 104), leg: ik(158, 199), leg2: fk(10, -66), foot: 108, foot2: 24 }, b: { hip: [156, 115], torso: 0, arm: ik(196, 96), leg: ik(161, 186), leg2: fk(10, -66), foot: 48, foot2: 24 },
    back: () => block(160, 202, 34) + bar([[204, 212], [204, 40]], 6), track: (j) => j.sh, off: [-34, 0],
  },
  'chin-up': {
    view: 'side', muscles: ['biceps', 'rug'],
    a: { hip: [152, 138], torso: 4, arm: ik(164, 41), leg: fk(8, -34), foot: 40 }, b: { hip: [148, 97], torso: -6, arm: ik(164, 41), leg: fk(16, -40), foot: 40 },
    back: () => bar([[92, 212], [92, 41], [182, 41]], 5), front: (j) => hub(j.hand), track: (j) => j.hip, off: [44, 0],
  },
  'step-up': {
    view: 'side', muscles: ['quadriceps', 'billen'],
    a: { hip: [148, 138], torso: 14, arm: fk(-22, 20), arm2: fk(28, 80), leg: ik(186, 169), leg2: ik(148, 207) }, b: { hip: [184, 98], torso: 3, arm: fk(4, 14), arm2: fk(-6, 10), leg: ik(186, 169), leg2: ik(194, 168) },
    back: () => block(166, 176, 62), track: (j) => j.sh, off: [42, 12],
  },
  'hamstring-walkout': {
    view: 'side', muscles: ['hamstrings', 'billen'],
    a: { hip: [150, 180], torso: -115, head: 25, arm: fk(84, 90), leg: ik(194, 206) }, b: { hip: [152, 193], torso: -99, head: 9, arm: fk(88, 90), leg: ik(220, 205), foot: 132 },
    back: () => mat(62, 246), track: (j) => j.ankle, off: [22, -18],
  },
  'hollow-hold': {
    view: 'side', muscles: ['core'],
    a: { hip: [156, 200], torso: -90, arm: fk(86, 90), leg: fk(90, 90), foot: 150 }, b: { hip: [156, 200], torso: -70, head: 14, arm: fk(236, 240), leg: fk(106, 108), foot: 128 },
    back: () => mat(60, 262), track: (j) => j.ankle, off: [2, -22],
  },
  'mountain-climber': {
    view: 'side', muscles: ['core', 'schouders'],
    a: { hip: [158, 172], torso: 70, head: -6, arm: ik(206, 207), leg: ik(90, 200), leg2: ik(150, 200), foot: 20, foot2: 30 }, b: { hip: [158, 172], torso: 70, head: -6, arm: ik(206, 207), leg: ik(152, 201), leg2: ik(90, 200), foot: 30, foot2: 20 },
    track: (j) => j.knee, off: [-30, -42],
  },
}

/** Herkenbaarste houding voor de kleine tegelafbeelding (standaard positie 2). */
const THUMB_0 = new Set([
  'squat', 'deadlift', 'romanian-deadlift', 'dips', 'bulgarian-split-squat', 'leg-press', 'hack-squat',
  'cable-fly', 'pec-deck', 'lat-pulldown', 'cable-row', 'straight-arm-pulldown', 'triceps-pushdown', 'skullcrusher',
  'bench-press', 'incline-barbell-press', 'close-grip-bench', 'seated-leg-curl', 'pull-up', 'overhead-triceps',
  'db-bench-press', 'db-walking-lunge', 'reverse-lunge', 'push-up', 'decline-push-up', 'bodyweight-squat', 'inverted-row', 'step-up',
])
export const thumbPose = (key: string) => (THUMB_0.has(key) ? 0 : 1)
