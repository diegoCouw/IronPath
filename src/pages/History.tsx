import { useMemo, useState } from 'react'
import { deleteSession } from '../db/repo'
import type { Category, Day, Session, SessionExercise } from '../db/types'
import { back } from '../lib/router'
import { compare, doneExercises, durationMs, findPrevious, comparable, fmtSet, isWeighted, sessionTitle, setCount, topSet, unitLabel } from '../lib/session'
import { useSessions } from '../lib/store'
import { useGrow } from '../ui/LibraryFilter'
import { fmtDate, fmtDuration, fmtLong, fmtTime, localDate, plural } from '../lib/util'
import { ArtThumb } from '../ui/Art'
import { Note, Seg, Top } from '../ui/bits'
import { LineChart } from '../ui/Chart'
import { confirmDialog, toast } from '../ui/feedback'
import { Icon } from '../ui/Icon'
import { ExerciseInfoById } from './ExerciseInfo'
import { CardioList, ComparisonView, NotesEditor } from './Session'

// Filters blijven staan zolang de app open is, zodat je na een detail terugkeert naar dezelfde lijst.
let saved: { cat: 'all' | Category; day: 'all' | 'own' | Day; from: string; to: string; view: 'sessions' | 'exercises' } = { cat: 'all', day: 'all', from: '', to: '', view: 'sessions' }

export function SessionRow({ s }: { s: Session }) {
  const pains = s.complaints?.filter((c) => c.checked).length ?? 0
  return (
    <a className="item" data-cat={s.category} href={`#/historiek/${s.id}`}><span className="mark" />
      <span className="grow"><strong>{sessionTitle(s)}</strong>{s.outcome === 'aborted' && <span className="sub" style={{ color: 'var(--warn)', fontWeight: 640 }}>Afgebroken</span>}<span className="sub">{fmtDate(s.startedAt)}, {fmtDuration(durationMs(s))}</span>
        <span className="sub">{plural(doneExercises(s).length, 'oefening', 'oefeningen')}, {plural(setCount(s), 'set', 'sets')}{s.cardio.length > 0 && ', cardio'}{pains > 0 && `, ${plural(pains, 'klacht', 'klachten')}`}</span></span>
      <Icon n="chev" size={18} className="chev" /></a>
  )
}

const monthName = new Intl.DateTimeFormat('nl-BE', { month: 'long', year: 'numeric' })
function byMonth(list: Session[]): [string, Session[]][] {
  const out: [string, Session[]][] = []
  for (const s of list) {
    const k = monthName.format(new Date(s.startedAt))
    if (out.at(-1)?.[0] === k) out.at(-1)![1].push(s)
    else out.push([k, [s]])
  }
  return out
}
function overview(list: Session[]) {
  const months = new Map<string, number>()
  const used = new Map<string, { id: string; name: string; muscle: string; art: string | null; n: number; last: string }>()
  for (const s of list) {
    const k = monthName.format(new Date(s.startedAt))
    months.set(k, (months.get(k) ?? 0) + 1)
    for (const e of doneExercises(s)) {
      const u = used.get(e.exerciseId)
      if (u) u.n++
      else used.set(e.exerciseId, { id: e.exerciseId, name: e.name, muscle: e.muscle, art: e.art, n: 1, last: s.startedAt })
  }
  }
  return { months, used }
}


export function HistoryPage() {
  const sessions = useSessions()
  const [f, setF] = useState(saved)
  return sessions ? <HistoryList sessions={sessions} f={f} setF={setF} /> : null
}

