import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { activeChecklist, addChecklistItem, deleteChecklistItem, saveSettings, ValidationError } from '../db/repo'
import { db } from '../db/db'
import type { RestorePoint, Settings } from '../db/types'
import { ageOn } from '../lib/body'
import { backupState } from '../lib/backup-info'
import { runUpdateCheck, showUpdate, useSettings, useUpdate } from '../lib/store'
import { fmtDate, fmtTime, parseNum, relDay } from '../lib/util'
import { APP_VERSION } from '../lib/version'
import { Err, Note, NumInput, Seg, Top } from '../ui/bits'
import { confirmDialog, Sheet, toast } from '../ui/feedback'
import { Icon } from '../ui/Icon'
import { InstallHelp, isStandalone } from '../ui/Install'
import { checkBirth, checkHeight } from './profile'
import { ReleaseList } from './Update'

/* ---------- back-up ---------- */
// Controle en omzetting van back-ups is zwaar en zelden nodig: pas laden op dit scherm, uit de offline cache.
const loadBackup = () => import('../lib/backup')
const ImportSheet = lazy(() => import('./Import').then((m) => ({ default: m.ImportSheet })))
export function useExport(after?: () => void) {
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  useEffect(() => { void loadBackup() }, []) // vooraf klaarzetten: delen op iPhone moet meteen na je tik
  const run = async (forceDownload = false) => {
    setBusy(true)
    try {
      const r = await (await loadBackup()).exportBackup(forceDownload)
      if (r.result === 'cancelled') toast('Back-up geannuleerd')
      else { setDone(r.name); toast('Back-up gemaakt'); after?.() }
    } catch { await confirmDialog({ title: 'Back-up niet gelukt', body: 'Het bestand kon niet gemaakt worden. Probeer het opnieuw. Je gegevens zijn niet gewijzigd.', ok: 'Begrepen', cancel: 'Sluiten' }) }
    setBusy(false)
  }
  return { busy, done, run }
}

export const backupText = (s: Settings) => {
  const b = backupState(s)
  return b.days === null ? 'Je maakte nog geen back-up.' : `Laatste back-up: ${relDay(s.lastExportAt!)}.`
}

export function BackupReminder({ settings, onClose }: { settings: Settings; onClose: () => void }) {
  const { busy, run } = useExport(onClose)
  const { days } = backupState(settings)
  return (
    <Sheet title="Tijd voor een back-up" onClose={onClose}>
      <p>{days === null ? 'Je gebruikt IronPath nu meer dan een maand en maakte nog geen back-up.' : `Je laatste back-up is ${days} dagen oud.`} Alles staat enkel op dit toestel. Raakt het kwijt of wordt de opslag gewist, dan heb je de back-up nodig.</p>
      <div className="btns"><button className="btn soft" onClick={onClose}>Later</button><button className="btn" disabled={busy} onClick={() => run()}><Icon n="save" size={20} />Back-up maken</button></div>
    </Sheet>
  )
}

