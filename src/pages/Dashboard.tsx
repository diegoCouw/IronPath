import type { Session } from '../db/types'
import { backupState } from '../lib/backup-info'
import { doneExercises, durationMs, sessionTitle } from '../lib/session'
import { showUpdate, useMeasurements, usePlans, usePrograms, useActiveSession, useLastFinished, useSessionsSince, useSettings, useUpdate } from '../lib/store'
import { fmtDate, fmtDuration, plural, relDay } from '../lib/util'
import { WeekBars } from '../ui/Chart'
import { Barbell } from '../ui/Barbell'
import { Note } from '../ui/bits'
import { Icon } from '../ui/Icon'
import { InstallCard } from '../ui/Install'
import { NextCard } from '../ui/NextCard'
import { Logo } from '../ui/Logo'
import { BodyStats } from './Body'
import { plateOf } from './Session'
import { backupText } from './Settings'
import { ActiveBanner } from './Training'

const monday = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
function weeks(sessions: Session[]) {
  const cur = monday(new Date())
  return Array.from({ length: 8 }, (_, i) => {
    const a = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() - (7 - i) * 7)
    const b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 7)
    const n = sessions.filter((s) => { const t = new Date(s.startedAt); return t >= a && t < b }).length
    return { label: i === 7 ? 'nu' : `${a.getDate()}/${a.getMonth() + 1}`, n, title: `Week van ${fmtDate(a)}` }
  })
}

export function Dashboard() {
  const s = useSettings()
  const ms = useMeasurements()
  const now = new Date()
  const start = monday(now)
  const eightWeeks = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 49)
  const recent = useSessionsSince(new Date(Math.min(+eightWeeks, +new Date(now.getFullYear(), now.getMonth(), 1))).toISOString())
  const active = useActiveSession()
  const last = useLastFinished()
  const programs = usePrograms()
  const plans = usePlans()
  const u = useUpdate()
  if (!s || !ms || !recent || active === undefined || last === undefined || !programs || !plans) return null
  const m = ms[ms.length - 1]
  const completed = recent.filter((x) => x.outcome === 'completed')
  const month = completed.filter((x) => { const d = new Date(x.startedAt); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() }).length
  const b = backupState(s)
  return (
    <>
      <header className="top"><span style={{ borderRadius: 10, overflow: 'hidden', display: 'grid' }}><Logo size={40} /></span><h1>Dag {s.username}</h1></header>
      {u.manifest && <Note tone="warn" icon="update"><p>Versie {u.manifest.version} is beschikbaar.</p><button className="btn small" onClick={() => showUpdate(true)}>Update bekijken</button></Note>}
      {active ? <ActiveBanner s={active} /> : <NextCard plans={plans} programs={programs} />}
      <section className="stack"><div className="between"><h2>Lichaam</h2>{m && <a className="sub" href="#/metingen">Gemeten: {relDay(m.date)}</a>}</div>
        {m ? <BodyStats m={m} all={ms} settings={s} compact /> : <div className="card"><p>Voeg je eerste meting toe om je gewicht, vetmassa en vetvrije massa te volgen.</p></div>}
        <a className="btn soft" style={{ background: 'var(--surface)' }} href="#/metingen/nieuw"><Icon n="plus" size={20} />Meting toevoegen</a></section>
      <section className="card"><div className="between"><h2>Trainingen per week</h2><span className="sub">{month} deze maand</span></div>
        {last ? <WeekBars data={weeks(completed)} /> : <p className="sub">Na je eerste training zie je hier hoe vaak je traint.</p>}</section>
      {last && <a className="card" data-cat={last.category} href={`#/historiek/${last.id}`} style={{ textDecoration: 'none' }}>
        <div className="row"><span className="mark" /><div className="grow"><h2>Laatste training: {sessionTitle(last)}</h2><p className="sub">{last.outcome === 'aborted' && 'Afgebroken, '}{relDay(last.startedAt)}, {fmtDuration(durationMs(last))}, {plural(doneExercises(last).length, 'oefening', 'oefeningen')}</p></div><Icon n="chev" size={18} /></div>
        <Barbell plates={last.exercises.map(plateOf)} height={52} label={`${doneExercises(last).length} van ${last.exercises.length} oefeningen uitgevoerd`} /></a>}
      <Note tone={b.due ? 'warn' : b.days === null ? undefined : 'good'} icon={b.due ? 'warn' : 'save'}><p>{backupText(s)}{b.due && b.days !== null && ' Dat is meer dan 30 dagen geleden.'}</p>{b.due && <a className="btn small" href="#/instellingen">Back-up maken</a>}</Note>
      <InstallCard />
    </>
  )
}
