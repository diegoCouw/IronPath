import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { db } from '../db/db'
import { alternatives, guide, guideText, progressTip } from '../data/coach'
import { activeChecklist, addChecklistItem, addToSession, closeSession, swapInSession, updateSession } from '../db/repo'
import type { CardioEntry, CardioType, ChecklistItem, ComplaintEntry, Exercise, Session, SessionExercise, WorkoutSet } from '../db/types'
import { position, willAdvance } from '../lib/plans'
import { back, go } from '../lib/router'
import { CARDIO_LABEL, compare, durationMs, endTime, findPrevious, findProblems, fmtSet, fullName, hasWork, isAssisted, isWeighted, loadLabel, newSet, sessionTitle, setCount, setProblem, topSet, unitLabel, validReps, validWeight, type Comparison, type Previous } from '../lib/session'
import { useExercises, usePastWith } from '../lib/store'
import { fmtDate, fmtDuration, fmtTime, nowIso, num, parseNum, plural, signed, uid } from '../lib/util'
import { ArtThumb } from '../ui/Art'
import { Barbell, type PlateState } from '../ui/Barbell'
import { Err, Note, NumInput, Seg, Stepper, Top } from '../ui/bits'
import { ExercisePicker } from '../ui/ExercisePicker'
import { confirmDialog, Sheet, toast } from '../ui/feedback'
import { Icon } from '../ui/Icon'
import { ExerciseInfoById } from './ExerciseInfo'
import { discardSession } from './Training'

const useSession = (id: string) => useLiveQuery(async () => (await db.sessions.get(id)) ?? null, [id])
const Gone = () => <><Top title="Training" backTo="/training" /><Note tone="warn">Deze training bestaat niet meer.</Note></>

export const plateOf = (e: SessionExercise): PlateState => (e.status === 'open' && e.sets.length ? 'busy' : e.status)
export const cardioText = (c: CardioEntry) => [`${num(c.minutes)} min`, c.distanceKm !== null && `${num(c.distanceKm, 2)} km`, c.pace].filter(Boolean).join(', ')
const homeOf = (s: Session) => (s.endedAt ? `/historiek/${s.id}` : `/sessie/${s.id}`)

/* ---------- notities ---------- */
export function NotesEditor({ s }: { s: Session }) {
  const [text, setText] = useState('')
  const [edit, setEdit] = useState<string | null>(null)
  // Vergeten op "bewaren" te tikken? Bij het verlaten van het scherm wordt de tekst alsnog bewaard.
  const store = (t: string, noteId: string | null) => updateSession(s.id, (x) => ({ ...x, notes: noteId ? x.notes.map((n) => (n.id === noteId ? { ...n, text: t } : n)) : [...x.notes, { id: uid(), text: t, createdAt: nowIso() }] }))
  const pending = useRef({ text: '', edit: null as string | null })
  useEffect(() => { pending.current = { text, edit } }, [text, edit])
  useEffect(() => () => { const p = pending.current; if (p.text.trim()) void store(p.text.trim(), p.edit) }, [])
  const save = async () => {
    const t = text.trim()
    if (!t) return
    setText('') // meteen leeg, zodat dubbel tikken niet twee keer bewaart
    setEdit(null)
    await store(t, edit)
    toast('Notitie bewaard')
  }
  return (
    <section className="card">
      <h2>Notities</h2>
      {s.notes.length > 0 && <ul className="stack tight">{s.notes.map((n) => (
        <li key={n.id} className="row"><p className="grow" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{n.text}</p>
          <button className="icon-btn" aria-label="Notitie aanpassen" onClick={() => { setEdit(n.id); setText(n.text) }}><Icon n="edit" size={20} /></button>
          <button className="icon-btn" aria-label="Notitie verwijderen" onClick={() => updateSession(s.id, (x) => ({ ...x, notes: x.notes.filter((y) => y.id !== n.id) }))}><Icon n="trash" size={20} /></button></li>
      ))}</ul>}
      <textarea className="input" aria-label="Notitie" placeholder="Bijvoorbeeld: weinig energie, gym was druk" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn soft" disabled={!text.trim()} onClick={save}>{edit ? 'Notitie aanpassen' : 'Notitie bewaren'}</button>
    </section>
  )
}