function HistoryList({ sessions, f, setF }: { sessions: Session[]; f: typeof saved; setF: (f: typeof saved) => void }) {
  const upd = (p: Partial<typeof f>) => { saved = { ...f, ...p }; setF(saved) }
  const finished = useMemo(() => sessions.filter((s) => s.endedAt), [sessions])
  const list = useMemo(() => finished.filter((s) => {
    const d = localDate(new Date(s.startedAt))
    return (f.cat === 'all' || s.category === f.cat) && (f.day === 'all' || (f.day === 'own' ? s.day === null : s.day === f.day)) && (!f.from || d >= f.from) && (!f.to || d <= f.to)
  }), [finished, f])
  const [shown, end] = useGrow(list.length, 40, JSON.stringify(f))
  const { months, used } = useMemo(() => overview(list), [list])
  const active = f.cat !== 'all' || f.day !== 'all' || !!f.from || !!f.to
  if (!finished.length) return <><Top title="Historiek" /><div className="card empty"><Icon n="history" size={40} /><h2>Nog geen trainingen</h2><p>Zodra je een training afrondt, vind je ze hier terug met alle sets en gewichten.</p><a className="btn" href="#/training">Naar Training</a></div></>
  return (
    <>
      <Top title="Historiek" />
      <Seg label="Weergave" value={f.view} onChange={(view) => upd({ view })} options={[['sessions', 'Trainingen'], ['exercises', 'Per oefening']]} />
      <section className="card" aria-label="Filters">
        <Seg wrap label="Categorie" value={f.cat} onChange={(cat) => upd({ cat })} options={[['all', 'Alles'], ['push', 'Push'], ['pull', 'Pull'], ['legs', 'Legs'], ['fullbody', 'Full Body'], ['cali', 'Calisthenics'], ['mix', 'Gemengd']]} />
        <details open={f.day !== 'all' || !!f.from || !!f.to}><summary>Dag en periode</summary><div className="stack" style={{ paddingTop: 10 }}>
        <Seg label="Trainingsdag" value={f.day} onChange={(day) => upd({ day })} options={[['all', 'Alle'], ['A', 'A'], ['B', 'B'], ['C', 'C'], ['own', 'Eigen']]} />
        <div className="btns" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="field"><label htmlFor="h-from">Van</label><input id="h-from" type="date" className="input" value={f.from} max={f.to || undefined} onChange={(e) => upd({ from: e.target.value })} /></div>
          <div className="field"><label htmlFor="h-to">Tot en met</label><input id="h-to" type="date" className="input" value={f.to} min={f.from || undefined} onChange={(e) => upd({ to: e.target.value })} /></div></div></div></details>
        {active && <button className="btn soft small" onClick={() => upd({ cat: 'all', day: 'all', from: '', to: '' })}>Filters wissen</button>}
      </section>
      {!list.length && <p className="sub">Geen trainingen gevonden met deze filters.</p>}
      {f.view === 'sessions' ? <>{byMonth(list.slice(0, shown)).map(([m, ss]) => (
        <section key={m} className="stack"><div className="between"><h2>{m[0].toUpperCase() + m.slice(1)}</h2><span className="sub">{plural(months.get(m) ?? ss.length, 'training', 'trainingen')}</span></div>
          <div className="card flush list">{ss.map((s) => <SessionRow key={s.id} s={s} />)}</div></section>
      ))}{end}</> : list.length > 0 && <div className="card flush list">{[...used.values()].sort((a, b) => a.name.localeCompare(b.name, 'nl')).map((u) => (
        <a key={u.id} className="item" href={`#/evolutie/${encodeURIComponent(u.id)}`}><span className="thumb"><ArtThumb art={u.art} id={u.id} /></span><span className="grow"><strong>{u.name}</strong><span className="sub">{u.n} keer, laatst op {fmtDate(u.last)}</span></span><Icon n="chev" size={18} className="chev" /></a>
      ))}</div>}
    </>
  )
}

