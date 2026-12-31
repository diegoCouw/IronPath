/**
 * Trainingskennis die niet in de database staat: bewegingspatronen, belasting van gewrichten en richtlijnen.
 * Zo krijgen ook bestaande gebruikers meteen betere alternatieven, zonder dat hun gegevens wijzigen.
 */
import type { Exercise } from '../db/types'

/** Oefeningen waarbij het genoteerde gewicht tegengewicht is: minder kg = zwaarder. */
export const ASSISTED: ReadonlySet<string> = new Set(['assisted-pull-up'])

const groups: Record<string, string> = {
  'horizontaal drukken': 'bench-press machine-chest-press db-bench-press push-up smith-bench-press decline-bench-press cable-chest-press band-chest-press db-floor-press close-grip-bench decline-push-up dips bench-dip machine-triceps-dip',
  'schuin drukken': 'incline-db-press incline-barbell-press smith-incline-press landmine-press',
  'borst isoleren': 'cable-fly pec-deck low-cable-fly db-fly incline-db-fly db-pullover',
  'verticaal drukken': 'db-shoulder-press overhead-press arnold-press machine-shoulder-press smith-shoulder-press pike-push-up kettlebell-press push-press wall-handstand',
  'zijwaarts heffen': 'lateral-raise cable-lateral-raise machine-lateral-raise band-lateral-raise front-raise upright-row',
  'achterste schouder': 'face-pull reverse-pec-deck bent-over-reverse-fly band-pull-apart cable-reverse-fly prone-y-raise band-external-rotation',
  'verticaal trekken': 'pull-up chin-up lat-pulldown close-pulldown assisted-pull-up band-lat-pulldown straight-arm-pulldown scapular-pull-up',
  'horizontaal trekken': 'chest-supported-row one-arm-row cable-row t-bar-row bent-over-row smith-row machine-row band-row single-arm-cable-row inverted-row',
  'heup strekken': 'deadlift romanian-deadlift db-romanian-deadlift rack-pull trap-bar-deadlift sumo-deadlift kettlebell-deadlift kettlebell-swing good-morning single-leg-rdl cable-pull-through',
  'billen': 'hip-thrust glute-bridge smith-hip-thrust single-leg-hip-thrust cable-glute-kickback donkey-kick frog-pump',
  'onderrug': 'back-extension superman bird-dog',
  'kniebuiging': 'squat leg-press hack-squat goblet-squat front-squat smith-squat bodyweight-squat band-squat kettlebell-sumo-squat wall-sit',
  'eenbenig': 'bulgarian-split-squat db-walking-lunge reverse-lunge step-up split-squat barbell-lunge lateral-lunge',
  'knie strekken': 'leg-extension',
  'knie buigen': 'lying-leg-curl seated-leg-curl standing-leg-curl nordic-curl ball-leg-curl hamstring-walkout',
  'heup zijwaarts': 'hip-abduction hip-adduction band-lateral-walk',
  'kuiten': 'standing-calf-raise seated-calf-raise leg-press-calf single-leg-calf-raise db-calf-raise smith-calf-raise tibialis-raise',
  'biceps': 'barbell-curl hammer-curl incline-curl preacher-curl db-curl cable-curl ez-bar-curl concentration-curl spider-curl band-curl cable-hammer-curl reverse-curl',
  'triceps': 'triceps-pushdown overhead-triceps skullcrusher bar-pushdown band-pushdown db-overhead-extension triceps-kickback',
  'onderarmen': 'wrist-curl reverse-wrist-curl dead-hang farmers-walk',
  'schouders optrekken': 'shrug',
  'buik buigen': 'cable-crunch crunch reverse-crunch hanging-leg-raise captains-chair-raise lying-leg-raise decline-sit-up v-up bicycle-crunch flutter-kicks',
  'romp stabiel': 'plank dead-bug hollow-hold side-plank pallof-press ab-wheel l-sit mountain-climber bear-crawl suitcase-carry',
  'romp draaien': 'russian-twist cable-woodchop',
  'explosief en functioneel': 'box-jump burpee db-thruster kettlebell-clean med-ball-slam sled-push turkish-get-up wall-ball',
}
export const PATTERN: ReadonlyMap<string, string> = new Map(Object.entries(groups).flatMap(([p, ids]) => ids.split(' ').map((id) => [id, p] as const)))

export type Joint = 'schouders' | 'ellebogen' | 'polsen' | 'knieën' | 'onderrug'
const stress: Record<Joint, string> = {
  schouders: 'dips bench-dip machine-triceps-dip overhead-press upright-row arnold-press push-press wall-handstand pike-push-up db-fly incline-db-fly bench-press incline-barbell-press pull-up chin-up db-pullover turkish-get-up kettlebell-press dead-hang',
  ellebogen: 'skullcrusher close-grip-bench dips bench-dip preacher-curl barbell-curl chin-up db-overhead-extension overhead-triceps reverse-wrist-curl',
  polsen: 'push-up decline-push-up pike-push-up wall-handstand front-squat bear-crawl barbell-curl close-grip-bench l-sit burpee mountain-climber wrist-curl',
  knieën: 'squat front-squat hack-squat leg-extension bulgarian-split-squat db-walking-lunge barbell-lunge reverse-lunge step-up box-jump wall-sit burpee db-thruster wall-ball smith-squat',
  onderrug: 'deadlift romanian-deadlift good-morning bent-over-row t-bar-row rack-pull sumo-deadlift squat front-squat barbell-lunge kettlebell-swing single-leg-rdl superman ab-wheel decline-sit-up v-up lying-leg-raise bent-over-reverse-fly back-extension russian-twist',
}
export const JOINTS = Object.keys(stress) as Joint[]
const STRESS = new Map(JOINTS.map((j) => [j, new Set(stress[j].split(' '))]))
/** Gewrichten waar deze beweging relatief veel van vraagt. Algemene trainingskennis, geen medisch advies. */
export const stressOf = (id: string): Joint[] => JOINTS.filter((j) => STRESS.get(j)!.has(id))