function BackupSection({ s }: { s: Settings }) {
  const { busy, done, run } = useExport()
  const [file, setFile] = useState<File | null>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const pick = useRef<HTMLInputElement>(null)
  const points = useLiveQuery(() => db.restorePoints.orderBy('createdAt').reverse().toArray()) ?? []
  useEffect(() => { navigator.storage?.persisted?.().then(setPersisted, () => {}) }, [])
  const restore = async (p: RestorePoint) => {
    if (!(await confirmDialog({ title: 'Herstelpunt terugzetten?', body: `Je gegevens van nu worden vervangen door die van ${fmtDate(p.createdAt)} om ${fmtTime(p.createdAt)}. Er wordt eerst een nieuw herstelpunt gemaakt.`, ok: 'Terugzetten', danger: true }))) return
    try { const { importBackup, parseBackup } = await loadBackup(); await importBackup(parseBackup(p.json), 'replace', 'Voor terugzetten van herstelpunt'); toast('Herstelpunt teruggezet') } catch { toast('Terugzetten is niet gelukt. Je gegevens zijn niet gewijzigd.', true) }
  }
  return (
    <section className="card" id="backup">
      <h2>Back-up</h2>
      <Note tone={backupState(s).due ? 'warn' : s.lastExportAt ? 'good' : undefined}><p>{backupText(s)}{s.lastExportAt && ` (${fmtDate(s.lastExportAt)})`}</p></Note>
      <button className="btn big" disabled={busy} onClick={() => run()}><Icon n="save" />Back-up maken / Exporteren</button>
      {done && <Note tone="good"><p><strong>{done}</strong> is klaar. Kies “Bewaar in Bestanden” om het op je iPhone te bewaren.</p><p>IronPath kan niet controleren of je het bestand echt bewaard hebt. Kijk even na in de app Bestanden.</p><button className="btn line small" onClick={() => run(true)}>Bestand rechtstreeks downloaden</button></Note>}
      <button className="btn soft" onClick={() => pick.current?.click()}><Icon n="upload" size={21} />Back-up herstellen / Importeren</button>
      <input ref={pick} type="file" accept=".json,application/json" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = '' }} />
      <p className="sub">Je gegevens staan alleen op dit toestel. Ze kunnen verdwijnen als je het toestel verliest, je browsergegevens wist of het systeem opslag vrijmaakt. Maak daarom regelmatig een back-up.{persisted === true && ' Je toestel heeft beloofd de opslag niet automatisch op te ruimen.'}</p>
      {points.length > 0 && <div className="stack tight"><h3>Herstelpunten</h3><p className="sub">Automatisch gemaakt vóór een import. De laatste drie blijven bewaard.</p>
        {points.map((p) => <div key={p.id} className="row"><span className="grow"><strong>{fmtDate(p.createdAt)}, {fmtTime(p.createdAt)}</strong><br /><span className="sub">{p.reason}</span></span><button className="btn soft small" onClick={() => restore(p)}>Terugzetten</button></div>)}</div>}
      {file && <Suspense><ImportSheet file={file} onClose={() => setFile(null)} /></Suspense>}
    </section>
  )
}

/* ---------- profiel ---------- */
function ProfileSection({ s }: { s: Settings }) {
  const [name, setName] = useState(s.username)
  const [birth, setBirth] = useState(s.birthDate ?? '')
  const [height, setHeight] = useState(s.heightCm === null ? '' : String(s.heightCm).replace('.', ','))
  const [errs, setErrs] = useState<Record<string, string | undefined>>({})
  const dirty = name !== s.username || birth !== (s.birthDate ?? '') || parseNum(height) !== s.heightCm
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const e = { birth: checkBirth(birth), height: checkHeight(height) }
    setErrs(e)
    if (e.birth || e.height) return
    try {
      await saveSettings({ username: name, birthDate: birth, heightCm: parseNum(height) })
      setName(name.replace(/\s+/g, ' ').trim())
      toast('Gegevens bewaard')
    } catch (x) {
      if (!(x instanceof ValidationError)) throw x
      setErrs({ name: x.message })
    }
  }
  return (
    <form className="card" style={{ gap: 16 }} onSubmit={submit} noValidate>
      <h2>Persoonlijke gegevens</h2>
      <div className="field"><label htmlFor="s-name">Gebruikersnaam</label><input id="s-name" className="input" value={name} maxLength={60} aria-invalid={!!errs.name} onChange={(e) => { setName(e.target.value); setErrs({}) }} />
        <Err>{errs.name}</Err>{errs.name && <button type="button" className="btn soft small" onClick={() => { setName(s.username); setErrs({}) }}>“{s.username}” terugzetten</button>}
        <small>Wordt ook gebruikt in de naam van je back-ups.</small></div>
      <div className="field"><label htmlFor="s-birth">Geboortedatum {birth && !checkBirth(birth) && <small>{ageOn(birth)} jaar</small>}</label><input id="s-birth" type="date" className="input" value={birth} aria-invalid={!!errs.birth} onChange={(e) => setBirth(e.target.value)} /><Err>{errs.birth}</Err></div>
      <NumInput label="Lengte" unit="cm" value={height} onChange={setHeight} error={errs.height} />
      <button className="btn" disabled={!dirty}>Gegevens bewaren</button>
      <div className="field"><span>Referentie voor vetpercentage</span><Seg label="Referentie voor vetpercentage" value={s.refSex} onChange={(refSex) => saveSettings({ refSex })} options={[['m', 'Man'], ['v', 'Vrouw']]} /></div>
    </form>
  )
}

