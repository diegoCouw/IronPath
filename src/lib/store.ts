import { useLiveQuery } from 'dexie-react-hooks'
import { useSyncExternalStore } from 'react'
import { db } from '../db/db'
import type { Settings } from '../db/types'
import { sortMeasurements } from './body'
import { checkForUpdate, type VersionManifest } from './update'

export const useSettings = () => useLiveQuery(() => db.settings.get('settings')) as Settings | undefined
export const useMeasurements = () => useLiveQuery(async () => sortMeasurements(await db.measurements.toArray()))
/** Nieuwste eerst */
export const useSessions = () => useLiveQuery(async () => (await db.sessions.orderBy('startedAt').reverse().toArray()))
export const useExercises = () => useLiveQuery(async () => (await db.exercises.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'nl')))
export const usePrograms = () => useLiveQuery(() => db.programs.orderBy('id').toArray())

/* ---------- updates ---------- */
interface UpdateState { manifest: VersionManifest | null; checking: boolean; dialog: boolean; lastCheck: number }
let u: UpdateState = { manifest: null, checking: false, dialog: false, lastCheck: 0 }
const subs = new Set<() => void>()
const set = (p: Partial<UpdateState>) => { u = { ...u, ...p }; subs.forEach((f) => f()) }
export const useUpdate = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => u)
export const showUpdate = (dialog: boolean) => set({ dialog })

export async function runUpdateCheck(manual: boolean) {
  if (u.checking) return null
  set({ checking: true })
  const r = await checkForUpdate()
  const fresh = r.state === 'available' && r.manifest.version !== u.manifest?.version
  set({
    checking: false,
    lastCheck: r.state === 'offline' || r.state === 'error' ? u.lastCheck : Date.now(),
    manifest: r.state === 'available' ? r.manifest : r.state === 'current' ? null : u.manifest,
    dialog: r.state === 'available' && (manual || fresh) ? true : u.dialog,
  })
  return r.state
}
