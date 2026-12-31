import { z } from 'zod'
import { db } from '../db/db'
import { ensureSeed } from '../db/repo'
import { migrate1to2, type Rows1 } from '../db/migrate'
import type { ChecklistItem, Exercise, Favorite, Measurement, Plan, Program, Session, Settings } from '../db/types'
import { activePlan, stop } from './plans'
import { APP_VERSION } from './version'
import { isValidDate, nowIso, uid } from './util'

/** Verhoog bij een wijziging van het back-upformaat en voeg een stap toe aan MIGRATIONS. */
export const BACKUP_FORMAT = 2

/** MIGRATIONS[n] zet een back-up van formaat n om naar n + 1. */
const MIGRATIONS: Record<number, (b: Record<string, unknown>) => Record<string, unknown>> = {
  // 1 → 2: zelfde omzetting als de database op het toestel
  1: (b) => { const d = b.data as Rows1; return { ...b, data: { ...d, ...migrate1to2(d), favorites: [] } } },
}

const iso = z.string().refine((s) => !Number.isNaN(Date.parse(s)))
const day = z.string().refine(isValidDate)
const id = z.string().min(1).max(200)
const cat = z.enum(['push', 'pull', 'legs', 'fullbody', 'cali', 'mix'])
const abc = z.enum(['A', 'B', 'C'])
const load = z.enum(['total', 'perHand', 'body'])
const unit = z.enum(['reps', 'seconds'])
const pos = z.number().finite().nonnegative()

const zSettings = z.object({
  key: z.literal('settings'), username: z.string().trim().min(1), birthDate: day.nullable(), heightCm: z.number().positive().max(300).nullable(),
  refSex: z.enum(['m', 'v']), theme: z.enum(['light', 'dark']), setupDone: z.boolean(), lastExportAt: iso.nullable(), firstUseAt: iso.nullable().default(null), updatedAt: iso,
})
const zMeasurement = z.object({ id, date: day, weightKg: z.number().positive().max(700), bodyFatPct: z.number().min(0).max(100), waistCm: z.number().positive().max(400).nullable(), createdAt: iso, updatedAt: iso })
const zExercise = z.object({
  id, name: z.string().min(1), muscle: z.string(), secondary: z.array(z.string()), description: z.string(), tips: z.array(z.string()), cautions: z.array(z.string()),
  steps: z.array(z.string()), mistakes: z.array(z.string()), easier: z.string(), harder: z.string(), variants: z.array(z.object({ id, name: z.string().min(1) })),
  categories: z.array(cat), equipment: z.array(z.enum(['machine', 'cable', 'dumbbell', 'barbell', 'smith', 'kettlebell', 'bodyweight', 'band', 'pullupbar', 'dipstation', 'bench', 'other', 'none'])),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]), mechanic: z.enum(['compound', 'isolation']), execution: z.enum(['bilateral', 'unilateral', 'alternating', 'static']),
  image: z.string().regex(/^data:image\/(jpeg|png|webp);base64,/).nullable(),
  art: z.string().nullable(), load, unit, builtin: z.boolean(), customized: z.boolean(), deletedAt: iso.nullable(), updatedAt: iso,
})
const zProgram = z.object({
  id, kind: z.enum(['standard', 'custom']), name: z.string().min(1), description: z.string(), category: cat, day: abc.nullable(),
  items: z.array(z.object({ id, exerciseId: id, variantId: id.nullable() })), createdAt: iso, deletedAt: iso.nullable(), updatedAt: iso,
})
const zPlan = z.object({
  id, name: z.string().min(1), description: z.string(), items: z.array(z.object({ id, programId: id })), cursor: id.nullable(),
  status: z.enum(['new', 'active', 'paused', 'ended']), round: z.number().int().positive(),
  log: z.array(z.object({ sessionId: id, itemId: id, programId: id, title: z.string(), at: iso })),
  activations: z.array(z.object({ from: iso, to: iso.nullable() })), createdAt: iso, deletedAt: iso.nullable(), updatedAt: iso,
})
const zFavorite = z.object({ id, on: z.boolean(), updatedAt: iso })
const zSet = z.object({ id, weightKg: pos.nullable(), reps: pos.nullable() })
const zSession = z.object({
  id, programId: id, title: z.string().min(1), category: cat, day: abc.nullable(), startedAt: iso, endedAt: iso.nullable(), updatedAt: iso,
  outcome: z.enum(['completed', 'aborted']).nullable(), plan: z.object({ planId: id, itemId: id }).nullable(),
  exercises: z.array(z.object({ id, exerciseId: id, name: z.string(), muscle: z.string(), art: z.string().nullable(), load, unit, variantId: id.nullable(), variant: z.string(), status: z.enum(['open', 'done', 'skipped']), sets: z.array(zSet), note: z.string() })),
  cardio: z.array(z.object({ id, type: z.enum(['bike', 'run', 'row']), minutes: z.number().positive(), distanceKm: pos.nullable(), pace: z.string(), note: z.string() })),
  complaints: z.array(z.object({ itemId: id, group: z.string(), label: z.string(), checked: z.boolean() })).nullable(),
  notes: z.array(z.object({ id, text: z.string(), createdAt: iso })),
})
const zChecklist = z.object({ id, group: z.string(), label: z.string().min(1), builtin: z.boolean(), order: z.number(), deletedAt: iso.nullable(), updatedAt: iso })
const zBackup = z.object({
  app: z.literal('IronPath'), formatVersion: z.literal(BACKUP_FORMAT), appVersion: z.string(), exportedAt: iso,
  data: z.object({
    settings: zSettings, measurements: z.array(zMeasurement), exercises: z.array(zExercise),
    programs: z.array(zProgram), sessions: z.array(zSession), checklist: z.array(zChecklist), favorites: z.array(zFavorite), plans: z.array(zPlan),
  }),
})
export type Backup = z.infer<typeof zBackup>