function ChecklistSection() {
  const items = useLiveQuery(activeChecklist) ?? []
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const own = items.filter((i) => !i.builtin)
  const std = items.filter((i) => i.builtin)
  const add = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (items.some((i) => i.label.toLowerCase() === text.trim().toLowerCase())) { setErr('Dit item staat al in je checklist.'); return }
    try { await addChecklistItem(text); setText(''); setErr(''); toast('Item toegevoegd') } catch (x) { setErr((x as Error).message) }
  }
  return (
    <section className="card">
      <h2>Checklist lichamelijke klachten</h2>
      {own.length > 0 ? <div className="stack tight"><h3>Eigen items</h3>{own.map((i) => <div key={i.id} className="row"><span className="grow">{i.label}</span>
        <button className="icon-btn" aria-label={`${i.label} verwijderen`} onClick={async () => { if (await confirmDialog({ title: `“${i.label}” verwijderen?`, body: 'Het item blijft zichtbaar in trainingen waar je het aanduidde.', ok: 'Verwijderen', danger: true })) { await deleteChecklistItem(i.id); toast('Item verwijderd') } }}><Icon n="trash" size={21} /></button></div>)}</div>
        : <p className="sub">Je hebt nog geen eigen items.</p>}
      <form className="stack tight" onSubmit={add}><div className="row"><input className="input grow" aria-label="Nieuw checklistitem" placeholder="Bv. linkerpink" value={text} maxLength={80} onChange={(e) => { setText(e.target.value); setErr('') }} /><button className="btn soft">Toevoegen</button></div><Err>{err}</Err></form>
      <details><summary style={{ cursor: 'pointer', minHeight: 32 }}>Standaarditems ({std.length})</summary>
        <table><tbody>{[...new Set(std.map((i) => i.group))].map((g) => <tr key={g}><td><strong>{g}</strong></td><td>{std.filter((i) => i.group === g).map((i) => i.label).join(', ')}</td></tr>)}</tbody></table>
        <p className="sub">Standaarditems kan je niet verwijderen.</p></details>
    </section>
  )
}

/* ---------- updates ---------- */
function UpdateSection() {
  const u = useUpdate()
  const [msg, setMsg] = useState<{ t?: 'good' | 'warn'; s: string } | null>(null)
  const [log, setLog] = useState<Parameters<typeof ReleaseList>[0]['releases'] | null>(null)
  const check = async () => {
    setMsg(null)
    const r = await runUpdateCheck(true)
    if (r === 'current') setMsg({ t: 'good', s: 'Je hebt de nieuwste versie.' })
    else if (r === 'offline') setMsg({ s: 'Geen internetverbinding. De app blijft werken en controleert later opnieuw.' })
    else if (r === 'error') setMsg({ t: 'warn', s: 'De controle is nu niet gelukt. Probeer het straks opnieuw.' })
  }
  const showLog = async () => {
    try { setLog((await import('virtual:changelog')).default) } catch { setMsg({ t: 'warn', s: 'De wijzigingen konden niet geladen worden.' }) }
  }
  return (
    <section className="card">
      <h2>Updates</h2>
      <div className="between"><span>Versie</span><strong className="tnum">{APP_VERSION}</strong></div>
      {u.manifest && <Note tone="warn" icon="update"><p>Versie {u.manifest.version} staat klaar.</p><button className="btn small" onClick={() => showUpdate(true)}>Bekijken</button></Note>}
      {msg && <Note tone={msg.t}><p>{msg.s}</p></Note>}
      <button className="btn soft" disabled={u.checking} onClick={check}><Icon n="update" size={20} />{u.checking ? 'Controleren…' : 'Controleer op updates'}</button>
      <button className="btn line" onClick={showLog}>Wat is er gewijzigd?</button>
      <p className="sub">Een update wordt nooit geïnstalleerd zonder dat jij het bevestigt.</p>
      {log && <Sheet title="Wijzigingen" onClose={() => setLog(null)}><ReleaseList releases={log} /></Sheet>}
    </section>
  )
}

export function SettingsPage() {
  const s = useSettings()
  if (!s) return null
  return (
    <>
      <Top title="Instellingen" />
      <BackupSection s={s} />
      <section className="card"><h2>Weergave</h2><Seg label="Thema" value={s.theme} onChange={(theme) => saveSettings({ theme })} options={[['light', 'Licht'], ['dark', 'Donker']]} /></section>
      <ProfileSection key={s.username + s.birthDate + s.heightCm} s={s} />
      <ChecklistSection />
      <UpdateSection />
      {!isStandalone() && <section className="card"><h2>Zet IronPath op je beginscherm</h2><InstallHelp /></section>}
      <p className="sub">IronPath verstuurt geen persoonlijke gegevens. De app haalt enkel nieuwe versies van zichzelf op. Alle oefeningen en illustraties werken offline.</p>
    </>
  )
}