/* ---------- cardio ---------- */
export function CardioList({ s }: { s: Session }) {
  return (
    <section className="card">
      <div className="between"><h2>Cardio</h2><span className="sub">optioneel</span></div>
      {s.cardio.length > 0 && <div className="list">{s.cardio.map((c) => (
        <a key={c.id} className="item" style={{ padding: '10px 0' }} href={`#/sessie/${s.id}/cardio/${c.id}`}><Icon n={c.type} size={28} /><span className="grow"><strong>{CARDIO_LABEL[c.type]}</strong><span className="sub tnum">{cardioText(c)}</span>{c.note && <span className="sub">{c.note}</span>}</span><Icon n="chev" size={18} className="chev" /></a>
      ))}</div>}
      <a className="btn soft" href={`#/sessie/${s.id}/cardio/nieuw`}><Icon n="plus" size={20} />Cardio toevoegen</a>
    </section>
  )
}

export function CardioForm({ id, cid }: { id: string; cid: string }) {
  const s = useSession(id)
  if (s === undefined) return null
  if (!s) return <Gone />
  const cur = s.cardio.find((c) => c.id === cid)
  if (cid !== 'nieuw' && !cur) return <><Top title="Cardio" backTo={homeOf(s)} /><Note tone="warn">Deze cardiosessie bestaat niet meer.</Note></>
  return <CardioFields s={s} cur={cur} />
}
function CardioFields({ s, cur }: { s: Session; cur?: CardioEntry }) {
  const [type, setType] = useState<CardioType>(cur?.type ?? 'bike')
  const str = (n?: number | null) => (n == null ? '' : String(n).replace('.', ','))
  const [min, setMin] = useState(str(cur?.minutes))
  const [km, setKm] = useState(str(cur?.distanceKm))
  const [pace, setPace] = useState(cur?.pace ?? '')
  const [note, setNote] = useState(cur?.note ?? '')
  const [errs, setErrs] = useState<{ min?: string; km?: string }>({})
  const [newId] = useState(uid)
  const m = parseNum(min)
  const d = parseNum(km)
  const suggestion = m && d && m > 0 && d > 0
    ? type === 'bike' ? `${num(d / (m / 60))} km/u` : (() => { const p = Math.round((m * 60) / (type === 'row' ? d * 2 : d)); return `${Math.floor(p / 60)}:${String(p % 60).padStart(2, '0')} ${type === 'row' ? '/500 m' : '/km'}` })()
    : ''
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const e = {
      min: !m || Number.isNaN(m) || m > 1440 ? 'Vul de duur in minuten in.' : undefined,
      km: d !== null && (Number.isNaN(d) || d <= 0 || d > 1000) ? 'Vul een geldige afstand in, of laat dit leeg.' : undefined,
    }
    setErrs(e)
    if (e.min || e.km) return
    const c: CardioEntry = { id: cur?.id ?? newId, type, minutes: m!, distanceKm: d, pace: pace.trim() || suggestion, note: note.trim() }
    await updateSession(s.id, (x) => ({ ...x, cardio: x.cardio.some((y) => y.id === c.id) ? x.cardio.map((y) => (y.id === c.id ? c : y)) : [...x.cardio, c] }))
    toast('Cardio bewaard')
    back(homeOf(s))
  }
  const remove = async () => {
    if (!(await confirmDialog({ title: 'Cardio verwijderen?', body: `${CARDIO_LABEL[cur!.type]}, ${cardioText(cur!)}`, ok: 'Verwijderen', danger: true }))) return
    await updateSession(s.id, (x) => ({ ...x, cardio: x.cardio.filter((y) => y.id !== cur!.id) }))
    back(homeOf(s))
  }
  return (
    <>
      <Top title={cur ? 'Cardio aanpassen' : 'Cardio toevoegen'} backTo={homeOf(s)}>{cur && <button className="icon-btn on-bg" aria-label="Cardio verwijderen" onClick={remove}><Icon n="trash" /></button>}</Top>
      <form id="cform" className="card" style={{ gap: 18 }} onSubmit={submit} noValidate>
        <Seg label="Soort cardio" value={type} onChange={setType} options={[['bike', 'Fietsen'], ['run', 'Lopen'], ['row', 'Roeien']]} />
        <NumInput label="Duur" unit="min" value={min} onChange={setMin} error={errs.min} />
        <NumInput label="Afstand" hint="optioneel" unit="km" value={km} onChange={setKm} error={errs.km} />
        <div className="field"><label htmlFor="c-pace">Snelheid of tempo <small>optioneel</small></label><input id="c-pace" className="input" value={pace} maxLength={40} placeholder={suggestion || (type === 'bike' ? 'bv. 28 km/u' : 'bv. 5:30 /km')} onChange={(e) => setPace(e.target.value)} />
          {suggestion && !pace && <small>Leeg laten? Dan vult de app {suggestion} in.</small>}</div>
        <div className="field"><label htmlFor="c-note">Notitie <small>optioneel</small></label><textarea id="c-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      </form>
      <div className="dock"><div><button className="btn big" form="cform">Cardio bewaren</button></div></div>
    </>
  )
}

