import { SEED_CHECKLIST, CUSTOM_GROUP } from '../data/checklist'
import { SEED_EXERCISES, SEED_PROGRAMS, SEED_VERSION } from '../data/exercises'
import { activate, advance, repairPlans, upNext, withItems } from '../lib/plans'
import { buildSession, endTime, finishSession, hasWork, snapshot } from '../lib/session'
import { nowIso, uid } from '../lib/util'
import { db } from './db'
import { refreshSeedPlans, seedPlans, toVariants } from './migrate'
import type { ChecklistItem, Exercise, Plan, Program, ProgramItem, Session, Settings } from './types'
import { CATEGORY_NAMES } from '../data/meta'

const EPOCH = '2000-01-01T00:00:00.000Z'

export const DEFAULT_SETTINGS: Settings = {
  key: 'settings', username: '', birthDate: null, heightCm: null, refSex: 'm', theme: 'dark',
  setupDone: false, lastExportAt: null, firstUseAt: null, updatedAt: EPOCH,
}

const seedExercise = (s: (typeof SEED_EXERCISES)[number]): Exercise =>
  ({ ...s, variants: toVariants(s.id, s.variants), art: s.id, image: null, builtin: true, customized: false, deletedAt: null, updatedAt: EPOCH })
const seedProgram = (p: (typeof SEED_PROGRAMS)[number]): Program => ({
  id: p.id, kind: 'standard', name: `${CATEGORY_NAMES[p.category]} ${p.day}`, description: p.focus, category: p.category, day: p.day,
  items: p.exerciseIds.map((exerciseId) => ({ id: `${p.id}:${exerciseId}`, exerciseId, variantId: null })), createdAt: EPOCH, deletedAt: null, updatedAt: EPOCH,
})

/**
 * Zet de standaardinhoud klaar en houdt ze bij na een update.
 * Raakt nooit iets aan wat de gebruiker zelf wijzigde of verwijderde.
 */
export async function ensureSeed(force = false) {
  await db.transaction('rw', [db.settings, db.exercises, db.programs, db.checklist, db.meta, db.measurements, db.sessions, db.plans], () => seed(force))
}
async function seed(force: boolean) {
  if (!(await db.settings.get('settings'))) await db.settings.add(DEFAULT_SETTINGS)
  // Al in gebruik van voor dit veld bestond: neem de oudste registratie, anders vandaag
  const cur = (await db.settings.get('settings'))!
  if (cur.setupDone && !cur.firstUseAt) {
    const dates = [...(await db.measurements.toArray()).map((m) => m.createdAt), ...(await db.sessions.toArray()).map((s) => s.startedAt)].sort()
    await db.settings.update('settings', { firstUseAt: dates[0] ?? nowIso() })
  }
  if (!(await db.meta.get('plansSeeded'))) {
    for (const p of seedPlans()) if (!(await db.plans.get(p.id))) await db.plans.add(p)
    await db.meta.put({ key: 'plansSeeded', value: true })
  }
  const v = (await db.meta.get('seedVersion'))?.value
  if (v === SEED_VERSION && !force) { await tidyPlans(); return }
  const have = new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
  const put: Exercise[] = []
  for (const s of SEED_EXERCISES) {
    const cur = have.get(s.id)
    const fresh = seedExercise(s)
    if (!cur) put.push(fresh)
    else if (cur.builtin && !cur.customized) put.push({ ...fresh, deletedAt: cur.deletedAt, updatedAt: cur.updatedAt })
  }
  if (put.length) await db.exercises.bulkPut(put)
  // Een standaardtraining die je zelf aanpaste (updatedAt gewijzigd) blijft zoals jij ze maakte
  for (const p of SEED_PROGRAMS) {
    const cur = await db.programs.get(p.id)
    if (!cur || (cur.updatedAt === EPOCH && !cur.deletedAt)) await db.programs.put(seedProgram(p))
  }
  for (const [i, c] of SEED_CHECKLIST.entries())
    if (!(await db.checklist.get(c.id))) await db.checklist.add({ ...c, builtin: true, order: i, deletedAt: null, updatedAt: EPOCH })
  await db.meta.put({ key: 'seedVersion', value: SEED_VERSION })
  await tidyPlans()
}
const PPL_ORDER = 'pplOrder'
/** Houdt reeksen kloppend; enkel binnen een schrijftransactie met plans, programs en meta. */
async function tidyPlans() {
  const plans = await db.plans.toArray()
  // Eenmalig, en nooit tijdens een lopende training
  const reorder = !(await db.meta.get(PPL_ORDER)) && !(await getActive())
  const fresh = refreshSeedPlans(plans, reorder)
  if (fresh.some((p) => p.items !== plans.find((x) => x.id === p.id)?.items)) await db.meta.put({ key: PPL_ORDER, value: true })
  if (fresh.length) await db.plans.bulkPut(fresh)
  const fixed = repairPlans(fresh.length ? await db.plans.toArray() : plans, await db.programs.toArray())
  if (fixed.length) await db.plans.bulkPut(fixed)
}

/* ---------- instellingen ---------- */
export const cleanName = (s: string) => s.replace(/\s+/g, ' ').trim()