export function HistoryDetail({ id }: { id: string }) {
  const sessions = useSessions()
  const [info, setInfo] = useState<SessionExercise | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  if (!sessions) return null
  const s = sessions.find((x) => x.id === id)
  if (!s || !s.endedAt) return <><Top title="Training" backTo="/historiek" /><Note tone="warn">Deze training staat niet in je historiek.</Note></>
  const remove = async () => {
    if (!(await confirmDialog({ title: 'Training verwijderen?', body: `${sessionTitle(s)} van ${fmtDate(s.startedAt)} wordt definitief verwijderd.`, ok: 'Verwijderen', danger: true }))) return
    await deleteSession(s.id)
    toast('Training verwijderd')
    back('/historiek')
  }
  const groups = [...new Set(s.complaints?.map((c) => c.group))]
  const pains = s.complaints?.filter((c) => c.checked) ?? []
  return (
    <div className="stack" data-cat={s.category} style={{ gap: 16 }}>
      <Top title={sessionTitle(s)} backTo="/historiek"><button className="icon-btn on-bg" aria-label="Training verwijderen" onClick={remove}><Icon n="trash" /></button></Top>
      <p className="sub">{fmtLong(s.startedAt)}, van {fmtTime(s.startedAt)} tot {fmtTime(s.endedAt)}</p>
      {s.outcome === 'aborted' && <Note tone="warn"><p>Deze training is bewaard als afgebroken en telt niet mee in een trainingsreeks.</p></Note>}
      <div className="stats three"><div className="stat"><span className="lbl">Duur</span><span className="val" style={{ fontSize: '1.35rem' }}>{fmtDuration(durationMs(s))}</span></div>
        <div className="stat"><span className="lbl">Oefeningen</span><span className="val">{doneExercises(s).length}<small>van {s.exercises.length}</small></span></div>
        <div className="stat" style={{ gridColumn: 'auto / span 1' }}><span className="lbl">Sets</span><span className="val">{setCount(s)}</span></div>
        <div className="stat"><span className="lbl">Cardio</span><span className="val">{s.cardio.reduce((n, c) => n + c.minutes, 0)}<small>min</small></span></div></div>
      <div className="stack"><h2 className="vh">Oefeningen</h2>{s.exercises.map((e) => {
        if (e.status !== 'done') return null
        const prev = findPrevious(sessions, e, s.startedAt, s)
        const c = prev ? compare(e, prev.exercise) : null
        return (
          <section key={e.id} className="card">
            <div className="row" style={{ alignItems: 'flex-start' }}><button className="thumb" style={{ border: 0, padding: 0 }} aria-label={`Info over ${e.name}`} onClick={() => setInfo(e)}><ArtThumb art={e.art} id={e.exerciseId} /></button>
              <div className="grow"><h3>{e.name}</h3><p className="sub">{e.variant && `Variant: ${e.variant.toLowerCase()}, `}{e.load === 'body' ? (isWeighted(e) ? 'met extra gewicht' : e.exerciseId.startsWith('band-') ? 'zonder kg' : 'lichaamsgewicht') : e.muscle}, {plural(e.sets.length, 'set', 'sets')}</p></div>
              <a className="icon-btn" aria-label={`${e.name} aanpassen`} href={`#/sessie/${s.id}/oefening/${e.id}`}><Icon n="edit" size={21} /></a></div>
            <table><tbody>{e.sets.map((x, i) => <tr key={x.id}><td>Set {i + 1}</td><td className="r" style={{ fontWeight: 620 }}>{fmtSet(x, e)}</td></tr>)}</tbody></table>
            {e.note && <p className="sub">“{e.note}”</p>}
            {prev && c && <>
              {c.highlights.length > 0 ? <Note tone="good" icon="up"><p>{c.highlights.join('. ')}.</p></Note> : <p className="sub">Geen toename tegenover {fmtDate(prev.session.startedAt)}.</p>}
              <button className="btn soft small" aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)}>{open === e.id ? 'Vergelijking verbergen' : `Vergelijken met ${fmtDate(prev.session.startedAt)}`}</button>
              {open === e.id && <ComparisonView c={c} e={e} prev={prev} />}
            </>}
          </section>
        )
      })}</div>
      {s.exercises.some((e) => e.status !== 'done') && <section className="card"><h2>Overgeslagen</h2><div className="list">{s.exercises.filter((e) => e.status !== 'done').map((e) => <a key={e.id} className="item" style={{ padding: '8px 0', minHeight: 48 }} href={`#/sessie/${s.id}/oefening/${e.id}`}><span className="grow">{e.name}</span><span className="sub">Alsnog invullen</span><Icon n="chev" size={18} className="chev" /></a>)}</div></section>}
      <CardioList s={s} />
      <section className="card"><div className="between"><h2>Lichamelijke klachten</h2><a className="btn soft small" href={`#/sessie/${s.id}/klachten`}>{s.complaints ? 'Aanpassen' : 'Invullen'}</a></div>
        {!s.complaints ? <p className="sub">De checklist is nog niet ingevuld.</p> : <>
          <p>{pains.length ? <strong>{pains.map((c) => c.label).join(', ')}</strong> : 'Geen klachten aangeduid.'}</p>
          <details><summary className="sub" style={{ cursor: 'pointer', minHeight: 32 }}>Volledige checklist</summary><table><tbody>{groups.map((g) => <tr key={g}><td>{g}</td><td>{s.complaints!.filter((c) => c.group === g).map((c) => <div key={c.itemId} className="row" style={{ gap: 6, color: c.checked ? 'var(--warn)' : 'var(--ink2)', fontWeight: c.checked ? 680 : 420 }}><Icon n={c.checked ? 'check' : 'minus'} size={16} />{c.label}<span className="vh">{c.checked ? ', aangeduid' : ', niet aangeduid'}</span></div>)}</td></tr>)}</tbody></table></details>
        </>}</section>
      <NotesEditor s={s} />
      {info && <ExerciseInfoById id={info.exerciseId} fallback={info} onClose={() => setInfo(null)} />}
    </div>
  )
}

