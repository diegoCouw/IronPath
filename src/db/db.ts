import Dexie, { type Table } from 'dexie'
import { migrate1to2, type Rows1 } from './migrate'
import type { ChecklistItem, Exercise, Favorite, Measurement, Plan, Program, RestorePoint, Session, Settings } from './types'

/**
 * Lokale database (IndexedDB via Dexie).
 *
 * MIGRATIES: wijzig nooit een bestaande versie. Voeg voor elke schemawijziging een nieuwe
 * `this.version(n).stores({...}).upgrade(tx => ...)` toe. Dexie voert die op elk toestel
 * één keer uit, in volgorde, binnen een transactie: mislukt de upgrade, dan blijft de oude data staan.
 */
export class IronPathDB extends Dexie {
  settings!: Table<Settings, string>
  measurements!: Table<Measurement, string>
  exercises!: Table<Exercise, string>
  programs!: Table<Program, string>
  sessions!: Table<Session, string>
  favorites!: Table<Favorite, string>
  plans!: Table<Plan, string>
  checklist!: Table<ChecklistItem, string>
  restorePoints!: Table<RestorePoint, string>
  meta!: Table<{ key: string; value: unknown }, string>

  constructor(name = 'ironpath') {
    super(name)
    this.version(1).stores({
      settings: 'key',
      measurements: 'id, date',
      exercises: 'id, muscle',
      programs: 'id, category',
      sessions: 'id, startedAt, programId, category',
      checklist: 'id, order',
      restorePoints: 'id, createdAt',
      meta: 'key',
    })
    // v2: centrale bibliotheek met kenmerken en varianten, eigen trainingen, reeksen en favorieten
    this.version(2).stores({ favorites: 'id', plans: 'id' }).upgrade(async (tx) => {
      const all = (t: string) => tx.table(t).toArray()
      const old: Rows1 = {
        settings: await tx.table('settings').get('settings'), exercises: await all('exercises'), programs: await all('programs'), sessions: await all('sessions'),
      }
      const n = migrate1to2(old)
      await tx.table('exercises').bulkPut(n.exercises)
      await tx.table('programs').bulkPut(n.programs)
      await tx.table('sessions').bulkPut(n.sessions)
      await tx.table('plans').bulkPut(n.plans)
      await tx.table('meta').put({ key: 'plansSeeded', value: true })
    })
  }
}

export const db = new IronPathDB()
