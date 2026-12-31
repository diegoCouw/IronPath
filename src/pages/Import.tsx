import { useEffect, useState } from 'react'
import { BackupError, importBackup, localRows, parseBackup, planMerge, type Backup, type MergePlan } from '../lib/backup'
import { fmtDate, fmtTime, plural } from '../lib/util'
import { Note } from '../ui/bits'
import { confirmDialog, Sheet, toast } from '../ui/feedback'

const LABEL = { measurements: 'Metingen', sessions: 'Trainingen', exercises: 'Oefeningen', programs: 'Trainingsschema’s', plans: 'Trainingsreeksen', favorites: 'Favorieten', checklist: 'Checklistitems' } as const
type K = keyof typeof LABEL
const KEYS = Object.keys(LABEL) as K[]

export function ImportSheet({ file, fresh = false, onClose }: { file: File; fresh?: boolean; onClose: () => void }) {
  const [b, setB] = useState<Backup | null>(null)
  const [plan, setPlan] = useState<MergePlan | null>(null)
  const [local, setLocal] = useState<Record<K, number> | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        if (file.size > 100e6) throw new BackupError('Dit bestand is te groot voor een back-up van IronPath.')
        const parsed = parseBackup(await file.text())
        const rows = fresh ? null : await localRows()
        if (!live) return
        setB(parsed)
        if (rows) {
          setPlan(planMerge(rows, parsed.data as never))
          setLocal(Object.fromEntries(KEYS.map((k) => [k, rows[k].length])) as Record<K, number>)
        }
      } catch (e) {
        if (live) setError(e instanceof BackupError ? e.message : 'Het bestand kon niet gelezen worden.')
      }
    })()
    return () => { live = false }
  }, [file, fresh])

  const run = async (mode: 'replace' | 'merge') => {
    if (!b) return
    if (mode === 'replace' && !fresh) {
      const ok = await confirmDialog({
        title: 'Alles vervangen?', danger: true, ok: 'Vervangen',
        body: `Je huidige ${plural(local!.measurements, 'meting', 'metingen')} en ${plural(local!.sessions, 'training', 'trainingen')} op dit toestel worden vervangen door de back-up. IronPath bewaart eerst een herstelpunt.`,
      })
      if (!ok) return
    }
    setBusy(true)
    try {
      await importBackup(b, mode)
      toast(mode === 'replace' ? 'Back-up hersteld' : 'Back-up samengevoegd')
      onClose()
    } catch {
      setBusy(false)
      setError('Het importeren is niet gelukt. Je bestaande gegevens zijn niet gewijzigd.')
    }
  }
  const upd = plan ? KEYS.reduce((n, k) => n + plan.stats[k].updated, 0) : 0
  const kept = plan ? KEYS.reduce((n, k) => n + plan.stats[k].kept, 0) : 0
  return (
    <Sheet title="Back-up herstellen" onClose={onClose} dismissable={!busy}>
      {error && <><Note tone="bad">{error}</Note><p className="sub">Je gegevens op dit toestel zijn niet gewijzigd.</p><button className="btn soft" onClick={onClose}>Sluiten</button></>}
      {!error && !b && <p>Bestand controleren…</p>}
      {!error && b && <>
        <p>Back-up van <strong>{b.data.settings.username}</strong>, gemaakt op {fmtDate(b.exportedAt)} om {fmtTime(b.exportedAt)}.</p>
        <table>
          <thead><tr><th>Inhoud</th><th className="r">In back-up</th>{plan && <><th className="r">Nu</th><th className="r">Nieuw</th></>}</tr></thead>
          <tbody>{KEYS.map((k) => <tr key={k}><td>{LABEL[k]}</td><td className="r">{b.data[k].length}</td>{plan && local && <><td className="r">{local[k]}</td><td className="r">{plan.stats[k].added}</td></>}</tr>)}</tbody>
        </table>
        {fresh ? <button className="btn big" disabled={busy} onClick={() => run('replace')}>Back-up terugzetten</button> : <>
          <section className="stack tight">
            <h3>Samenvoegen</h3>
            <p className="sub">Voegt toe wat hier nog niet staat. Je profiel en instellingen blijven zoals ze zijn.
              {upd + kept > 0 && ` ${plural(upd + kept, 'item bestaat', 'items bestaan')} in twee versies: de laatst gewijzigde blijft (${upd} uit de back-up, ${kept} van dit toestel).`}
              {plan?.skippedActive && ' De lopende training uit de back-up wordt overgeslagen, omdat je hier al een training bezig bent.'}</p>
            <button className="btn" disabled={busy} onClick={() => run('merge')}>Gegevens samenvoegen</button>
          </section>
          <section className="stack tight">
            <h3>Vervangen</h3>
            <Note tone="warn">Alles op dit toestel wordt overschreven door de back-up, ook je instellingen.</Note>
            <button className="btn danger" disabled={busy} onClick={() => run('replace')}>Bestaande gegevens vervangen</button>
          </section>
          <p className="sub">Vooraf bewaart IronPath automatisch een herstelpunt van je huidige gegevens.</p>
        </>}
      </>}
    </Sheet>
  )
}
