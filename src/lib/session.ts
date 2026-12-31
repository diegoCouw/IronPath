import type { Exercise, Program, Session, SessionExercise, WorkoutSet } from '../db/types'
import { CATEGORY_NAMES } from '../data/meta'
import { ASSISTED } from '../data/coach'
import { nowIso, num, signed, uid } from './util'

export const CATEGORY_LABEL = CATEGORY_NAMES
export const CARDIO_LABEL = { bike: 'Fietsen', run: 'Lopen', row: 'Roeien' } as const
export const sessionTitle = (s: { title: string } | { name: string }) => ('title' in s ? s.title : s.name)

/** Momentopname van één oefening. null als de oefening niet meer bestaat. */
export function snapshot(e: Exercise | undefined, variantId: string | null = null): SessionExercise | null {
  if (!e || e.deletedAt) return null
  const v = e.variants.find((x) => x.id === variantId)
  return { id: uid(), exerciseId: e.id, name: e.name, muscle: e.muscle, art: e.art, load: e.load, unit: e.unit, variantId: v?.id ?? null, variant: v?.name ?? '', status: 'open', sets: [], note: '' }
}

/** Een momentopname van het schema: latere wijzigingen aan schema of bibliotheek raken deze sessie niet. */
export function buildSession(p: Program, exercises: Map<string, Exercise>): Session {
  const t = nowIso()
  return {
    id: uid(), programId: p.id, title: p.name, category: p.category, day: p.day, startedAt: t, endedAt: null, outcome: null, plan: null, updatedAt: t,
    cardio: [], complaints: null, notes: [],
    exercises: p.items.map((i) => snapshot(exercises.get(i.exerciseId), i.variantId)).filter((e) => e !== null),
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
export function finishSession(s: Session, at = nowIso(), outcome: 'completed' | 'aborted' = 'completed'): Session {
  return { ...s, endedAt: at, outcome, updatedAt: at, exercises: s.exercises.map((e) => ({ ...e, status: e.sets.length ? 'done' : 'skipped' })) }
}

/** Zo lang mag er niets geregistreerd zijn voor we aannemen dat je vergat af te ronden. */
export const FORGOTTEN_MS = 2 * 3600000
/** Vergeten af te ronden? Dan eindigt de training bij je laatste registratie, niet uren later. */
export const endTime = (s: Pick<Session, 'startedAt' | 'updatedAt'>, now = nowIso()) =>
  Date.parse(now) - Date.parse(s.updatedAt) > FORGOTTEN_MS && s.updatedAt >= s.startedAt ? s.updatedAt : now

/** Iets geregistreerd? Enkel dan kan een training 'afgerond' zijn. */
export const hasWork = (s: Pick<Session, 'exercises' | 'cardio'>) => s.cardio.length > 0 || s.exercises.some((e) => e.sets.length > 0)

export const durationMs = (s: Session, now = Date.now()) => (s.endedAt ? Date.parse(s.endedAt) : now) - Date.parse(s.startedAt)
export const doneExercises = (s: Session) => s.exercises.filter((e) => e.status === 'done')
export const setCount = (s: Session) => s.exercises.reduce((n, e) => n + e.sets.length, 0)

/* ---------- vergelijken ---------- */

export const comparable = (a: SessionExercise, b: SessionExercise) => a.load === b.load && a.unit === b.unit && a.variantId === b.variantId
export const fullName = (e: Pick<SessionExercise, 'name' | 'variant'>) => (e.variant ? `${e.name} (${e.variant.toLowerCase()})` : e.name)

export interface Previous { session: Session; exercise: SessionExercise }

/**
 * Vorige keer dat exact dezelfde oefening werd uitgevoerd, met dezelfde manier van registreren
 * (gewicht per hand / totaal, herhalingen / seconden) en in dezelfde variant. Andere oefeningen tellen nooit mee.
 */
export function findPrevious(sessions: Session[], cur: SessionExercise, before: string, own: Session): Previous | null {
  const same = (s: Session, needDone: boolean) => s.exercises.filter((x) => x.exerciseId === cur.exerciseId && comparable(x, cur) && (!needDone || (x.status === 'done' && x.sets.length)))
  let best: { session: Session; list: SessionExercise[] } | null = null
  for (const s of sessions) {
    if (!s.endedAt || s.id === own.id || s.startedAt >= before) continue
    if (best && s.startedAt <= best.session.startedAt) continue
    const list = same(s, true)
    if (list.length) best = { session: s, list }
  }
  if (!best) return null
  // Staat dezelfde oefening meermaals in de training, vergelijk dan de eerste met de eerste, de tweede met de tweede …
  const nth = Math.max(0, same({ ...own, exercises: own.exercises.map((x) => (x.id === cur.id ? cur : x)) }, false).findIndex((x) => x.id === cur.id))
  return { session: best.session, exercise: best.list[Math.min(nth, best.list.length - 1)] }
}

const valid = (sets: WorkoutSet[]) => sets.filter((s) => validWeight(s.weightKg) && validReps(s.reps)) as { id: string; weightKg: number; reps: number }[]
/** Bij een assistentietoestel is het genoteerde gewicht tegengewicht: minder is daar zwaarder. */
export const isAssisted = (e: Pick<SessionExercise, 'exerciseId'>) => ASSISTED.has(e.exerciseId)
/** Zwaarste set; bij gelijk gewicht die met de meeste herhalingen. */
export function topSet(e: Pick<SessionExercise, 'exerciseId' | 'sets'>) {
  const k = isAssisted(e) ? -1 : 1
  return valid(e.sets).reduce<{ weightKg: number; reps: number } | null>((b, s) => (!b || k * s.weightKg > k * b.weightKg || (s.weightKg === b.weightKg && s.reps > b.reps) ? s : b), null)
}

export interface Comparison { topDiff: number; repsDiff: number; setsDiff: number; repsAtTopDiff: number | null; highlights: string[] }
export function compare(cur: SessionExercise, prev: SessionExercise): Comparison | null {
  const a = valid(prev.sets)
  const b = valid(cur.sets)
  const ta = topSet(prev)
  const tb = topSet(cur)
  if (!ta || !tb) return null
  const sum = (x: { reps: number }[]) => x.reduce((n, s) => n + s.reps, 0)
  const topDiff = tb.weightKg - ta.weightKg
  const repsDiff = sum(b) - sum(a)
  const setsDiff = b.length - a.length
  const repsAtTopDiff = topDiff === 0 ? tb.reps - ta.reps : null
  const word = cur.unit === 'seconds' ? 'seconden' : 'herhalingen'
  const highlights: string[] = []
  if (isAssisted(cur)) { if (topDiff < 0) highlights.push(`Minder hulp: ${signed(topDiff, 2)} kg tegengewicht`) }
  else if (topDiff > 0) highlights.push(`Meer gewicht: ${signed(topDiff, 2)} kg`)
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