export class ValidationError extends Error {}

export async function saveSettings(patch: Partial<Omit<Settings, 'key'>>) {
  const p = { ...patch }
  if (p.username !== undefined) {
    p.username = cleanName(p.username)
    if (!p.username) throw new ValidationError('Vul een gebruikersnaam in. Je vorige naam blijft behouden.')
  }
  const n = await db.settings.update('settings', { ...p, updatedAt: nowIso() })
  if (!n && !(await db.settings.get('settings'))) await db.settings.put({ ...DEFAULT_SETTINGS, ...p, updatedAt: nowIso() })
}

/* ---------- sessies ---------- */
/** De lopende training. Zoekt van nieuw naar oud en stopt bij de eerste treffer, zodat een lange historiek niet telkens gelezen wordt. */
export const getActive = (): Promise<Session | undefined> => db.sessions.orderBy('startedAt').reverse().filter((s) => !s.endedAt).first()

export async function startSession(programId: string): Promise<Session> {
  return db.transaction('rw', db.sessions, db.programs, db.exercises, db.plans, async () => {
    const active = await getActive()
    if (active) return active
    const p = await db.programs.get(programId)
    if (!p || p.deletedAt) throw new ValidationError('Deze training bestaat niet meer.')
    const s = buildSession(p, new Map((await db.exercises.toArray()).map((e) => [e.id, e])))
    if (!s.exercises.length) throw new ValidationError(`${p.name} bevat geen oefeningen meer. Voeg er eerst toe.`)
    // Is dit de training die nu aan de beurt is in de actieve reeks? Dan telt ze mee, hoe ze ook gestart werd.
    const next = upNext(await db.plans.toArray(), [p])
    if (next) s.plan = { planId: next.plan.id, itemId: next.item.id }
    await db.sessions.add(s)
    return s
  })
}

/** Sluit de training af. Enkel 'completed' kan de reeks doorschuiven. */
export async function closeSession(id: string, outcome: 'completed' | 'aborted') {
  await db.transaction('rw', db.sessions, db.plans, async () => {
    const s = await db.sessions.get(id)
    if (!s || s.endedAt) return
    if (outcome === 'completed' && !hasWork(s)) throw new ValidationError('Registreer eerst minstens één set of cardio.')
    const done = finishSession(s, endTime(s), outcome)
    await db.sessions.put(done)
    if (outcome !== 'completed' || !s.plan) return
    const plan = await db.plans.get(s.plan.planId)
    const moved = plan && advance(plan, done)
    if (moved && moved !== plan) await db.plans.put(moved)
  })
}
/** Uit de historiek verwijderen. De positie in een reeks verandert niet, het aantal afgewerkte sessies wel. */
export async function deleteSession(id: string) {
  await db.transaction('rw', db.sessions, db.plans, async () => {
    await db.sessions.delete(id)
    for (const p of await db.plans.toArray())
      if (p.log.some((l) => l.sessionId === id)) await db.plans.update(p.id, { log: p.log.filter((l) => l.sessionId !== id), updatedAt: nowIso() })
  })
}

/** Leest, wijzigt en bewaart in één transactie, zodat snelle invoer elkaar nooit overschrijft. */
export async function updateSession(id: string, fn: (s: Session) => Session) {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(id)
    if (s) await db.sessions.put({ ...fn(s), updatedAt: nowIso() })
  })
}

/** Oefening toevoegen aan de lopende training. Het schema zelf verandert niet. */
export async function addToSession(id: string, exerciseIds: string[]) {
  await db.transaction('rw', db.sessions, db.exercises, async () => {
    const add = (await db.exercises.bulkGet(exerciseIds)).map((e) => snapshot(e)).filter((e) => e !== null)
    await updateSession(id, (s) => (s.endedAt ? s : { ...s, exercises: [...s.exercises, ...add] }))
  })
}
/** Andere oefening doen in de lopende training, bv. omdat een toestel bezet is of een beweging niet goed voelt. */
export async function swapInSession(id: string, itemId: string, exerciseId: string) {
  await db.transaction('rw', db.sessions, db.exercises, async () => {
    const e = snapshot(await db.exercises.get(exerciseId))
    if (!e) return
    await updateSession(id, (s) => (s.endedAt ? s : { ...s, exercises: s.exercises.map((x) => (x.id === itemId && !x.sets.length ? { ...e, id: x.id } : x)) }))
  })
}

/* ---------- oefeningen ---------- */
export async function saveExercise(e: Omit<Exercise, 'updatedAt'>) {
  await db.exercises.put({ ...e, customized: true, updatedAt: nowIso() })
}
/** Verwijdert de oefening uit bibliotheek en trainingen. Historiek blijft ongemoeid. */
export async function deleteExercise(id: string) {
  await db.transaction('rw', db.exercises, db.programs, async () => {
    const t = nowIso()
    await db.exercises.update(id, { deletedAt: t, updatedAt: t })
    for (const p of await db.programs.toArray())
      if (p.items.some((i) => i.exerciseId === id)) await db.programs.update(p.id, { items: p.items.filter((i) => i.exerciseId !== id), updatedAt: t })
  })
}
/** Zet een aangepaste of verwijderde standaardoefening terug zoals in de bibliotheek. */
export async function resetExercise(id: string) {
  const s = SEED_EXERCISES.find((x) => x.id === id)
  if (s) await db.exercises.put({ ...seedExercise(s), updatedAt: nowIso() })
}
export async function toggleFavorite(id: string) {
  await db.transaction('rw', db.favorites, async () => {
    const f = await db.favorites.get(id)
    await db.favorites.put({ id, on: !f?.on, updatedAt: nowIso() })
  })
}

