/** Lichte hulpfuncties rond back-ups; het zware lees- en controlewerk staat in backup.ts en laadt pas als je het nodig hebt. */

/** gebruikersnaam-dd-mm-yyyy.json, veilig voor iOS, Windows en macOS */
export function backupFileName(username: string, d = new Date()): string {
  const safe = username.normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').trim().replace(/\s+/g, '_').replace(/^\.+|\.+$/g, '') || 'IronPath'
  const p = (n: number) => String(n).padStart(2, '0')
  return `${[...safe].slice(0, 60).join('')}-${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}.json`
}

export const BACKUP_MAX_DAYS = 30
/** Zonder back-up telt de maand vanaf het eerste gebruik, zodat een nieuwe gebruiker niet meteen een melding krijgt. */
export function backupState(s: { lastExportAt: string | null; firstUseAt: string | null }, now = Date.now()): { due: boolean; days: number | null } {
  const from = s.lastExportAt ?? s.firstUseAt
  const ms = from ? now - Date.parse(from) : 0
  return { due: ms > BACKUP_MAX_DAYS * 86400000, days: s.lastExportAt ? Math.max(0, Math.floor(ms / 86400000)) : null }
}
