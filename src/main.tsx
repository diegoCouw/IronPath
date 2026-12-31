import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ensureSeed } from './db/repo'
import { storageMessage } from './lib/rescue'
import { registerServiceWorker } from './lib/update'
import { toast } from './ui/feedback'
import { ErrorBoundary, Rescue } from './ui/Rescue'
import './styles.css'

// Een mislukte bewaring mag nooit stil voorbijgaan
addEventListener('unhandledrejection', (e) => { const m = storageMessage(e.reason); if (m) toast(m, true) })

async function boot() {
  const root = createRoot(document.getElementById('root')!)
  try {
    await ensureSeed()
    root.render(<StrictMode><ErrorBoundary><App /></ErrorBoundary></StrictMode>)
  } catch (e) {
    root.render(<Rescue error={e} title="IronPath kan je gegevens niet openen" />)
  }
  registerServiceWorker()
}
void boot()