/* ---------- sessie: tegelmenu ---------- */
function Elapsed({ s }: { s: Session }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 20000); return () => clearInterval(t) }, [])
  return <>{fmtDuration(durationMs(s))}</>
}

export function SessionPage({ id }: { id: string }) {
  const s = useSession(id)
  const [info, setInfo] = useState<SessionExercise | null>(null)
  const [problems, setProblems] = useState(false)
  const [pick, setPick] = useState(false)
  const all = useExercises()
  useEffect(() => { if (s?.endedAt) go(`/historiek/${s.id}`, true) }, [s])
  if (s === undefined) return null
  if (!s) return <Gone />
  if (s.endedAt) return null
  const done = s.exercises.filter((e) => e.status === 'done').length
  const list = findProblems(s)
  const state = (e: SessionExercise) => {
    const n = plural(e.sets.length, 'set', 'sets')
    if (e.status === 'done') { const t = topSet(e); return <><Icon n="check" size={16} />{n}{t && `, top ${fmtSet({ id: '', ...t }, e)}`}</> }
    if (e.sets.length) return <>Bezig, {n}</>
    return e.status === 'skipped' ? <><Icon n="skip" size={16} />Overgeslagen</> : <>Nog te doen</>
  }
  return (
    <div className="stack" data-cat={s.category} style={{ gap: 16 }}>
      <Top title={sessionTitle(s)} backTo="/training"><button className="icon-btn on-bg" aria-label="Training weggooien" onClick={async () => { if (await discardSession(s)) go('/training', true) }}><Icon n="trash" /></button></Top>
      <div className="card" style={{ gap: 8 }}>
        <Barbell plates={s.exercises.map(plateOf)} label={`${done} van ${s.exercises.length} oefeningen voltooid`} />
        <div className="between"><strong>{done} van {s.exercises.length} voltooid</strong><span className="sub">Gestart om {fmtTime(s.startedAt)}, <Elapsed s={s} /></span></div>
      </div>
      <div className="tiles">{s.exercises.map((e) => (
        <div key={e.id} className={`tile ${plateOf(e)}`}>
          <a className="open" href={`#/sessie/${s.id}/oefening/${e.id}`}>
            <span className="pic"><ArtThumb art={e.art} id={e.exerciseId} crop /></span><span className="name">{e.name}{e.variant && <span className="sub" style={{ display: 'block', fontWeight: 460 }}>{e.variant}</span>}</span><span className="state tnum">{state(e)}</span></a>
          {e.status === 'done' && <span className="badge"><Icon n="check" size={22} /><span className="vh">Voltooid</span></span>}
          <button className="icon-btn info" aria-label={`Info over ${e.name}`} onClick={() => setInfo(e)}><Icon n="info" /></button>
        </div>
      ))}</div>
      <button className="btn soft" style={{ background: 'var(--surface)' }} onClick={() => setPick(true)}><Icon n="plus" size={20} />Oefening toevoegen</button>
      <CardioList s={s} />
      <NotesEditor s={s} />
      <div className="dock"><div><button className="btn cat big" onClick={() => (list.length ? setProblems(true) : go(`/sessie/${s.id}/afronden`))}><Icon n="flag" size={22} />Training afronden</button></div></div>
      {info && <ExerciseInfoById id={info.exerciseId} fallback={info} onClose={() => setInfo(null)} />}
      {pick && all && <ExercisePicker all={all} items={s.exercises} own={false} onClose={() => setPick(false)} onDone={async (ids) => { setPick(false); await addToSession(s.id, ids); toast(ids.length > 1 ? 'Oefeningen toegevoegd' : 'Oefening toegevoegd') }} />}
      {problems && list.length > 0 && <ProblemSheet s={s} onClose={() => setProblems(false)} />}
    </div>
  )
}

