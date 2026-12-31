import { useState } from 'react'
import { showUpdate } from '../lib/store'
import { installUpdate, newReleases, type VersionManifest } from '../lib/update'
import { fmtDate } from '../lib/util'
import { APP_VERSION } from '../lib/version'
import { Note } from '../ui/bits'
import { Sheet } from '../ui/feedback'

export function ReleaseList({ releases }: { releases: VersionManifest['changelog'] }) {
  return <>{releases.map((r) => (
    <section key={r.version} className="stack tight"><h3>Versie {r.version} <span className="sub" style={{ fontWeight: 420, fontStretch: '100%' }}>{fmtDate(r.date)}</span></h3>
      <ul className="stack tight" style={{ listStyle: 'disc', paddingLeft: 20 }}>{r.changes.map((c, i) => <li key={i}>{c}</li>)}</ul></section>
  ))}</>
}

export function UpdateDialog({ manifest }: { manifest: VersionManifest }) {
  const [busy, setBusy] = useState<[number, number] | null>(null)
  const [error, setError] = useState(false)
  const releases = newReleases(manifest)
  const run = async () => {
    setError(false)
    setBusy([0, 1])
    try { await installUpdate(manifest.version, (d, t) => setBusy([d, t])) } catch { setBusy(null); setError(true) }
  }
  return (
    <Sheet title="Nieuwe versie beschikbaar" onClose={() => showUpdate(false)} dismissable={!busy}>
      <table><tbody>
        <tr><td>Huidige versie</td><td className="r">{APP_VERSION}</td></tr>
        <tr><td><strong>Nieuwe versie</strong></td><td className="r"><strong>{manifest.version}</strong></td></tr>
      </tbody></table>
      {releases.length ? <ReleaseList releases={releases} /> : <p>Kleine verbeteringen achter de schermen. Je merkt geen verschil in het gebruik.</p>}
      <p className="sub">Je metingen, trainingen en instellingen blijven behouden.</p>
      {error && <Note tone="bad">De update is niet gelukt. Je huidige versie blijft gewoon werken. Een nieuwe versie heeft soms enkele minuten nodig om online te staan: probeer het straks opnieuw.</Note>}
      {busy ? <div className="stack tight" role="status"><p>Update downloaden…</p><div className="progress"><i style={{ width: `${(busy[0] / busy[1]) * 100}%` }} /></div></div>
        : <div className="btns"><button className="btn soft" onClick={() => showUpdate(false)}>Later</button><button className="btn" onClick={run}>Update nu</button></div>}
    </Sheet>
  )
}
