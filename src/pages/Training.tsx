import { useState } from 'react'
import { db } from '../db/db'
import { startSession } from '../db/repo'
import type { Category, Day, Exercise, Program, Session } from '../db/types'
import { go } from '../lib/router'
import { CATEGORY_LABEL, doneExercises, nextProgramId, sessionTitle } from '../lib/session'
import { useExercises, usePrograms, useSessions } from '../lib/store'
import { fmtTime, plural, relDay } from '../lib/util'
import { Note, Top } from '../ui/bits'
import { ArtThumb } from '../ui/Art'
import { confirmDialog, toast } from '../ui/feedback'
import { Icon } from '../ui/Icon'
import { ExerciseInfo } from './ExerciseInfo'

export const CATS: Category[] = ['push', 'pull', 'legs', 'fullbody', 'cali']
const CAT_TEXT: Record<Category, string> = { push: 'Borst, schouders, triceps', pull: 'Rug, biceps, core', legs: 'Benen, billen, kuiten, core', fullbody: 'Het hele lichaam in één training', cali: 'Met je eigen lichaamsgewicht' }

const lastOf = (sessions: Session[], pid: string) => sessions.find((s) => s.endedAt && s.programId === pid)

export async function discardSession(s: Session) {
  const ok = await confirmDialog({ title: 'Training weggooien?', body: `${sessionTitle(s)} en alles wat je erin registreerde, wordt verwijderd.`, ok: 'Weggooien', danger: true })
  if (!ok) return false
  await db.sessions.delete(s.id)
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
  if (!sessions || !programs) return null
  const active = sessions.find((s) => !s.endedAt)
  const next = programs.find((p) => p.id === nextProgramId(sessions))
  return (
    <>
      <Top title="Training" />
      {active && <ActiveBanner s={active} />}
      <div className="cats">{CATS.map((c) => <a key={c} className="cat-tile" data-cat={c} href={`#/training/${c}`}><div><h2>{CATEGORY_LABEL[c]}</h2><p>{CAT_TEXT[c]}</p></div><Plates /></a>)}</div>
      {!active && next && <a className="card" data-cat={next.category} href={`#/training/${next.category}/${next.day}`} style={{ textDecoration: 'none' }}>
        <div className="row"><span className="mark" /><div className="grow"><h3>Volgende training: {sessionTitle(next)}</h3><p className="sub">{next.focus}</p></div><Icon n="chev" size={18} /></div></a>}
      <div className="card flush list"><a className="item" href="#/oefeningen"><Icon n="edit" /><span className="grow"><strong>Oefeningen beheren</strong><span className="sub">Toevoegen, aanpassen of verwijderen</span></span><Icon n="chev" size={18} className="chev" /></a></div>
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
      <div className="stack" data-cat={c}>{programs.filter((p) => p.category === c).map((p) => {
        const last = lastOf(sessions, p.id)
        return (
          <a key={p.id} className="card" href={`#/training/${c}/${p.day}`} style={{ textDecoration: 'none' }}>
            <div className="row"><span className="mark" /><div className="grow"><h2>{sessionTitle(p)}</h2><p className="sub">{p.focus}, {last ? `laatst ${relDay(last.startedAt)}` : 'nog niet gedaan'}</p></div><Icon n="chev" size={20} /></div>
            <p className="sub">{p.exerciseIds.map((id) => byId.get(id)?.name).filter(Boolean).join(', ')}</p>
          </a>
        )
      })}</div>
    </>
  )
}

/** Reeks bekijken vóór de start: niets wordt aangemaakt tot op "Training starten" gedrukt wordt. */
export function ProgramPreview({ cat, day }: { cat: string; day: string }) {
  const sessions = useSessions()
  const programs = usePrograms()
  const exercises = useExercises()
  const [info, setInfo] = useState<Exercise | null>(null)
  if (!sessions || !programs || !exercises) return null
  const p: Program | undefined = programs.find((x) => x.category === cat && x.day === (day as Day))
  if (!p) return <Top title="Training" backTo="/training" />
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const list = p.exerciseIds.map((id) => byId.get(id)).filter((e): e is Exercise => !!e && !e.deletedAt)
  const active = sessions.find((s) => !s.endedAt)
  const last = lastOf(sessions, p.id)
  const start = async () => {
    const s = await startSession(p.id)
    go(`/sessie/${s.id}`)
  }
  return (
    <div className="stack" data-cat={p.category} style={{ gap: 16 }}>
      <Top title={sessionTitle(p)} backTo={`/training/${cat}`}><a className="icon-btn on-bg" aria-label="Schema aanpassen" href={`#/schema/${p.id}`}><Icon n="edit" size={22} /></a></Top>
      <p className="sub">{p.focus}, {plural(list.length, 'oefening', 'oefeningen')}. {last ? `Laatst gedaan: ${relDay(last.startedAt)}.` : 'Nog niet gedaan.'}</p>
      <div className="card flush list">{list.map((e) => (
        <button key={e.id} className="item" onClick={() => setInfo(e)} aria-label={`Info over ${e.name}`}>
          <span className="thumb" style={{ width: 92, height: 68 }}><ArtThumb art={e.art} /></span>
          <span className="grow"><strong>{e.name}</strong><span className="sub">{e.muscle}</span></span><Icon n="info" className="chev" /></button>
      ))}</div>
      {!list.length && <Note tone="warn">Dit schema is leeg. Voeg eerst oefeningen toe.</Note>}
      {active && <Note tone="warn"><p>{sessionTitle(active)} is nog bezig. Rond die training eerst af of gooi ze weg.</p><a className="btn small" href={`#/sessie/${active.id}`}>Naar {sessionTitle(active)}</a></Note>}
      <div className="dock"><div><button className="btn cat big" disabled={!list.length || !!active} onClick={start}><Icon n="play" size={22} />Training starten</button></div></div>
      {info && <ExerciseInfo e={info} onClose={() => setInfo(null)} />}
    </div>
  )
}