export interface Alternative { e: Exercise; /** gewrichten die deze oefening minder belast dan het origineel */ spares: Joint[] }
/**
 * Alternatieven met hetzelfde bewegingspatroon (of, voor eigen oefeningen, dezelfde spier en soort).
 * Eerst wat gevoelige gewrichten spaart, dan ander materiaal, dan een gelijk of lager niveau.
 */
export function alternatives(e: Exercise, all: Exercise[], max = 4): Alternative[] {
  const pattern = PATTERN.get(e.id)
  const mine = stressOf(e.id)
  const score = (x: Exercise) => {
    const spared = mine.filter((j) => !stressOf(x.id).includes(j)).length
    const samePattern = !!pattern && PATTERN.get(x.id) === pattern
    return (samePattern ? 6 : 0) + (x.muscle === e.muscle ? 4 : 0) + (x.mechanic === e.mechanic ? 2 : 0) + spared * 2.5
      + (x.equipment.some((q) => e.equipment.includes(q) && q !== 'bench' && q !== 'bodyweight') ? 0 : 1) + (x.level <= e.level ? 1 : -1) + (x.equipment.includes('band') ? 0 : 0.5) + ((x.load === 'body') === (e.load === 'body') ? 1 : 0)
  }
  return all
    .filter((x) => x.id !== e.id && !x.deletedAt && (x.muscle === e.muscle || (!!pattern && PATTERN.get(x.id) === pattern)))
    .map((x) => ({ x, s: score(x) }))
    .filter(({ s }) => s >= 6)
    .sort((a, b) => b.s - a.s || a.x.name.localeCompare(b.x.name, 'nl'))
    .slice(0, max)
    .map(({ x }) => ({ e: x, spares: mine.filter((j) => !stressOf(x.id).includes(j)) }))
}

/* ---------- richtlijnen ---------- */
export interface Guide { sets: number; min: number; max: number; unit: 'reps' | 'seconds' }
/** Vertrekpunt per oefening: zware basisoefeningen lager in herhalingen, isolatie en lichaamsgewicht hoger. */
export function guide(e: Pick<Exercise, 'unit' | 'mechanic' | 'load' | 'level' | 'muscle'>): Guide {
  if (e.unit === 'seconds') return { sets: 3, min: 20, max: 45, unit: 'seconds' }
  if (e.load === 'body') return { sets: 3, min: 6, max: 15, unit: 'reps' }
  if (e.mechanic === 'isolation') return e.muscle === 'Kuiten' ? { sets: 3, min: 10, max: 20, unit: 'reps' } : { sets: 3, min: 10, max: 15, unit: 'reps' }
  return e.level === 3 ? { sets: 3, min: 5, max: 8, unit: 'reps' } : { sets: 3, min: 6, max: 12, unit: 'reps' }
}
export const guideText = (g: Guide) => `${g.sets} sets van ${g.min} tot ${g.max} ${g.unit === 'seconds' ? 'seconden' : 'herhalingen'}`

/** Dubbele progressie: pas als elke set bovenaan de marge zit, wordt het zwaarder. */
export function progressTip(prev: { sets: { weightKg: number | null; reps: number | null }[] }, g: Guide, load: Exercise['load'], assisted = false): string | null {
  const sets = prev.sets.filter((s) => s.reps !== null)
  if (sets.length < 2 || !sets.every((s) => s.reps! >= g.max)) return null
  if (g.unit === 'seconds') return `Je haalde vorige keer in elke set minstens ${g.max} seconden. Probeer een moeilijkere vorm.`
  if (assisted) return `Je haalde vorige keer in elke set minstens ${g.max} herhalingen. Probeer iets minder tegengewicht.`
  return `Je haalde vorige keer in elke set minstens ${g.max} herhalingen. Probeer ${load === 'body' ? 'een moeilijkere variant of wat extra gewicht' : 'iets meer gewicht'}.`
}

/* ---------- overzicht van een training ---------- */
export interface WorkoutStats { sets: number; minutes: [number, number]; muscles: [string, number][] }
/** Geschat volume bij 3 sets per oefening: een set telt 1 voor de primaire en een half voor elke secundaire spier. */
export function workoutStats(list: Exercise[]): WorkoutStats {
  const m = new Map<string, number>()
  let sets = 0
  let min = 5 // opwarmen
  for (const e of list) {
    const n = guide(e).sets
    sets += n
    min += n * (e.mechanic === 'compound' ? 3 : 2.2) * (e.execution === 'unilateral' ? 1.3 : 1)
    m.set(e.muscle, (m.get(e.muscle) ?? 0) + n)
    for (const s of e.secondary) m.set(s, (m.get(s) ?? 0) + n / 2)
  }
  const r = (x: number) => Math.round(x / 5) * 5
  return { sets, minutes: [r(min * 0.9), r(min * 1.15)], muscles: [...m].sort((a, b) => b[1] - a[1]) }
}