/* ---------- trainingsschema's ---------- */
export const setProgramItems = (id: string, items: ProgramItem[]) => db.programs.update(id, { items, updatedAt: nowIso() })
export async function resetProgram(id: string) {
  const p = SEED_PROGRAMS.find((x) => x.id === id)
  if (!p) return
  const t = nowIso()
  await db.transaction('rw', db.exercises, db.programs, async () => {
    for (const x of p.exerciseIds) if ((await db.exercises.get(x))?.deletedAt) await db.exercises.update(x, { deletedAt: null, updatedAt: t })
    await db.programs.put({ ...seedProgram(p), updatedAt: t })
  })
}
export async function saveProgram(p: Program) {
  const name = cleanName(p.name)
  if (!name) throw new ValidationError('Geef je training een naam.')
  if (!p.items.length) throw new ValidationError('Voeg minstens één oefening toe.')
  await db.programs.put({ ...p, name, description: p.description.trim(), updatedAt: nowIso() })
}
/** Zelfde oefeningen in een nieuwe eigen training; de oefeningen zelf worden niet gekopieerd. */
export function copyProgram(p: Program, name: string): Program {
  const t = nowIso()
  return { ...p, id: uid(), kind: 'custom', name, day: null, items: p.items.map((i) => ({ ...i, id: uid() })), createdAt: t, deletedAt: null, updatedAt: t }
}
/** Verwijdert een eigen training, ook uit reeksen. Vorige sessies en de voortgang van de reeksen blijven bewaard. */
export async function deleteProgram(id: string) {
  await db.transaction('rw', db.programs, db.plans, async () => {
    const t = nowIso()
    await db.programs.update(id, { deletedAt: t, updatedAt: t })
    for (const p of await db.plans.toArray()) {
      if (!p.items.some((i) => i.programId === id)) continue
      const n = withItems(p, p.items.filter((i) => i.programId !== id))
      await db.plans.put({ ...n, status: n.items.length ? n.status : n.status === 'active' ? 'paused' : n.status, updatedAt: t })
    }
  })
}

/* ---------- reeksen ---------- */
export async function savePlan(p: Plan) {
  const name = cleanName(p.name)
  if (!name) throw new ValidationError('Geef je reeks een naam.')
  if (!p.items.length) throw new ValidationError('Voeg minstens één training toe.')
  await db.transaction('rw', db.plans, db.meta, async () => {
    // Zelf bewerkt: dan blijft IronPath van de volgorde af
    if (p.id === 'reeks-ppl') await db.meta.put({ key: PPL_ORDER, value: true })
    // Voortgang komt altijd uit de database: tijdens het bewerken kan er een training afgerond zijn.
    const cur = (await db.plans.get(p.id)) ?? { ...p, items: [], cursor: null }
    await db.plans.put({ ...withItems(cur, p.items), name, description: p.description.trim(), updatedAt: nowIso() })
  })
}
export async function activatePlan(id: string) {
  await db.transaction('rw', db.plans, async () => { await db.plans.bulkPut(activate(await db.plans.toArray(), id)) })
}
export async function changePlan(id: string, fn: (p: Plan) => Plan) {
  await db.transaction('rw', db.plans, async () => { const p = await db.plans.get(id); if (p) await db.plans.put({ ...fn(p), updatedAt: nowIso() }) })
}

/* ---------- checklist ---------- */
export const activeChecklist = async (): Promise<ChecklistItem[]> => (await db.checklist.orderBy('order').toArray()).filter((c) => !c.deletedAt)

export async function addChecklistItem(label: string): Promise<ChecklistItem> {
  const l = cleanName(label)
  if (!l) throw new ValidationError('Geef een omschrijving in.')
  return db.transaction('rw', db.checklist, async () => {
    const all = await db.checklist.toArray()
    const t = nowIso()
    const same = all.find((c) => c.label.toLowerCase() === l.toLowerCase())
    if (same) {
      if (same.deletedAt) await db.checklist.update(same.id, { deletedAt: null, updatedAt: t })
      return { ...same, deletedAt: null }
    }
    const item: ChecklistItem = { id: uid(), group: CUSTOM_GROUP, label: l, builtin: false, order: Math.max(99, ...all.map((c) => c.order)) + 1, deletedAt: null, updatedAt: t }
    await db.checklist.add(item)
    return item
  })
}
export async function deleteChecklistItem(id: string) {
  const c = await db.checklist.get(id)
  if (!c || c.builtin) return
  await db.checklist.update(id, { deletedAt: nowIso(), updatedAt: nowIso() })
}
