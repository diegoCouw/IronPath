import { deleteSession } from '../db/repo'
import type { Category, Session } from '../db/types'
import { activePlan } from '../lib/plans'
import { CATEGORY_LABEL, doneExercises, sessionTitle } from '../lib/session'
import { useExercises, usePlans, usePrograms, useSessions } from '../lib/store'
import { fmtTime, plural, relDay } from '../lib/util'
import { Top } from '../ui/bits'
import { confirmDialog, toast } from '../ui/feedback'
import { Icon } from '../ui/Icon'
import { NextCard } from '../ui/NextCard'

export const CATS: Category[] = ['push', 'pull', 'legs', 'fullbody', 'cali']
const CAT_TEXT: Record<string, string> = { push: 'Borst, schouders, triceps', pull: 'Rug, biceps, core', legs: 'Benen, billen, kuiten, core', fullbody: 'Het hele lichaam in één training', cali: 'Met je eigen lichaamsgewicht' }

const lastOf = (sessions: Session[], pid: string) => sessions.find((s) => s.endedAt && s.programId === pid)

export async function discardSession(s: Session) {
  const ok = await confirmDialog({ title: 'Training weggooien?', body: `${sessionTitle(s)} en alles wat je erin registreerde, wordt verwijderd.`, ok: 'Weggooien', danger: true })
  if (!ok) return false
  await deleteSession(s.id)
  toast('Training verwijderd')
  return true
}

export function ActiveBanner({ s }: { s: Session }) {
  return (
    <section className="card" data-cat={s.category}>
      <div className="row"><span className="mark" /><div className="grow"><h2>{sessionTitle(s)} is bezig</h2>
        <p className="sub">Gestart {relDay(s.startedAt)} om {fmtTime(s.startedAt)}, {doneExercises(s).length} van {s.exercises.length} oefeningen klaar</p></div></div>
      <div className="btns"><button className="btn soft" onClick={() => discardSession(s)}>Weggooien</button><a className="btn cat" href={`#/sessie/${s.id}`}>Verder trainen</a></div>
    </section>
  )
}

const Plates = () => <svg viewBox="0 0 128 84" aria-hidden="true"><g fill="currentColor"><rect x="0" y="38" width="128" height="8" opacity=".5" /><rect x="22" y="26" width="17" height="32" rx="5" /><rect x="45" y="15" width="17" height="54" rx="5" /><rect x="68" y="3" width="18" height="78" rx="5" /><rect x="92" y="28" width="8" height="28" rx="3" opacity=".6" /></g></svg>

export function TrainingPage() {
  const sessions = useSessions()
  const programs = usePrograms()
  const plans = usePlans()
  if (!sessions || !programs || !plans) return null
  const active = sessions.find((s) => !s.endedAt)
  const own = programs.filter((p) => p.kind === 'custom')
  return (
    <>
      <Top title="Training" />
      {active ? <ActiveBanner s={active} /> : activePlan(plans) && <NextCard plans={plans} programs={programs} />}
      <div className="cats">{CATS.map((c) => <a key={c} className="cat-tile" data-cat={c} href={`#/training/${c}`}><div><h2>{CATEGORY_LABEL[c]}</h2><p>{CAT_TEXT[c]}</p></div><Plates /></a>)}</div>
      <section className="stack"><div className="between"><h2>Mijn trainingen</h2><a className="sub" href="#/mijn">Beheren</a></div>
        {own.length > 0 && <div className="card flush list">{own.map((p) => <a key={p.id} className="item" data-cat={p.category} href={`#/schema/${p.id}`}><span className="mark" /><span className="grow"><strong>{p.name}</strong><span className="sub">{plural(p.items.length, 'oefening', 'oefeningen')}</span></span><Icon n="chev" size={18} className="chev" /></a>)}</div>}
        <a className="btn soft" style={{ background: 'var(--surface)' }} href="#/schema/nieuw/bewerken"><Icon n="plus" size={20} />Training maken</a></section>
    </>
  )
}

export function CategoryPage({ cat }: { cat: string }) {
  const sessions = useSessions()
  const programs = usePrograms()
  const exercises = useExercises()
  if (!sessions || !programs || !exercises) return null
  const c = CATS.find((x) => x === cat)
  if (!c) return <Top title="Training" backTo="/training" />
  const byId = new Map(exercises.map((e) => [e.id, e]))
  return (
    <>
      <Top title={CATEGORY_LABEL[c]} backTo="/training" />
      <p className="sub">Kies een trainingsdag om de oefeningen te bekijken. Je start pas daarna.</p>
      <div className="stack" data-cat={c}>{programs.filter((p) => p.category === c && p.kind === 'standard').map((p) => {
        const last = lastOf(sessions, p.id)
        return (
          <a key={p.id} className="card" href={`#/schema/${p.id}`} style={{ textDecoration: 'none' }}>
            <div className="row"><span className="mark" /><div className="grow"><h2>{p.name}</h2><p className="sub">{p.description}, {last ? `laatst ${relDay(last.startedAt)}` : 'nog niet gedaan'}</p></div><Icon n="chev" size={20} /></div>
            <p className="sub">{p.items.map((i) => byId.get(i.exerciseId)?.name).filter(Boolean).join(', ')}</p>
          </a>
        )
      })}</div>
    </>
  )
}