const LISTS = ['measurements', 'exercises', 'programs', 'sessions', 'checklist', 'favorites', 'plans'] as const
type ListKey = (typeof LISTS)[number]
interface Rows { measurements: Measurement[]; exercises: Exercise[]; programs: Program[]; sessions: Session[]; checklist: ChecklistItem[]; favorites: Favorite[]; plans: Plan[] }
const TABLES = () => LISTS.map((k) => db.table(k))

/* ---------- export ---------- */

/** gebruikersnaam-dd-mm-yyyy.json, veilig voor iOS, Windows en macOS */
export function backupFileName(username: string, d = new Date()): string {
  const safe = username.normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').trim().replace(/\s+/g, '_').replace(/^\.+|\.+$/g, '') || 'IronPath'
  const p = (n: number) => String(n).padStart(2, '0')
  return `${[...safe].slice(0, 60).join('')}-${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}.json`
}

export async function createBackup(): Promise<Backup> {
  return db.transaction('r', [db.settings, ...TABLES()], async () => ({
    app: 'IronPath' as const, formatVersion: BACKUP_FORMAT as 2, appVersion: APP_VERSION, exportedAt: nowIso(),
    data: {
      settings: (await db.settings.get('settings')) as Settings,
      measurements: await db.measurements.toArray(), exercises: await db.exercises.toArray(), programs: await db.programs.toArray(),
      sessions: await db.sessions.toArray(), checklist: await db.checklist.toArray(), favorites: await db.favorites.toArray(), plans: await db.plans.toArray(),
    },
  }))
}

/* ---------- lezen en controleren ---------- */

export class BackupError extends Error {}

export function parseBackup(text: string): Backup {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new BackupError('Dit is geen geldig JSON-bestand.') }
  if (!raw || typeof raw !== 'object' || (raw as { app?: unknown }).app !== 'IronPath') throw new BackupError('Dit bestand is geen back-up van IronPath.')
  let b = raw as Record<string, unknown>
  let v = b.formatVersion
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) throw new BackupError('De versie van dit back-upbestand is onbekend.')
  if (v > BACKUP_FORMAT) throw new BackupError('Deze back-up komt uit een nieuwere versie van IronPath. Werk de app eerst bij via Instellingen.')
  for (; v < BACKUP_FORMAT; v++) {
    const step = MIGRATIONS[v]
    if (!step) throw new BackupError('Deze oude back-up kan niet meer omgezet worden.')
    try { b = { ...step(b), formatVersion: v + 1 } } catch { throw new BackupError('Het bestand is beschadigd of onvolledig.') }
  }
  const r = zBackup.safeParse(b)
  if (!r.success) throw new BackupError(`Het bestand is beschadigd of onvolledig (bij: ${r.error.issues[0].path.join(' › ') || 'structuur'}).`)
  for (const k of LISTS) {
    const ids = r.data.data[k].map((x) => x.id)
    if (new Set(ids).size !== ids.length) throw new BackupError(`Het bestand bevat dubbele ID’s (bij: ${k}).`)
  }
  return r.data
}

/* ---------- samenvoegen ---------- */

export interface MergeStat { added: number; same: number; updated: number; kept: number }
export type MergePlan = { rows: Rows; stats: Record<ListKey, MergeStat>; skippedActive: boolean }

const canon = (x: unknown): string => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v))

/**
 * Conflictstrategie: zelfde ID en verschillende inhoud => de laatst gewijzigde versie wint.
 * Bij een gelijke wijzigingsdatum blijft de versie op dit toestel behouden.
 */