export function ExerciseProgress({ id }: { id: string }) {
  const sessions = useSessions()
  // Staat dezelfde oefening en variant meermaals in één training, dan tellen de sets samen
  const rows = useMemo(() => (sessions ?? []).filter((s) => s.endedAt).flatMap((s) => {
    const out: { s: Session; e: SessionExercise }[] = []
    for (const e of s.exercises) {
      if (e.exerciseId !== id || e.status !== 'done' || !e.sets.length) continue
      const same = out.find((o) => comparable(o.e, e))
      if (same) same.e = { ...same.e, sets: [...same.e.sets, ...e.sets] }
      else out.push({ s, e })
    }
    return out
  }), [sessions, id])
  const [metric, setMetric] = useState<'top' | 'reps' | null>(null)
  const [variant, setVariant] = useState<string | null>(null)
  if (!sessions) return null
  if (!rows.length) return <><Top title="Evolutie" backTo="/historiek" /><Note>Deze oefening staat nog niet in je historiek.</Note></>
  const variants = [...new Set(rows.map((r) => r.e.variant))]
  const v = variant ?? rows[0].e.variant
  const mine = rows.filter((r) => r.e.variant === v)
  const cur = mine[0].e
  // Enkel dezelfde variant met dezelfde eenheid is vergelijkbaar
  const same = mine.filter((r) => comparable(r.e, cur))
  // Zonder extra gewicht zegt het topgewicht niets: toon dan de herhalingen
  const m = metric ?? (cur.load === 'body' && !same.some((r) => isWeighted(r.e)) ? 'reps' : 'top')
  const pts = [...same].reverse().map(({ s, e }) => ({ id: s.id, date: localDate(new Date(s.startedAt)), value: m === 'top' ? topSet(e)?.weightKg ?? 0 : e.sets.reduce((n, x) => n + (x.reps ?? 0), 0) }))
  const word = unitLabel(cur.unit)
  return (
    <>
      <Top title={cur.name} backTo="/historiek" />
      {variants.length > 1 && <section className="card"><h2>Variant</h2><div className="chips">{variants.map((x) => <button key={x} aria-pressed={x === v} onClick={() => setVariant(x)}>{x || 'Gewone uitvoering'}</button>)}</div></section>}
      <section className="card"><Seg label="Waarde" value={m} onChange={setMetric} options={[['top', cur.load === 'body' ? 'Extra gewicht' : 'Topgewicht'], ['reps', `Totaal ${word}`]]} />
        <LineChart key={m + v} points={pts} unit={m === 'top' ? 'kg' : word} diffUnit={m === 'top' ? 'kg' : ''} digits={m === 'top' ? 1 : 0} label={cur.name} />
        {same.length < mine.length && <p className="sub">{plural(mine.length - same.length, 'oudere registratie heeft', 'oudere registraties hebben')} een andere eenheid en {mine.length - same.length === 1 ? 'staat' : 'staan'} niet in de grafiek.</p>}</section>
      <div className="card flush list">{mine.map(({ s, e }) => (
        <a key={s.id + e.id} className="item" href={`#/historiek/${s.id}`}><span className="grow"><strong>{fmtDate(s.startedAt)}</strong><span className="sub tnum">{e.sets.map((x) => fmtSet(x, e)).join('  |  ')}</span></span><span className="sub">{s.title}</span><Icon n="chev" size={18} className="chev" /></a>
      ))}</div>
    </>
  )
}
