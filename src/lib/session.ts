import type { Exercise, Program, Session, SessionExercise, WorkoutSet } from '../db/types'
import { nowIso, num, signed, uid } from './util'

export const CATEGORY_LABEL = { push: 'Push', pull: 'Pull', legs: 'Legs', fullbody: 'Full Body', cali: 'Calisthenics' } as const
export const CARDIO_LABEL = { bike: 'Fietsen', run: 'Lopen', row: 'Roeien' } as const
export const sessionTitle = (s: { category: Session['category']; day: string }) => `${CATEGORY_LABEL[s.category]} ${s.day}`

/** Een momentopname van het schema: latere wijzigingen raken deze sessie niet. */
export function buildSession(p: Program, exercises: Map<string, Exercise>): Session {
  const t = nowIso()
  return {
    id: uid(), programId: p.id, category: p.category, day: p.day, startedAt: t, endedAt: null, updatedAt: t,
    cardio: [], complaints: null, notes: [],
    exercises: p.exerciseIds.map((id) => exercises.get(id)).filter((e): e is Exercise => !!e && !e.deletedAt)
      .map((e) => ({ id: uid(), exerciseId: e.id, name: e.name, muscle: e.muscle, art: e.art, load: e.load, unit: e.unit, variant: '', status: 'open', sets: [], note: '' })),
  }
}

export const newSet = (from?: WorkoutSet | null): WorkoutSet => ({ id: uid(), weightKg: from?.weightKg ?? null, reps: from?.reps ?? null })

export const validWeight = (w: number | null) => w !== null && Number.isFinite(w) && w >= 0 && w <= 2000
export const validReps = (r: number | null) => r !== null && Number.isInteger(r) && r >= 1 && r <= 10000

export interface SetProblem { exercise: SessionExercise; index: number; text: string }
export function setProblem(s: WorkoutSet, unit: SessionExercise['unit']): string | null {
  const w = !validWeight(s.weightKg)
  const r = !validReps(s.reps)
  const what = unit === 'seconds' ? 'seconden' : 'herhalingen'
  if (w && r) return `vul gewicht en ${what} in`
  if (w) return 'vul een geldig gewicht in'
  if (r) return `vul een geldig aantal ${what} in`
  return null
}
export const findProblems = (s: Session): SetProblem[] =>
  s.exercises.flatMap((exercise) => exercise.sets.flatMap((set, index) => {
    const text = setProblem(set, exercise.unit)
    return text ? [{ exercise, index, text }] : []
  }))

/** Oefeningen met sets zijn uitgevoerd, de rest telt als overgeslagen. */
export function finishSession(s: Session, at = nowIso()): Session {
  return { ...s, endedAt: at, updatedAt: at, exercises: s.exercises.map((e) => ({ ...e, status: e.sets.length ? 'done' : 'skipped' })) }
}

export const durationMs = (s: Session, now = Date.now()) => (s.endedAt ? Date.parse(s.endedAt) : now) - Date.parse(s.startedAt)
export const doneExercises = (s: Session) => s.exercises.filter((e) => e.status === 'done')
export const setCount = (s: Session) => s.exercises.reduce((n, e) => n + e.sets.length, 0)

/* ---------- vergelijken ---------- */

export const comparable = (a: SessionExercise, b: SessionExercise) => a.load === b.load && a.unit === b.unit && a.variant === b.variant
export const fullName = (e: Pick<SessionExercise, 'name' | 'variant'>) => (e.variant ? `${e.name} (${e.variant.toLowerCase()})` : e.name)

export interface Previous { session: Session; exercise: SessionExercise }

/**
 * Vorige keer dat exact dezelfde oefening werd uitgevoerd, met dezelfde manier van registreren
 * (gewicht per hand / totaal, herhalingen / seconden) en in dezelfde variant. Andere oefeningen tellen nooit mee.
 */
export function findPrevious(sessions: Session[], cur: SessionExercise, before: string, excludeSession: string): Previous | null {
  let best: Previous | null = null
  for (const s of sessions) {
    if (!s.endedAt || s.id === excludeSession || s.startedAt >= before) continue
    if (best && s.startedAt <= best.session.startedAt) continue
    const e = s.exercises.find((x) => x.exerciseId === cur.exerciseId && x.status === 'done' && x.sets.length && comparable(x, cur))
    if (e) best = { session: s, exercise: e }
  }
  return best
}