export function planMerge(local: Rows, incoming: Rows): MergePlan {
  const rows: Rows = { measurements: [], exercises: [], programs: [], sessions: [], checklist: [], favorites: [], plans: [] }
  const stats = {} as Record<ListKey, MergeStat>
  const activeLocal = local.sessions.find((s) => !s.endedAt)
  let skippedActive = false
  for (const k of LISTS) {
    const have = new Map<string, { id: string; updatedAt: string }>(local[k].map((x) => [x.id, x]))
    const st: MergeStat = { added: 0, same: 0, updated: 0, kept: 0 }
    for (const x of incoming[k]) {
      if (k === 'sessions' && !(x as Session).endedAt && activeLocal && activeLocal.id !== x.id) { skippedActive = true; continue }
      const cur = have.get(x.id)
      if (!cur) st.added++
      else if (canon(cur) === canon(x)) { st.same++; continue }
      else if (Date.parse(x.updatedAt) > Date.parse(cur.updatedAt)) st.updated++
      else { st.kept++; continue }
      ;(rows[k] as unknown[]).push(x)
    }
    stats[k] = st
  }
  // Er is altijd hoogstens één actieve reeks: die van dit toestel gaat voor.
  const mine = activePlan(local.plans)
  if (mine) rows.plans = rows.plans.map((p) => (p.id !== mine.id && p.status === 'active' ? { ...stop(p, 'paused'), updatedAt: p.updatedAt } : p))
  return { rows, stats, skippedActive }
}

export async function localRows(): Promise<Rows> {
  const b = await createBackup()
  return b.data as Rows
}

/* ---------- importeren ---------- */

const KEEP_POINTS = 3
export async function createRestorePoint(reason: string) {
  const b = await createBackup()
  await db.restorePoints.add({ id: uid(), createdAt: nowIso(), reason, json: JSON.stringify(b) })
  const all = await db.restorePoints.orderBy('createdAt').reverse().toArray()
  await db.restorePoints.bulkDelete(all.slice(KEEP_POINTS).map((p) => p.id))
}

/**
 * Alles gebeurt in één IndexedDB-transactie: gaat er iets mis, dan wordt niets gewijzigd.
 * Er wordt eerst automatisch een herstelpunt gemaakt.
 */
export async function importBackup(b: Backup, mode: 'replace' | 'merge', reason?: string) {
  // Op een nieuw toestel is er nog niets om te bewaren.
  if ((await db.settings.get('settings'))?.setupDone)
  await createRestorePoint(reason ?? (mode === 'replace' ? 'Voor vervangen door back-up' : 'Voor samenvoegen met back-up'))
  await db.transaction('rw', [db.settings, db.meta, ...TABLES()], async () => {
    await db.meta.put({ key: 'plansSeeded', value: true })
    if (mode === 'replace') {
      const cur = await db.settings.get('settings')
      for (const t of TABLES()) await t.clear()
      const last = [cur?.lastExportAt, b.data.settings.lastExportAt, b.exportedAt].filter((x): x is string => !!x).sort().at(-1) ?? null
      await db.settings.put({ ...b.data.settings, lastExportAt: last })
      for (const k of LISTS) await db.table(k).bulkAdd(b.data[k])
    } else {
      const local = Object.fromEntries(await Promise.all(LISTS.map(async (k) => [k, await db.table(k).toArray()]))) as unknown as Rows
      const plan = planMerge(local, b.data as Rows)
      for (const k of LISTS) await db.table(k).bulkPut(plan.rows[k])
    }
  })
  await ensureSeed(true)
}

/* ---------- bestand aanbieden ---------- */

export type ExportResult = 'shared' | 'downloaded' | 'cancelled'
export async function exportBackup(forceDownload = false): Promise<{ result: ExportResult; name: string }> {
  const b = await createBackup()
  const now = new Date()
  const stamped: Backup = { ...b, data: { ...b.data, settings: { ...b.data.settings, lastExportAt: now.toISOString() } } }
  const name = backupFileName(b.data.settings.username, now)
  const file = new File([JSON.stringify(stamped, null, 2)], name, { type: 'application/json' })
  let result: ExportResult = 'downloaded'
  let shared = false
  // Op toestellen met aanraakscherm is het deelvenster de weg naar Apple Bestanden; op desktop is een gewone download handiger.
  const touch = matchMedia('(pointer: coarse)').matches
  if (!forceDownload && touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      shared = true
      result = 'shared'
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return { result: 'cancelled', name }
    }
  }
  if (!shared) {
    const url = URL.createObjectURL(file)
    const a = Object.assign(document.createElement('a'), { href: url, download: name })
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
  await db.settings.update('settings', { lastExportAt: now.toISOString() })
  return { result, name }
}

export const BACKUP_MAX_DAYS = 30
/** Zonder back-up telt de maand vanaf het eerste gebruik, zodat een nieuwe gebruiker niet meteen een melding krijgt. */
export function backupState(s: { lastExportAt: string | null; firstUseAt: string | null }, now = Date.now()): { due: boolean; days: number | null } {
  const from = s.lastExportAt ?? s.firstUseAt
  const ms = from ? now - Date.parse(from) : 0
  return { due: ms > BACKUP_MAX_DAYS * 86400000, days: s.lastExportAt ? Math.max(0, Math.floor(ms / 86400000)) : null }
}
