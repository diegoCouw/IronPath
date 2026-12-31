import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ensureSeed } from './db/repo'
import { registerServiceWorker } from './lib/update'
import './styles.css'

async function boot() {
  const root = createRoot(document.getElementById('root')!)
  try {
    await ensureSeed()
    root.render(<StrictMode><App /></StrictMode>)
  } catch (e) {
    root.render(
      <main className="wizard"><h1>IronPath kan je gegevens niet openen</h1>
        <p>De lokale opslag is niet beschikbaar. Dat gebeurt in een privévenster of als de opslag van je toestel vol is.</p>
        <p className="sub">{String((e as Error).message)}</p>
        <button className="btn" onClick={() => location.reload()}>Opnieuw proberen</button></main>,
    )
  }
  registerServiceWorker()
}
boot()
