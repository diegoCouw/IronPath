import { Component, useState, type ReactNode } from 'react'
import { rawBackup, storageMessage } from '../lib/rescue'
import { checkForUpdate, installUpdate } from '../lib/update'

/** Noodscherm: ook als er iets grondig misgaat, geraak je nog aan je gegevens en aan een herstelde versie. */
export function Rescue({ error, title = 'Er ging iets mis' }: { error: unknown; title?: string }) {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const act = (fn: () => Promise<string | void>, fail: string) => async () => {
    setBusy(true); setMsg('')
    try { setMsg((await fn()) ?? '') } catch { setMsg(fail) }
    setBusy(false)
  }
  const save = act(async () => {
    const { json, fileName } = await rawBackup()
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: fileName })
    document.body.append(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
    return `${fileName} is klaar. Bewaar het bestand op een veilige plaats.`
  }, 'De back-up kon niet gemaakt worden.')
  const update = act(async () => {
    const r = await checkForUpdate()
    if (r.state === 'available') { await installUpdate(r.manifest.version); return }
    return r.state === 'current' ? 'Je hebt al de nieuwste versie.' : 'Geen verbinding met internet.'
  }, 'De nieuwe versie kon niet opgehaald worden.')
  return (
    <main className="wizard"><h1>{title}</h1>
      <p>{storageMessage(error) ?? 'Je gegevens staan nog op je toestel. Open de app opnieuw. Helpt dat niet, maak dan eerst een back-up en haal de nieuwste versie op.'}</p>
      <button className="btn big" onClick={() => { location.hash = ''; location.reload() }}>Opnieuw openen</button>
      <button className="btn soft" disabled={busy} onClick={save}>Back-up opslaan</button>
      <button className="btn soft" disabled={busy} onClick={update}>Nieuwste versie ophalen</button>
      {msg && <p role="status">{msg}</p>}
      <details><summary>Technische info</summary><p className="sub" style={{ overflowWrap: 'anywhere' }}>{String((error as Error)?.message ?? error)}</p></details></main>
  )
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state: { error: unknown } = { error: null }
  static getDerivedStateFromError(error: unknown) { return { error: error ?? new Error('onbekende fout') } }
  render() { return this.state.error ? <Rescue error={this.state.error} /> : this.props.children }
}
