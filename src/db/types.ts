/**
 * Entiteiten en relaties (alles met stabiele ID's):
 *
 *   Exercise ──< ExerciseVariant
 *      ^               ^
 *      └─ ProgramItem ─┘        Program  ──< ProgramItem       (standaardschema of eigen training)
 *                               Plan     ──< PlanItem ──> Program   (trainingsreeks)
 *   Session ──< SessionExercise (momentopname van de oefening) ──< WorkoutSet
 *   Favorite ──> Exercise
 *
 * Onderdelen die altijd samen gelezen en bewaard worden (varianten, schema-items, sets) staan in het
 * document van hun eigenaar. Zo is elke wijziging atomair en kan een halve bewaring niet voorkomen.
 */
export type Category = 'push' | 'pull' | 'legs' | 'fullbody' | 'cali' | 'mix'
export type Equipment = 'machine' | 'cable' | 'dumbbell' | 'barbell' | 'smith' | 'kettlebell' | 'bodyweight' | 'band' | 'pullupbar' | 'dipstation' | 'bench' | 'other' | 'none'
export type Level = 1 | 2 | 3
export type Mechanic = 'compound' | 'isolation'
export type Execution = 'bilateral' | 'unilateral' | 'alternating' | 'static'
export type Day = 'A' | 'B' | 'C'
export type ExerciseStatus = 'open' | 'done' | 'skipped'
export type CardioType = 'bike' | 'run' | 'row'
/** total = totaalgewicht, perHand = kg per dumbbell/kant, body = extra gewicht bovenop lichaamsgewicht */
export type LoadType = 'total' | 'perHand' | 'body'
export type RepUnit = 'reps' | 'seconds'

export interface Settings {
  key: 'settings'
  username: string
  birthDate: string | null
  heightCm: number | null
  refSex: 'm' | 'v'
  theme: 'light' | 'dark'
  setupDone: boolean
  lastExportAt: string | null
  /** begin van het gebruik: de eerste back-upherinnering komt pas een maand later */
  firstUseAt: string | null
  updatedAt: string
}

export interface Measurement {
  id: string
  date: string
  weightKg: number
  bodyFatPct: number
  waistCm: number | null
  createdAt: string
  updatedAt: string
}

export interface ExerciseVariant { id: string; name: string }

export interface Exercise {
  id: string
  name: string
  muscle: string
  secondary: string[]
  description: string
  tips: string[]
  cautions: string[]
  steps: string[]
  mistakes: string[]
  /** eenvoudigere en moeilijkere vorm */
  easier: string
  harder: string
  /** registreerbare varianten; de gewone uitvoering heeft geen variant */
  variants: ExerciseVariant[]
  categories: Category[]
  equipment: Equipment[]
  level: Level
  mechanic: Mechanic
  execution: Execution
  /** eigen foto als data-URL (verkleind), heeft voorrang op de illustratie */
  image: string | null
  /** sleutel van de illustratie in src/art/scenes.ts */
  art: string | null
  load: LoadType
  unit: RepUnit
  builtin: boolean
  /** true zodra de gebruiker een ingebouwde oefening zelf heeft aangepast */
  customized: boolean
  deletedAt: string | null
  updatedAt: string
}

export interface ProgramItem { id: string; exerciseId: string; variantId: string | null }

/** Trainingsschema: standaard (Push A …) of zelf gemaakt. Verwijst naar oefeningen, kopieert ze nooit. */
export interface Program {
  id: string
  kind: 'standard' | 'custom'
  name: string
  description: string
  category: Category
  day: Day | null
  items: ProgramItem[]
  createdAt: string
  deletedAt: string | null
  updatedAt: string
}

export interface PlanItem { id: string; programId: string }
export interface PlanLog { sessionId: string; itemId: string; programId: string; title: string; at: string }

/** Trainingsreeks: vaste volgorde van schema's met eigen voortgang. */
export interface Plan {
  id: string
  name: string
  description: string
  items: PlanItem[]
  /** ID van het item dat als volgende aan de beurt is */
  cursor: string | null
  status: 'new' | 'active' | 'paused' | 'ended'
  /** hoeveelste keer de reeks doorlopen wordt, vanaf 1 */
  round: number
  log: PlanLog[]
  activations: { from: string; to: string | null }[]
  createdAt: string
  deletedAt: string | null
  updatedAt: string
}

/** Uitgezette favorieten blijven bestaan (on: false), zodat samenvoegen van back-ups klopt. */
export interface Favorite { id: string; on: boolean; updatedAt: string }

export interface WorkoutSet {
  id: string
  weightKg: number | null
  reps: number | null
}

/** Momentopname van de oefening: blijft kloppen als de oefening later wijzigt of verdwijnt. */
export interface SessionExercise {
  id: string
  exerciseId: string
  name: string
  muscle: string
  art: string | null
  load: LoadType
  unit: RepUnit
  /** null = gewone uitvoering */
  variantId: string | null
  /** naam van de variant op dat moment, '' = gewone uitvoering */
  variant: string
  status: ExerciseStatus
  sets: WorkoutSet[]
  note: string
}

export interface CardioEntry {
  id: string
  type: CardioType
  minutes: number
  distanceKm: number | null
  /** vrije tekst: "28 km/u" of "5:30 /km" */
  pace: string
  note: string
}

/** Volledige checklist zoals die er toen uitzag, met wat aangeduid was. */
export interface ComplaintEntry {
  itemId: string
  group: string
  label: string
  checked: boolean
}

export interface SessionNote {
  id: string
  text: string
  createdAt: string
}

export interface Session {
  id: string
  programId: string
  /** naam van de training op dat moment */
  title: string
  category: Category
  day: Day | null
  startedAt: string
  endedAt: string | null
  /** null zolang de training loopt */
  outcome: 'completed' | 'aborted' | null
  /** ingevuld als deze training bij de start aan de beurt was in de actieve reeks */
  plan: { planId: string; itemId: string } | null
  exercises: SessionExercise[]
  cardio: CardioEntry[]
  /** null = checklist nog niet ingevuld */
  complaints: ComplaintEntry[] | null
  notes: SessionNote[]
  updatedAt: string
}

export interface ChecklistItem {
  id: string
  group: string
  label: string
  builtin: boolean
  order: number
  deletedAt: string | null
  updatedAt: string
}

export interface RestorePoint {
  id: string
  createdAt: string
  reason: string
  json: string
}
