import { SEED_CHECKLIST, CUSTOM_GROUP } from '../data/checklist'
import { SEED_EXERCISES, SEED_PROGRAMS, SEED_VERSION } from '../data/exercises'
import { buildSession } from '../lib/session'
import { nowIso, uid } from '../lib/util'
import { db } from './db'
import type { ChecklistItem, Exercise, Session, Settings } from './types'

const EPOCH = '2000-01-01T00:00:00.000Z'

export const DEFAULT_SETTINGS: Settings = {
  key: 'settings', username: '', birthDate: null, heightCm: null, refSex: 'm', theme: 'dark',
  setupDone: false, lastExportAt: null, firstUseAt: null, updatedAt: EPOCH,
}

/**
 * Zet de standaardinhoud klaar en houdt ze bij na een update.
 * Raakt nooit iets aan wat de gebruiker zelf wijzigde of verwijderde.
 */
export async function ensureSeed(force = false) {
  await db.transaction('rw', [db.settings, db.exercises, db.programs, db.checklist, db.meta, db.measurements, db.sessions], async () => {
    if (!(await db.settings.get('settings'))) await db.settings.add(DEFAULT_SETTINGS)
    // Al in gebruik van voor dit veld bestond: neem de oudste registratie, anders vandaag
    const cur = (await db.settings.get('settings'))!
    if (cur.setupDone && !cur.firstUseAt) {
      const dates = [...(await db.measurements.toArray()).map((m) => m.createdAt), ...(await db.sessions.toArray()).map((s) => s.startedAt)].sort()
      await db.settings.update('settings', { firstUseAt: dates[0] ?? nowIso() })
    }
    const v = (await db.meta.get('seedVersion'))?.value
    if (v === SEED_VERSION && !force) return
    const have = new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
    const put: Exercise[] = []
    for (const s of SEED_EXERCISES) {
      const cur = have.get(s.id)
      if (!cur) put.push({ ...s, art: s.id, builtin: true, customized: false, deletedAt: null, updatedAt: EPOCH })
      else if (cur.builtin && !cur.customized && !cur.deletedAt) put.push({ ...cur, ...s, art: s.id })
    }
    if (put.length) await db.exercises.bulkPut(put)
    for (const p of SEED_PROGRAMS) if (!(await db.programs.get(p.id))) await db.programs.add({ ...p, updatedAt: EPOCH })
    for (const [i, c] of SEED_CHECKLIST.entries())
      if (!(await db.checklist.get(c.id))) await db.checklist.add({ ...c, builtin: true, order: i, deletedAt: null, updatedAt: EPOCH })
    await db.meta.put({ key: 'seedVersion', value: SEED_VERSION })
  })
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
export const getActive = async (): Promise<Session | undefined> => (await db.sessions.toArray()).find((s) => !s.endedAt)

export async function startSession(programId: string): Promise<Session> {
  return db.transaction('rw', db.sessions, db.programs, db.exercises, async () => {
    const active = await getActive()
    if (active) return active
    const p = await db.programs.get(programId)
    if (!p) throw new Error('Schema niet gevonden')
    const s = buildSession(p, new Map((await db.exercises.toArray()).map((e) => [e.id, e])))
    await db.sessions.add(s)
    return s
  })
}

/** Leest, wijzigt en bewaart in één transactie, zodat snelle invoer elkaar nooit overschrijft. */
export async function updateSession(id: string, fn: (s: Session) => Session) {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(id)
    if (s) await db.sessions.put({ ...fn(s), updatedAt: nowIso() })
  })
}

/* ---------- oefeningen en schema's ---------- */
export async function saveExercise(e: Omit<Exercise, 'updatedAt'>) {
  await db.exercises.put({ ...e, customized: true, updatedAt: nowIso() })
}
/** Verwijdert de oefening uit bibliotheek en schema's. Historiek blijft ongemoeid. */
export async function deleteExercise(id: string) {
  await db.transaction('rw', db.exercises, db.programs, async () => {
    const t = nowIso()
    await db.exercises.update(id, { deletedAt: t, updatedAt: t })
    for (const p of await db.programs.toArray())
      if (p.exerciseIds.includes(id)) await db.programs.update(p.id, { exerciseIds: p.exerciseIds.filter((x) => x !== id), updatedAt: t })
  })
}
export async function setProgramExercises(id: string, exerciseIds: string[]) {
  await db.programs.update(id, { exerciseIds, updatedAt: nowIso() })
}
export async function resetProgram(id: string) {
  const p = SEED_PROGRAMS.find((x) => x.id === id)
  if (!p) return
  const t = nowIso()
  await db.transaction('rw', db.exercises, db.programs, async () => {
    for (const x of p.exerciseIds) {
      const e = await db.exercises.get(x)
      if (e?.deletedAt) await db.exercises.update(x, { deletedAt: null, updatedAt: t })
    }
    await db.programs.put({ ...p, updatedAt: t })
  })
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