function ProblemSheet({ s, onClose }: { s: Session; onClose: () => void }) {
  return (
    <Sheet title="Er zijn onvolledige sets" onClose={onClose}>
      <p>Vul deze sets aan of verwijder ze. Daarna kan je de training afronden.</p>
      {findProblems(s).map((p) => (
        <div key={p.exercise.sets[p.index].id} className="note warn"><Icon n="warn" size={22} /><div>
          <p><strong>{p.exercise.name}, set {p.index + 1}</strong><br />{p.text[0].toUpperCase() + p.text.slice(1)}.</p>
          <div className="btns"><button className="btn soft small" onClick={() => updateSession(s.id, (x) => ({ ...x, exercises: x.exercises.map((e) => (e.id === p.exercise.id ? { ...e, sets: e.sets.filter((_, i) => i !== p.index) } : e)) }))}>Set verwijderen</button>
            <a className="btn small" href={`#/sessie/${s.id}/oefening/${p.exercise.id}`}>Aanvullen</a></div></div></div>
      ))}
    </Sheet>
  )
}

/* ---------- oefening registreren ---------- */
interface Draft { id: string; w: string; r: string }
const toText = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))
const fromDraft = (d: Draft): WorkoutSet => {
  const w = parseNum(d.w)
  const r = parseNum(d.r)
  return { id: d.id, weightKg: w === null || Number.isNaN(w) ? null : w, reps: r === null || Number.isNaN(r) ? null : r }
}

export function ComparisonView({ c, e, prev }: { c: Comparison | null; e: SessionExercise; prev: Previous }) {
  const a = topSet(prev.exercise)
  const b = topSet(e)
  const up = isAssisted(e) ? -1 : 1
  const word = unitLabel(e.unit)
  const total = (x: SessionExercise) => x.sets.reduce((n, s) => n + (s.reps ?? 0), 0)
  const cell = (d: number, digits = 0, k = 1) => <span className={`delta ${d * k > 0 ? 'good' : ''}`}><b>{signed(d, digits)}</b></span>
  return (
    <div className="stack tight">
      <table className="cmp"><thead><tr><th><span className="vh">Waarde</span></th><th className="r">Vorige keer</th><th className="r">Deze keer</th><th className="r">Verschil</th></tr></thead><tbody>
        <tr><td>Topset</td><td className="r">{a ? fmtSet({ id: '', ...a }, e) : '–'}</td><td className="r">{b ? fmtSet({ id: '', ...b }, e) : '–'}</td><td className="r">{c ? <>{cell(c.topDiff, 2, up)} kg</> : '–'}</td></tr>
        <tr><td>Totaal {word}</td><td className="r">{total(prev.exercise)}</td><td className="r">{total(e)}</td><td className="r">{c ? cell(c.repsDiff) : '–'}</td></tr>
        <tr><td>Sets</td><td className="r">{prev.exercise.sets.length}</td><td className="r">{e.sets.length}</td><td className="r">{c ? cell(c.setsDiff) : '–'}</td></tr>
      </tbody></table>
      {c && c.highlights.length > 0 && <Note tone="good" icon="up"><p>{c.highlights.join('. ')}.</p></Note>}
    </div>
  )
}

export function ExerciseLog({ id, ex }: { id: string; ex: string }) {
  const s = useSession(id)
  const e = s?.exercises.find((x) => x.id === ex)
  const past = usePastWith(e?.exerciseId)
  const all = useExercises()
  if (s === undefined) return null
  if (!s || !e) return <Gone />
  if (!past || !all) return null
  return <LogForm key={e.exerciseId} s={s} e={e} sessions={past} all={all} />
}

