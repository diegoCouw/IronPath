import { useLiveQuery } from 'dexie-react-hooks'
import { useSyncExternalStore } from 'react'
import { db } from '../db/db'
import type { Program, Settings } from '../db/types'
import { getActive } from '../db/repo'
import { useEffect, useState } from 'react'
import type { Session } from '../db/types'
import { sortMeasurements } from './body'
import { checkForUpdate, type VersionManifest } from './update'

export const useSettings = () => useLiveQuery(() => db.settings.get('settings')) as Settings | undefined
export const useMeasurements = () => useLiveQuery(async () => sortMeasurements(await db.measurements.toArray()))
/** Nieuwste eerst */
export const useSessions = () => useLiveQuery(async () => (await db.sessions.orderBy('startedAt').reverse().toArray()))
/** undefined = nog aan het laden, null = er loopt geen training */
export const useActiveSession = () => useLiveQuery(async () => (await getActive()) ?? null)
/** Trainingen sinds een datum, nieuwste eerst; leest niet de hele historiek. */
export const useSessionsSince = (iso: string) => useLiveQuery(() => db.sessions.where('startedAt').aboveOrEqual(iso).reverse().sortBy('startedAt'), [iso])
export const useLastFinished = () => useLiveQuery(async () => (await db.sessions.orderBy('startedAt').reverse().filter((s) => !!s.endedAt).first()) ?? null)
/** Wanneer elke training het laatst gedaan werd */
export const useLastDone = (programIds: string[]) => useLiveQuery(async () => {
  const out = new Map<string, Session>()
  await db.sessions.where('programId').anyOf(programIds).each((s) => { if (s.endedAt && s.startedAt > (out.get(s.programId)?.startedAt ?? '')) out.set(s.programId, s) })
  return out
}, [programIds.join()])
/** Afgeronde trainingen met deze oefening, één keer gelezen: tijdens het registreren verandert de historiek niet. */
export function usePastWith(exerciseId: string | undefined) {
  const [r, setR] = useState<{ id: string; list: Session[] }>()
  useEffect(() => {
    if (!exerciseId) return
    let live = true
    void db.sessions.filter((s) => !!s.endedAt && s.exercises.some((e) => e.exerciseId === exerciseId)).toArray().then((list) => { if (live) setR({ id: exerciseId, list }) })
    return () => { live = false }
  }, [exerciseId])
  return r && r.id === exerciseId ? r.list : undefined
}
export const useExercises = () => useLiveQuery(async () => (await db.exercises.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'nl')))
const programOrder = (p: Program) => `${p.kind === 'standard' ? 0 : 1}${['push', 'pull', 'legs', 'fullbody', 'cali', 'mix'].indexOf(p.category)}${p.day ?? ''}${p.kind === 'custom' ? p.createdAt : ''}`
/** Alle schema's die nog bestaan: eerst de standaard, dan de eigen trainingen */
export const usePrograms = () => useLiveQuery(async () => (await db.programs.toArray()).filter((p) => !p.deletedAt).sort((a, b) => programOrder(a).localeCompare(programOrder(b))))
/** Actieve reeks eerst, dan de meest recent gewijzigde */
export const usePlans = () => useLiveQuery(async () => (await db.plans.toArray()).filter((p) => !p.deletedAt).sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active') || b.updatedAt.localeCompare(a.updatedAt)))
export const useFavorites = () => useLiveQuery(async () => new Set((await db.favorites.toArray()).filter((f) => f.on).map((f) => f.id)))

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
