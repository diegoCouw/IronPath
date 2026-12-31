import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from './db/db'
import { backupState } from './lib/backup'
import { match, usePath } from './lib/router'
import { runUpdateCheck, useSettings, useUpdate } from './lib/store'
import { BodyPage, MeasurementForm } from './pages/Body'
import { Dashboard } from './pages/Dashboard'
import { ExerciseEdit, ExerciseLibrary, ProgramEdit } from './pages/Exercises'
import { ExerciseProgress, HistoryDetail, HistoryPage } from './pages/History'
import { BackupReminder, SettingsPage } from './pages/Settings'
import { CardioForm, ComplaintsPage, ExerciseLog, FinishPage, SessionPage } from './pages/Session'
import { CategoryPage, ProgramPreview, TrainingPage } from './pages/Training'
import { UpdateDialog } from './pages/Update'
import { Wizard } from './pages/Wizard'
import { FeedbackHost } from './ui/feedback'
import { Icon } from './ui/Icon'
import { Logo } from './ui/Logo'

type Route = [pattern: string, render: (p: Record<string, string>) => React.ReactNode, tab: string, focus?: boolean]
const ROUTES: Route[] = [
  ['/', () => <Dashboard />, '/'],
  ['/metingen', () => <BodyPage />, '/metingen'],
  ['/metingen/:id', (p) => <MeasurementForm key={p.id} id={p.id} />, '/metingen', true],
  ['/training', () => <TrainingPage />, '/training'],
  ['/training/:cat', (p) => <CategoryPage cat={p.cat} />, '/training'],
  ['/training/:cat/:day', (p) => <ProgramPreview cat={p.cat} day={p.day} />, '/training', true],
  ['/schema/:id', (p) => <ProgramEdit id={p.id} />, '/training'],
  ['/oefeningen', () => <ExerciseLibrary />, '/training'],
  ['/oefeningen/:id', (p) => <ExerciseEdit key={p.id} id={p.id} />, '/training', true],
  ['/sessie/:id', (p) => <SessionPage id={p.id} />, '/training', true],
  ['/sessie/:id/oefening/:ex', (p) => <ExerciseLog key={p.ex} id={p.id} ex={p.ex} />, '/training', true],
  ['/sessie/:id/cardio/:cid', (p) => <CardioForm key={p.cid} id={p.id} cid={p.cid} />, '/training', true],
  ['/sessie/:id/afronden', (p) => <FinishPage id={p.id} />, '/training', true],
  ['/sessie/:id/klachten', (p) => <ComplaintsPage id={p.id} />, '/training', true],
  ['/historiek', () => <HistoryPage />, '/historiek'],
  ['/historiek/:id', (p) => <HistoryDetail id={p.id} />, '/historiek'],
  ['/evolutie/:id', (p) => <ExerciseProgress id={p.id} />, '/historiek'],
  ['/instellingen', () => <SettingsPage />, '/instellingen'],
]
const TABS: [string, string, string][] = [
  ['/', 'home', 'Dashboard'], ['/metingen', 'body', 'Metingen'], ['/training', 'dumbbell', 'Training'],
  ['/historiek', 'history', 'Historiek'], ['/instellingen', 'gear', 'Instellingen'],
]

export function App() {
  const path = usePath()
  const settings = useSettings()
  const update = useUpdate()
  const hasData = useLiveQuery(async () => (await db.measurements.count()) + (await db.sessions.count()) > 0)
  const training = useLiveQuery(async () => (await db.sessions.toArray()).some((s) => !s.endedAt))
  const [reminder, setReminder] = useState<'pending' | 'open' | 'closed'>('pending')

  useEffect(() => { if (settings) {
    document.documentElement.dataset.theme = settings.theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'dark' ? '#141d26' : '#e8edf1')
    try { localStorage.setItem('ironpath-theme', settings.theme) } catch { /* enkel om flikkeren bij het opstarten te vermijden */ }
  } }, [settings?.theme])

  // Updatecontrole bij het opstarten, zodra er weer internet is, en bij terugkeer na enkele uren (een iPhone-app wordt zelden echt herstart)
  useEffect(() => {
    void runUpdateCheck(false)
    let last = Date.now()
    const online = () => { last = Date.now(); void runUpdateCheck(false) }
    const visible = () => { if (document.visibilityState === 'visible' && Date.now() - last > 3 * 3600000) online() }
    addEventListener('online', online)
    document.addEventListener('visibilitychange', visible)
    return () => { removeEventListener('online', online); document.removeEventListener('visibilitychange', visible) }
  }, [])

  // Back-upherinnering: één keer per opstart beoordelen
  useEffect(() => {
    if (reminder !== 'pending' || !settings || hasData === undefined || training === undefined) return
    // Nooit midden in een training: iOS herstart de app vaak tussen twee sets. Het dashboard toont de waarschuwing wel.
    setReminder(settings.setupDone && hasData && !training && backupState(settings.lastExportAt).due ? 'open' : 'closed')
  }, [settings, hasData, training, reminder])

  useEffect(() => { scrollTo(0, 0) }, [path])

  if (!settings) return null
  if (!settings.setupDone) return <><Wizard settings={settings} /><FeedbackHost /></>

  let page: React.ReactNode = null
  let route: Route = ROUTES[0]
  for (const r of ROUTES) {
    const m = match(r[0], path)
    if (m) { route = r; page = r[1](m); break }
  }
  const nav = !route[3]
  return (
    <div className={`app ${nav ? 'has-nav' : ''}`}>
      <main className={`page ${nav ? '' : 'focus'}`}>{page ?? <Dashboard />}</main>
      {nav && (
        <nav className="nav" aria-label="Hoofdmenu">
          <div className="brand"><Logo size={34} />IronPath</div>
          {TABS.map(([to, icon, label]) => (
            <a key={to} href={`#${to}`} aria-current={route[2] === to ? 'page' : undefined}><Icon n={icon} size={25} />{label}
              {to === '/instellingen' && update.manifest && <span className="dot"><span className="vh">Update beschikbaar</span></span>}</a>
          ))}
        </nav>
      )}
      {reminder === 'open' && <BackupReminder settings={settings} onClose={() => setReminder('closed')} />}
      {reminder === 'closed' && update.dialog && update.manifest && (!training || route[2] === '/instellingen' || path === '/') && <UpdateDialog manifest={update.manifest} />}
      <FeedbackHost />
    </div>
  )
}