function LogForm({ s, e, sessions, all }: { s: Session; e: SessionExercise; sessions: Session[]; all: Exercise[] }) {
  const live = !s.endedAt
  const library = all.find((x) => x.id === e.exerciseId)
  const [swap, setSwap] = useState(false)
  const [picked, setPicked] = useState({ id: e.variantId, name: e.variant })
  const v = { variantId: picked.id, variant: picked.name }
  const prev = findPrevious(sessions, { ...e, ...v }, s.startedAt, s)
  const [weighted, setWeighted] = useState(() => isWeighted(e) || (!e.sets.length && !!prev && isWeighted(prev.exercise)))
  const [sets, setSets] = useState<Draft[]>(() => e.sets.map((x) => ({ id: x.id, w: toText(x.weightKg), r: toText(x.reps) })))
  const [note, setNote] = useState(e.note)
  const [show, setShow] = useState(false)
  const [info, setInfo] = useState(false)
  const listEnd = useRef<HTMLButtonElement>(null)
  const parsed = sets.map(fromDraft)
  const problems = parsed.map((x) => setProblem(x, e.unit))
  const home = homeOf(s)

  // Tijdens een lopende training wordt elke wijziging meteen bewaard: niets gaat verloren als iOS de app sluit.
  const write = (drafts: Draft[], nv = v) => { if (live) void updateSession(s.id, (x) => ({ ...x, exercises: x.exercises.map((y) => (y.id === e.id ? { ...y, sets: drafts.map(fromDraft), ...nv, status: 'open' } : y)) })) }
  const change = (next: Draft[]) => { setSets(next); write(next) }
  // Eén tik voor "nog eens hetzelfde": de vorige set, of bij de eerste set die van de vorige keer
  const last = parsed[parsed.length - 1]
  const same = last ? (setProblem(last, e.unit) ? null : last) : prev?.exercise.sets[0] ?? null
  const scrollDown = () => requestAnimationFrame(() => listEnd.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  const repeat = () => { if (!same) return; change([...sets, { id: uid(), w: toText(same.weightKg), r: toText(same.reps) }]); setShow(false); scrollDown() }
  const add = () => {
    const before = prev?.exercise.sets[sets.length]
    const base = newSet({ id: '', weightKg: bw ? 0 : last?.weightKg ?? before?.weightKg ?? (e.load === 'body' ? 0 : null), reps: null })
    change([...sets, { id: base.id, w: toText(base.weightKg), r: '' }])
    setShow(false)
    scrollDown()
  }
  const pickVariant = (id: string | null, name: string) => {
    setPicked({ id, name })
    if (live) void updateSession(s.id, (x) => ({ ...x, exercises: x.exercises.map((y) => (y.id === e.id ? { ...y, variantId: id, variant: name, status: y.sets.length ? 'open' : y.status } : y)) }))
  }
  const pickWeighted = (w: boolean) => { setWeighted(w); if (!w) change(sets.map((x) => ({ ...x, w: '0' }))) }
  const finish = async () => {
    if (problems.some(Boolean)) { setShow(true); return }
    if (!sets.length) { setShow(true); return }
    await updateSession(s.id, (x) => ({ ...x, exercises: x.exercises.map((y) => (y.id === e.id ? { ...y, sets: parsed, ...v, note: note.trim(), status: 'done' } : y)) }))
    toast(`${e.name} bewaard`)
    back(home)
  }
  const skip = async () => {
    await updateSession(s.id, (x) => ({ ...x, exercises: x.exercises.map((y) => (y.id === e.id ? { ...y, sets: [], note: note.trim(), status: 'skipped' } : y)) }))
    back(home)
  }
  const cur: SessionExercise = { ...e, ...v, sets: parsed }
  const bw = e.load === 'body' && !weighted
  const known = library?.variants ?? []
  // Een intussen verwijderde variant blijft kiesbaar bij de training waar ze gebruikt werd
  const variants = e.variantId && !known.some((x) => x.id === e.variantId) ? [...known, { id: e.variantId, name: e.variant }] : known
  const cmp = prev && sets.length ? compare(cur, prev.exercise) : null
  const unit = unitLabel(e.unit)
  const g = library ? guide(library) : null
  const tip = live && g && prev && !sets.length ? progressTip(prev.exercise, g, e.load, isAssisted(e)) : null
  // Een oude training aanpassen wordt pas bewaard met de knop: waarschuw als je zonder bewaren weggaat
  const dirty = !live && (note !== e.note || picked.id !== e.variantId || JSON.stringify(parsed) !== JSON.stringify(e.sets))
  const leave = async () => { if (!dirty || (await confirmDialog({ title: 'Wijzigingen weggooien?', body: 'Je hebt je aanpassingen nog niet bewaard.', ok: 'Weggooien', danger: true }))) back(home) }
  return (
    <div className="stack" data-cat={s.category} style={{ gap: 16 }}>
      <Top title={e.name} backTo={home} onBack={leave}><button className="icon-btn on-bg" aria-label="Info" onClick={() => setInfo(true)}><Icon n="info" /></button></Top>
      {variants.length > 0 && <section className="card" style={{ gap: 10 }}><h2 className="h3">Variant</h2><div className="chips" role="group" aria-label="Variant"><button type="button" aria-pressed={!picked.id} onClick={() => pickVariant(null, '')}>Gewoon</button>{variants.map((x) => <button key={x.id} type="button" aria-pressed={x.id === picked.id} onClick={() => pickVariant(x.id, x.name)}>{x.name}</button>)}</div></section>}
      {prev ? <section className="card" style={{ gap: 6 }}>
        <div className="between"><h2 className="h3">Vorige keer</h2><span className="sub">{fmtDate(prev.session.startedAt)}, {sessionTitle(prev.session)}</span></div>
        <p className="tnum" style={{ fontWeight: 620 }}>{prev.exercise.sets.map((x) => fmtSet(x, prev.exercise)).join('  |  ')}</p>
        {prev.exercise.note && <p className="sub">“{prev.exercise.note}”</p>}
      </section> : <p className="sub">Eerste keer dat je deze {picked.id ? 'variant' : 'oefening'} registreert. Volgende keer zie je hier je vorige sets.{g && ` Richtlijn: ${guideText(g)}.`}</p>}
      {tip && <Note tone="good" icon="up"><p>{tip}</p></Note>}
      <section className="card">
        {e.load === 'body' && <Seg label="Belasting" value={weighted ? 1 : 0} onChange={(v) => pickWeighted(v === 1)} options={[[0, library?.equipment.includes('band') ? 'Zonder kg' : 'Lichaamsgewicht'], [1, library?.equipment.includes('band') ? 'Met kg' : 'Extra gewicht']]} />}
        <div className={`sets ${bw ? 'bw' : ''}`}>
          {sets.length > 0 && <div className="set-head"><span>Set</span>{!bw && <span>{loadLabel(e.load)}</span>}<span>{unit}</span><span /></div>}
          {sets.map((d, i) => {
            const p = prev?.exercise.sets[i]
            const bad = show && problems[i]
            return (
              <div key={d.id} className="stack tight">
                <div className="set-row"><b>{i + 1}</b>
                  {!bw && <Stepper label={`Set ${i + 1} gewicht`} text={d.w} step={e.load === 'perHand' ? 1 : 2.5} placeholder={toText(p?.weightKg ?? null)} bad={!!bad && !validWeight(fromDraft(d).weightKg)}
                    onText={(w) => change(sets.map((x) => (x.id === d.id ? { ...x, w } : x)))} />}
                  <Stepper integer label={`Set ${i + 1} ${unit}`} text={d.r} step={e.unit === 'seconds' ? 5 : 1} placeholder={toText(p?.reps ?? null)} bad={!!bad && !validReps(fromDraft(d).reps)}
                    onText={(r) => change(sets.map((x) => (x.id === d.id ? { ...x, r } : x)))} />
                  <button className="icon-btn" aria-label={`Set ${i + 1} verwijderen`} onClick={() => change(sets.filter((x) => x.id !== d.id))}><Icon n="trash" size={21} /></button></div>
                {bad && <Err>Set {i + 1}: {problems[i]}.</Err>}
              </div>
            )
          })}
          {same && <button className="btn soft repeat-set" onClick={repeat}><Icon n="repeat" size={20} />{last ? `Zelfde als set ${sets.length}` : 'Zoals vorige keer'}: {fmtSet(same, e)}</button>}
          <button ref={listEnd} className="add-set" onClick={add}><Icon n="plus" />Set toevoegen</button>
          {show && !sets.length && <Err>Voeg minstens één set toe, of sla de oefening over.</Err>}
        </div>
      </section>
      {live && !sets.length && <button className="btn soft" style={{ background: 'var(--surface)' }} onClick={() => setSwap(true)}><Icon n="swap" size={20} />Andere oefening kiezen</button>}
      {prev && cmp && <section className="card"><h2 className="h3">Vergelijking</h2><ComparisonView c={cmp} e={cur} prev={prev} /></section>}
      <div className="field"><label htmlFor="x-note">Notitie bij deze oefening <small>optioneel</small></label><textarea id="x-note" className="input" value={note} onChange={(ev) => { setNote(ev.target.value); if (live) void updateSession(s.id, (x) => ({ ...x, exercises: x.exercises.map((y) => (y.id === e.id ? { ...y, note: ev.target.value } : y)) })) }} /></div>
      <div className="dock"><div>
        {!sets.length && <button className="btn line big" onClick={skip}>Overslaan</button>}
        <button className="btn cat big" onClick={finish}><Icon n="check" size={26} />{live ? 'Oefening klaar' : 'Wijzigingen bewaren'}</button></div></div>
      {info && <ExerciseInfoById id={e.exerciseId} fallback={e} onClose={() => setInfo(false)} />}
      {swap && <ExercisePicker all={all} items={s.exercises} own={false} replace={e.name} suggest={library ? alternatives(library, all) : []} onClose={() => setSwap(false)} onDone={async ([x]) => { setSwap(false); await swapInSession(s.id, e.id, x); toast('Oefening vervangen voor deze training') }} />}
    </div>
  )
}

/* ---------- afronden ---------- */
export function SessionSummary({ s }: { s: Session }) {
  const done = s.exercises.filter((e) => e.sets.length)
  const skipped = s.exercises.filter((e) => !e.sets.length)
  const reps = done.flatMap((e) => (e.unit === 'reps' ? e.sets : [])).reduce((n, x) => n + (x.reps ?? 0), 0)
  return (
    <>
      <div className="stats"><div className="stat"><span className="lbl">Duur</span><span className="val" style={{ fontSize: '1.35rem' }}>{fmtDuration(durationMs(s))}</span></div>
        <div className="stat"><span className="lbl">Oefeningen</span><span className="val">{done.length}<small>van {s.exercises.length}</small></span></div>
        <div className="stat"><span className="lbl">Sets</span><span className="val">{setCount(s)}</span></div>
        <div className="stat"><span className="lbl">Herhalingen</span><span className="val">{num(reps, 0)}</span></div></div>
      {done.length > 0 && <section className="card"><h2>Uitgevoerd</h2><table><tbody>{done.map((e) => (
        <tr key={e.id}><td><strong>{fullName(e)}</strong>{e.note && <><br /><span className="sub">{e.note}</span></>}</td><td className="r">{e.sets.map((x) => <div key={x.id}>{fmtSet(x, e)}</div>)}</td></tr>))}</tbody></table></section>}
      {skipped.length > 0 && <section className="card"><h2>Overgeslagen</h2><p className="sub">{skipped.map((e) => e.name).join(', ')}</p></section>}
      {s.cardio.length > 0 && <section className="card"><h2>Cardio</h2><table><tbody>{s.cardio.map((c) => <tr key={c.id}><td><strong>{CARDIO_LABEL[c.type]}</strong>{c.note && <><br /><span className="sub">{c.note}</span></>}</td><td className="r">{cardioText(c)}</td></tr>)}</tbody></table></section>}
    </>
  )
}

export function FinishPage({ id }: { id: string }) {
  const s = useSession(id)
  const plan = useLiveQuery(async () => (s?.plan ? (await db.plans.get(s.plan.planId)) ?? null : null), [s?.plan?.planId])
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (s && !busy) { if (s.endedAt) go(`/historiek/${s.id}`, true); else if (findProblems(s).length) go(`/sessie/${s.id}`, true) } }, [s, busy])
  if (s === undefined) return null
  if (!s) return <Gone />
  const empty = !hasWork(s)
  const counts = willAdvance(plan, s)
  const end = s.endedAt ?? endTime(s)
  const forgot = !s.endedAt && Date.parse(end) < Date.now() - 60000
  const finish = async (outcome: 'completed' | 'aborted') => {
    if (outcome === 'aborted' && !(await confirmDialog({ title: 'Bewaren als afgebroken?', body: `Wat je registreerde, blijft in je historiek.${counts ? ` ${s.title} blijft de volgende training in ${plan!.name}.` : ''}`, ok: 'Bewaren als afgebroken' }))) return
    setBusy(true)
    await closeSession(s.id, outcome)
    go(`/sessie/${s.id}/klachten`, true)
  }
  return (
    <div className="stack" data-cat={s.category} style={{ gap: 16 }}>
      <Top title={`${sessionTitle(s)} afronden`} backTo={`/sessie/${s.id}`} />
      {forgot && <Note><p>Je laatste registratie was om {fmtTime(end)}. IronPath bewaart dat als einduur.</p></Note>}
      <SessionSummary s={{ ...s, endedAt: end }} />
      {!s.endedAt && <NotesEditor s={s} />}
      <section className="card"><h2>Afgerond of afgebroken?</h2>
        <p className="sub">{empty ? 'Je registreerde nog geen sets of cardio. Daarom kan je deze training enkel als afgebroken bewaren.' : `Afronden kan ook als je oefeningen oversloeg.${counts ? ` Daarmee schuift ${plan!.name} door, nu ${position(plan!)} van ${plan!.items.length}.` : ''} Moest je stoppen en wil je deze training later overdoen, bewaar ze dan als afgebroken.`}</p>
        <button className="btn soft" disabled={busy} onClick={() => finish('aborted')}>Bewaren als afgebroken</button></section>
      <div className="dock"><div><button className="btn line big" onClick={() => back(`/sessie/${s.id}`)}>Terug</button><button className="btn cat big" disabled={busy || empty} onClick={() => finish('completed')}><Icon n="check" size={24} />Afronden</button></div></div>
    </div>
  )
}