const valid = (sets: WorkoutSet[]) => sets.filter((s) => validWeight(s.weightKg) && validReps(s.reps)) as { id: string; weightKg: number; reps: number }[]
export function topSet(sets: WorkoutSet[]) {
  return valid(sets).reduce<{ weightKg: number; reps: number } | null>((b, s) => (!b || s.weightKg > b.weightKg || (s.weightKg === b.weightKg && s.reps > b.reps) ? s : b), null)
}

export interface Comparison { topDiff: number; repsDiff: number; setsDiff: number; repsAtTopDiff: number | null; highlights: string[] }
export function compare(cur: SessionExercise, prev: SessionExercise): Comparison | null {
  const a = valid(prev.sets)
  const b = valid(cur.sets)
  const ta = topSet(prev.sets)
  const tb = topSet(cur.sets)
  if (!ta || !tb) return null
  const sum = (x: { reps: number }[]) => x.reduce((n, s) => n + s.reps, 0)
  const topDiff = tb.weightKg - ta.weightKg
  const repsDiff = sum(b) - sum(a)
  const setsDiff = b.length - a.length
  const repsAtTopDiff = topDiff === 0 ? tb.reps - ta.reps : null
  const word = cur.unit === 'seconds' ? 'seconden' : 'herhalingen'
  const highlights: string[] = []
  if (topDiff > 0) highlights.push(`Meer gewicht: ${signed(topDiff, 2)} kg`)
  if (repsAtTopDiff && repsAtTopDiff > 0) highlights.push(`Meer ${word} op je topgewicht: ${signed(repsAtTopDiff, 0)}`)
  else if (repsDiff > 0) highlights.push(`Meer ${word} in totaal: ${signed(repsDiff, 0)}`)
  if (setsDiff > 0) highlights.push(`Meer sets: ${signed(setsDiff, 0)}`)
  return { topDiff, repsDiff, setsDiff, repsAtTopDiff, highlights }
}

export function fmtSet(s: WorkoutSet, e: Pick<SessionExercise, 'load' | 'unit'>): string {
  const r = `${s.reps ?? '?'}${e.unit === 'seconds' ? ' s' : ''}`
  if (e.load === 'body') return s.weightKg ? `+${num(s.weightKg, 2)} kg × ${r}` : e.unit === 'seconds' ? r : `${r} herh.`
  return `${s.weightKg === null ? '?' : num(s.weightKg, 2)} kg × ${r}`
}
/** Lichaamsgewicht of met extra gewicht? Enkel zinvol bij oefeningen met load 'body'. */
export const isWeighted = (e: Pick<SessionExercise, 'load' | 'sets'>) => e.load === 'body' && e.sets.some((s) => (s.weightKg ?? 0) > 0)
export const loadLabel = (l: SessionExercise['load']) => (l === 'perHand' ? 'kg per hand' : l === 'body' ? 'extra kg' : 'kg')
export const unitLabel = (u: SessionExercise['unit']) => (u === 'seconds' ? 'seconden' : 'herhalingen')

/**
 * Voorstel voor de volgende training. Push/Pull/Legs wisselen af (Push A → Pull A → Legs A → Push B …);
 * Full Body en Calisthenics lopen binnen hun eigen reeks A → B → C door.
 */
const ROTATIONS = [
  ['push-A', 'pull-A', 'legs-A', 'push-B', 'pull-B', 'legs-B', 'push-C', 'pull-C', 'legs-C'],
  ['fullbody-A', 'fullbody-B', 'fullbody-C'],
  ['cali-A', 'cali-B', 'cali-C'],
]
export function nextProgramId(sessions: Session[]): string {
  const last = sessions.filter((s) => s.endedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
  const r = ROTATIONS.find((x) => x.includes(last?.programId)) ?? ROTATIONS[0]
  return last ? r[(r.indexOf(last.programId) + 1) % r.length] : r[0]
}
