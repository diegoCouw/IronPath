/**
 * Noodfuncties die blijven werken als de app zelf niet meer start: ze gebruiken geen schermen, geen migraties
 * en geen controle, enkel de ruwe opslag van de browser.
 */
import { backupFileName } from './backup-info'
import { APP_VERSION } from './version'

const LISTS = ['measurements', 'exercises', 'programs', 'sessions', 'checklist', 'favorites', 'plans']

/** Alles zoals het nu op het toestel staat, in het gewone back-upformaat van die databaseversie. */
export async function rawBackup(name = 'ironpath'): Promise<{ json: string; fileName: string }> {
  const db = await new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open(name)
    // Bestaat de database niet, dan mag deze noodroute er geen lege aanmaken
    r.onupgradeneeded = () => { r.transaction?.abort() }
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error ?? new Error('opslag niet leesbaar'))
  })
  try {
    const stores = LISTS.filter((s) => db.objectStoreNames.contains(s))
    const tx = db.transaction([...stores, 'settings'], 'readonly')
    const all = <T>(s: string) => new Promise<T[]>((res, rej) => { const q = tx.objectStore(s).getAll(); q.onsuccess = () => res(q.result as T[]); q.onerror = () => rej(q.error) })
    const [settings, ...lists] = await Promise.all([all<{ username?: string }>('settings').then((x) => x[0]), ...stores.map((s) => all(s))])
    const data = { settings, ...Object.fromEntries(stores.map((s, i) => [s, lists[i]])) }
    // Dexie bewaart versie n als n × 10; back-upformaat en databaseversie lopen gelijk
    const formatVersion = Math.max(1, Math.round(db.version / 10))
    return { json: JSON.stringify({ app: 'IronPath', formatVersion, appVersion: APP_VERSION, exportedAt: new Date().toISOString(), data }), fileName: backupFileName(settings?.username || 'IronPath') }
  } finally {
    db.close()
  }
}

/** Fout bij het bewaren in gewone taal, of null als het geen opslagfout is. */
export function storageMessage(e: unknown): string | null {
  const x = e as { name?: string; message?: string; inner?: { name?: string } } | null
  const n = `${x?.name ?? ''} ${x?.inner?.name ?? ''}`
  if (/Quota/.test(n)) return 'De opslag van je toestel is vol. Je laatste wijziging is niet bewaard. Maak ruimte vrij en probeer het opnieuw.'
  if (/VersionError/.test(n)) return 'IronPath staat ook open in een ander venster met een andere versie. Sluit dat venster en open de app opnieuw.'
  if (/DatabaseClosed|InvalidState|TransactionInactive|AbortError|UnknownError|OpenFailed|MissingAPI/.test(n)) return 'Je laatste wijziging is niet bewaard. Sluit IronPath en open de app opnieuw.'
  return null
}
