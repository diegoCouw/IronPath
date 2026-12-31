import { SEED_BY_ID } from '../data/exercises'
import { CATEGORY_NAMES } from '../data/meta'
import { nowIso } from '../lib/util'
import type { Category, Day, Exercise, ExerciseVariant, Plan, Program, Session, SessionExercise } from './types'

export const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
/** Stabiel ID voor een standaardvariant: hangt enkel af van oefening en naam. */
export const variantId = (exerciseId: string, name: string) => `${exerciseId}--${slug(name)}`
export const toVariants = (exerciseId: string, names: string[]): ExerciseVariant[] => names.map((name) => ({ id: variantId(exerciseId, name), name }))

/* ---------- standaardreeksen ---------- */
const EPOCH = '2000-01-01T00:00:00.000Z'
const SEEDS: [id: string, name: string, description: string, programs: string[]][] = [
  // Legs B (Romanian deadlift) staat bewust niet na Pull B (deadlift): zo krijgt je onderrug tijd om te herstellen
  ['reeks-ppl', 'Push Pull Legs', 'De negen standaardtrainingen, afwisselend. Past bij 4 tot 6 trainingen per week. Train je minder vaak, kies dan Full Body.', ['push-A', 'pull-A', 'legs-A', 'push-B', 'pull-B', 'legs-C', 'push-C', 'pull-C', 'legs-B']],
  ['reeks-fullbody', 'Full Body', 'Drie trainingen voor het hele lichaam. Past bij 2 of 3 trainingen per week, met telkens een rustdag ertussen.', ['fullbody-A', 'fullbody-B', 'fullbody-C']],
  ['reeks-calisthenics', 'Calisthenics', 'Drie trainingen met je eigen lichaamsgewicht. Past bij 2 tot 4 trainingen per week.', ['cali-A', 'cali-B', 'cali-C']],
]
export const seedPlans = (): Plan[] => SEEDS.map(([id, name, description, programs]) => {
  const items = programs.map((programId) => ({ id: `${id}:${programId}`, programId }))
  return { id, name, description, items, cursor: items[0].id, status: 'new', round: 1, log: [], activations: [], createdAt: EPOCH, deletedAt: null, updatedAt: EPOCH }
})

const OLD_TEXT = ['De negen standaardtrainingen, afwisselend.', 'Drie trainingen voor het hele lichaam.', 'Drie trainingen met je eigen lichaamsgewicht.']
const OLD_PPL = 'push-A,pull-A,legs-A,push-B,pull-B,legs-B,push-C,pull-C,legs-C'
/**
 * Brengt standaardreeksen bij die je nooit zelf wijzigde. De volgorde van Push Pull Legs verandert enkel als dat je
 * huidige ronde niet stoort: tot en met plaats 6 blijf je op dezelfde plaats, daarna wachten we tot de volgende ronde.
 */
export function refreshSeedPlans(plans: Plan[], reorder: boolean): Plan[] {
  return plans.flatMap((p) => {
    const seed = seedPlans().find((x) => x.id === p.id)
    if (!seed || p.deletedAt) return []
    let n = p
    if (OLD_TEXT.includes(p.description)) n = { ...n, description: seed.description }
    if (reorder && p.id === 'reeks-ppl' && p.items.map((i) => i.programId).join() === OLD_PPL) {
      const at = Math.max(0, p.items.findIndex((i) => i.id === p.cursor))
      if (at <= 5) { const items = [0, 1, 2, 3, 4, 8, 6, 7, 5].map((k) => p.items[k]); n = { ...n, items, cursor: items[at].id } }
    }
    return n === p ? [] : [n]
  })
}

/* ---------- versie 1 → 2 ---------- */
type Old<T, K extends keyof T, X> = Omit<T, K> & X
type Exercise1 = Old<Exercise, 'variants' | 'categories' | 'equipment' | 'level' | 'mechanic' | 'execution' | 'image', { variants?: string[] }>
interface Program1 { id: string; category: Category; day: Day; focus: string; exerciseIds: string[]; updatedAt: string }
type SessionExercise1 = Old<SessionExercise, 'variantId' | 'variant', { variant?: string }>
type Session1 = Old<Session, 'title' | 'outcome' | 'plan' | 'exercises', { exercises: SessionExercise1[] }>
export interface Rows1 { settings?: { setupDone?: boolean }; exercises: Exercise1[]; programs: Program1[]; sessions: Session1[] }

/**
 * Zet gegevens van versie 1 om. Wordt gebruikt voor de database op het toestel én voor oude back-ups,
 * zodat beide altijd hetzelfde resultaat geven. Er gaat niets verloren: enkel velden komen erbij.
 */
export function migrate1to2(o: Rows1): { exercises: Exercise[]; programs: Program[]; sessions: Session[]; plans: Plan[] } {
  const exercises = o.exercises.map((e): Exercise => {
    const seed = SEED_BY_ID.get(e.id)
    const inPrograms = [...new Set(o.programs.filter((p) => p.exerciseIds.includes(e.id)).map((p) => p.category))]
    return {
      ...e, steps: e.steps ?? [], mistakes: e.mistakes ?? [], easier: e.easier ?? '', harder: e.harder ?? '',
      variants: toVariants(e.id, e.variants ?? []), image: null,
      categories: seed?.categories ?? inPrograms, equipment: seed?.equipment ?? (e.load === 'body' ? ['bodyweight'] : []),
      level: seed?.level ?? 1, mechanic: seed?.mechanic ?? 'compound', execution: seed?.execution ?? 'bilateral',
    }
  })
  const programs = o.programs.map(({ exerciseIds, focus, ...p }): Program => ({
    ...p, kind: 'standard', name: `${CATEGORY_NAMES[p.category]} ${p.day}`, description: focus, createdAt: EPOCH, deletedAt: null,
    items: exerciseIds.map((exerciseId) => ({ id: `${p.id}:${exerciseId}`, exerciseId, variantId: null })),
  }))
  const sessions = o.sessions.map((s): Session => ({
    ...s, title: `${CATEGORY_NAMES[s.category]} ${s.day}`, outcome: s.endedAt ? 'completed' : null, plan: null,
    exercises: s.exercises.map((e) => ({ ...e, variant: e.variant ?? '', variantId: e.variant ? variantId(e.exerciseId, e.variant) : null })),
  }))
  // De vroegere vaste rotatie wordt een gewone reeks die verdergaat waar je zat.
  const plans = seedPlans()
  if (o.settings?.setupDone) {
    const last = sessions.filter((s) => s.endedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
    const plan = plans.find((p) => p.items.some((i) => i.programId === last?.programId)) ?? plans[0]
    const at = plan.items.findIndex((i) => i.programId === last?.programId)
    const t = nowIso()
    Object.assign(plan, { cursor: plan.items[(at + 1) % plan.items.length].id, status: 'active', activations: [{ from: t, to: null }], updatedAt: t })
  }
  return { exercises, programs, sessions, plans }
}
