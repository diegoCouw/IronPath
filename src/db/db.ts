import Dexie, { type Table } from 'dexie'
import type { ChecklistItem, Exercise, Measurement, Program, RestorePoint, Session, Settings } from './types'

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
  }
}

export const db = new IronPathDB()
