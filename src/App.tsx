import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { db } from './db/db'
import { backupState } from './lib/backup-info'
import { getActive } from './db/repo'
import { match, takeForward, usePath } from './lib/router'
import { runUpdateCheck, useSettings, useUpdate } from './lib/store'
import { BodyPage, MeasurementForm } from './pages/Body'
import { Dashboard } from './pages/Dashboard'
import { ExerciseDetail, ExerciseEdit, ExerciseLibrary } from './pages/Exercises'
import { MyWorkouts, PlansPage } from './pages/MyHub'
import { PlanDetail, PlanEdit } from './pages/Plans'
import { ProgramDetail, ProgramEdit } from './pages/Programs'
import { ExerciseProgress, HistoryDetail, HistoryPage } from './pages/History'
import { BackupReminder, SettingsPage } from './pages/Settings'
import { CardioForm, ComplaintsPage, ExerciseLog, FinishPage, SessionPage } from './pages/Session'
import { CategoryPage, TrainingPage } from './pages/Training'
import { UpdateDialog } from './pages/Update'
import { Wizard } from './pages/Wizard'
import { ImageProvider } from './ui/Art'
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
  ['/schema/:id', (p) => <ProgramDetail key={p.id} id={p.id} />, '/training', true],
  ['/schema/:id/bewerken', (p) => <ProgramEdit key={p.id} id={p.id} />, '/mijn', true],
  ['/mijn', () => <MyWorkouts />, '/mijn'],
  ['/reeksen', () => <PlansPage />, '/mijn'],
  ['/reeksen/:id', (p) => <PlanDetail key={p.id} id={p.id} />, '/mijn'],
  ['/reeksen/:id/bewerken', (p) => <PlanEdit key={p.id} id={p.id} />, '/mijn', true],
  ['/oefeningen', () => <ExerciseLibrary />, '/mijn'],
  ['/oefeningen/:id', (p) => <ExerciseDetail key={p.id} id={p.id} />, '/mijn'],
  ['/oefeningen/:id/bewerken', (p) => <ExerciseEdit key={p.id} id={p.id} />, '/mijn', true],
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
  ['/', 'home', 'Dashboard'], ['/metingen', 'body', 'Metingen'], ['/training', 'dumbbell', 'Training'], ['/mijn', 'list', 'Mijn trainingen'],
  ['/historiek', 'history', 'Historiek'], ['/instellingen', 'gear', 'Instellingen'],
]

export function App() {
  const path = usePath()
  const settings = useSettings()
  const update = useUpdate()
  const hasData = useLiveQuery(async () => (await db.measurements.count()) + (await db.sessions.count()) > 0)
  const training = useLiveQuery(async () => !!(await getActive()))
  const [reminder, setReminder] = useState<'pending' | 'open' | 'closed'>('pending')

  useEffect(() => { if (settings) {
    document.documentElement.dataset.theme = settings.theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'dark' ? '#141d26' : '#e8edf1')
    try { localStorage.setItem('ironpath-theme', settings.theme) } catch { /* enkel om flikkeren bij het opstarten te vermijden */ }
  } }, [settings?.theme])

  // Vraag het toestel om de opslag niet automatisch op te ruimen, ook na het terugzetten van een back-up
  useEffect(() => { if (settings?.setupDone) void navigator.storage?.persisted?.().then((ok) => { if (!ok) void navigator.storage.persist?.() }).catch(() => {}) }, [settings?.setupDone])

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
    setReminder(settings.setupDone && hasData && !training && backupState(settings).due ? 'open' : 'closed')
  }, [settings, hasData, training, reminder])

  // Vooruit begint bovenaan; terug herstelt de plaats in de lijst.
  // Safari op iPhone scrolt in een apart proces: staat een nieuwe pagina nog leeg, dan gaat één scrollTo verloren en
  // blijft de oude diepte staan zodra de inhoud verschijnt. Daarom bewaken we de plaats kort, tot je zelf iets aanraakt.
  const scroll = useRef({ path, pos: new Map<string, number>(), busy: false })
  useEffect(() => {
    history.scrollRestoration = 'manual'
    const f = () => { if (!scroll.current.busy) scroll.current.pos.set(scroll.current.path, scrollY) }
    addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [])
  useLayoutEffect(() => {
    const st = scroll.current
    const y = takeForward() ? 0 : st.pos.get(path) ?? 0
    st.path = path
    st.pos.set(path, y)
    st.busy = true
    scrollTo(0, 0)
    const until = performance.now() + 900
    let raf = 0
    let nudged = false
    const step = () => {
      const max = document.documentElement.scrollHeight - innerHeight
      const goal = Math.max(0, Math.min(y, max))
      if (!nudged && max > 1) { nudged = true; scrollTo(0, goal ? goal - 1 : 1) } // een echte verplaatsing, anders negeert Safari ze
      else if (Math.abs(scrollY - goal) > 0.5) scrollTo(0, goal)
      if (performance.now() < until) raf = requestAnimationFrame(step)
      else stop()
    }
    const events = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const
    const stop = () => { cancelAnimationFrame(raf); st.busy = false; events.forEach((e) => removeEventListener(e, stop)) }
    events.forEach((e) => addEventListener(e, stop, { passive: true }))
    raf = requestAnimationFrame(step)
    return stop
  }, [path])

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
    <ImageProvider><div className={`app ${nav ? 'has-nav' : ''}`}>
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
    </div></ImageProvider>
  )
}
