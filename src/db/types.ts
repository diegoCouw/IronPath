export type Category = 'push' | 'pull' | 'legs' | 'fullbody' | 'cali'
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
  /** registreerbare varianten; de gewone uitvoering is altijd '' */
  variants: string[]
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

export interface Program {
  id: string
  category: Category
  day: Day
  focus: string
  exerciseIds: string[]
  updatedAt: string
}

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
  /** '' = gewone uitvoering */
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
  category: Category
  day: Day
  startedAt: string
  endedAt: string | null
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