/* ---------- klachtenchecklist ---------- */
export function ComplaintsPage({ id }: { id: string }) {
  const s = useSession(id)
  const items = useLiveQuery(activeChecklist)
  if (s === undefined || !items) return null
  if (!s) return <Gone />
  return <ComplaintsForm s={s} items={items} />
}

function ComplaintsForm({ s, items }: { s: Session; items: ChecklistItem[] }) {
  const [on, setOn] = useState(() => new Set(s.complaints?.filter((c) => c.checked).map((c) => c.itemId)))
  const [other, setOther] = useState(false)
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  // Items die intussen uit Instellingen verwijderd zijn maar bij deze training aangeduid waren, blijven zichtbaar.
  const old = (s.complaints ?? []).filter((c) => c.checked && !items.some((i) => i.id === c.itemId))
  const all = [...items.map((i) => ({ id: i.id, group: i.group, label: i.label })), ...old.map((c) => ({ id: c.itemId, group: c.group, label: c.label }))]
  const groups = [...new Set(all.map((i) => i.group))]
  const toggle = (k: string) => { const n = new Set(on); if (n.has(k)) n.delete(k); else n.add(k); setOn(n) }
  const save = async () => {
    const chosen = new Set(on)
    let list = all
    if (other) {
      if (!text.trim()) { setErr('Beschrijf je klacht, of vink “Andere klacht” uit.'); return }
      const item = await addChecklistItem(text)
      chosen.add(item.id)
      if (!list.some((x) => x.id === item.id)) list = [...list, { id: item.id, group: item.group, label: item.label }]
    }
    const complaints: ComplaintEntry[] = list.map((i) => ({ itemId: i.id, group: i.group, label: i.label, checked: chosen.has(i.id) }))
    await updateSession(s.id, (x) => ({ ...x, complaints }))
    toast('Training bewaard')
    go(`/historiek/${s.id}`, true)
  }
  const n = on.size + (other ? 1 : 0)
  return (
    <>
      <Top title="Had je ergens last van?" />
      <p className="sub">Duid alles aan wat je tijdens {sessionTitle(s)} voelde. Geen klachten? Dan kan je meteen bewaren.</p>
      {groups.map((g) => (
        <fieldset key={g} className="card" style={{ border: 0, minWidth: 0 }}><h3>{g}</h3>
          <div className="checks">{all.filter((i) => i.group === g).map((i) => <label key={i.id} className="check"><input type="checkbox" checked={on.has(i.id)} onChange={() => toggle(i.id)} /><i><Icon n="check" size={18} /></i><span>{i.label}</span></label>)}</div></fieldset>
      ))}
      <div className="card"><div className="checks" style={{ gridTemplateColumns: '1fr' }}><label className="check"><input type="checkbox" checked={other} onChange={() => { setOther(!other); setErr('') }} /><i><Icon n="check" size={18} /></i><span>Andere klacht</span></label></div>
        {other && <div className="field"><label htmlFor="k-text">Beschrijving</label><input id="k-text" className="input" autoFocus maxLength={80} value={text} aria-invalid={!!err} onChange={(e) => { setText(e.target.value); setErr('') }} /><small>Dit wordt bewaard als nieuw item in je checklist.</small><Err>{err}</Err></div>}</div>
      <div className="dock"><div><button className="btn big" onClick={save}>{n ? `Bewaren met ${plural(n, 'klacht', 'klachten')}` : 'Bewaren zonder klachten'}</button></div></div>
    </>
  )
}
