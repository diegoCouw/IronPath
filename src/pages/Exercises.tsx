import { useState } from 'react'
import { SCENES } from '../art/scenes'
import { MUSCLES } from '../data/exercises'
import { deleteExercise, resetProgram, saveExercise, setProgramExercises, cleanName } from '../db/repo'
import type { Exercise, LoadType, RepUnit } from '../db/types'
import { back, go } from '../lib/router'
import { sessionTitle } from '../lib/session'
import { useExercises, usePrograms } from '../lib/store'
import { uid } from '../lib/util'
import { ArtThumb } from '../ui/Art'
import { Err, Note, Seg, Top } from '../ui/bits'
import { confirmDialog, Sheet, toast } from '../ui/feedback'
import { Icon } from '../ui/Icon'
import { ExerciseInfo } from './ExerciseInfo'

function useFilter(all: Exercise[]) {
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState('')
  const list = all.filter((e) => !e.deletedAt && (!muscle || e.muscle === muscle) && e.name.toLowerCase().includes(q.trim().toLowerCase()))
  const ui = <div className="btns" style={{ gridTemplateColumns: '1fr 1fr' }}>
    <input className="input" type="search" aria-label="Zoek een oefening" placeholder="Zoeken" value={q} onChange={(e) => setQ(e.target.value)} />
    <select className="input" aria-label="Spiergroep" value={muscle} onChange={(e) => setMuscle(e.target.value)}><option value="">Alle spieren</option>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</select></div>
  return { list, ui }
}

export function ExerciseLibrary() {
  const all = useExercises() ?? []
  const { list, ui } = useFilter(all)
  const [info, setInfo] = useState<Exercise | null>(null)
  return (
    <>
      <Top title="Oefeningen" backTo="/training"><a className="btn small" href="#/oefeningen/nieuw"><Icon n="plus" size={20} />Nieuw</a></Top>
      {ui}
      <div className="card flush list">{list.map((e) => (
        <div key={e.id} className="item" style={{ paddingRight: 6 }}><button className="thumb" style={{ border: 0, padding: 0 }} aria-label={`Info over ${e.name}`} onClick={() => setInfo(e)}><ArtThumb art={e.art} /></button>
          <span className="grow"><strong>{e.name}</strong><span className="sub">{e.muscle}</span></span><a className="icon-btn" aria-label={`${e.name} aanpassen`} href={`#/oefeningen/${e.id}`}><Icon n="edit" size={21} /></a></div>
      ))}</div>
      {!list.length && <p className="sub">Geen oefeningen gevonden.</p>}
      {info && <ExerciseInfo e={info} onClose={() => setInfo(null)} />}
    </>
  )
}

export function ExerciseEdit({ id }: { id: string }) {
  const all = useExercises()
  const programs = usePrograms()
  if (!all || !programs) return null
  const cur = all.find((e) => e.id === id && !e.deletedAt)
  if (id !== 'nieuw' && !cur) return <><Top title="Oefening" backTo="/oefeningen" /><Note tone="warn">Deze oefening bestaat niet meer.</Note></>
  return <EditForm cur={cur} all={all} usedIn={programs.filter((p) => p.exerciseIds.includes(id)).map(sessionTitle)} />
}

function EditForm({ cur, all, usedIn }: { cur?: Exercise; all: Exercise[]; usedIn: string[] }) {
  const [name, setName] = useState(cur?.name ?? '')
  const [muscle, setMuscle] = useState(cur?.muscle ?? 'Borst')
  const [description, setDescription] = useState(cur?.description ?? '')
  const [tips, setTips] = useState(cur?.tips.join('\n') ?? '')
  const [cautions, setCautions] = useState(cur?.cautions.join('\n') ?? '')
  const [steps, setSteps] = useState(cur?.steps.join('\n') ?? '')
  const [mistakes, setMistakes] = useState(cur?.mistakes.join('\n') ?? '')
  const [easier, setEasier] = useState(cur?.easier ?? '')
  const [harder, setHarder] = useState(cur?.harder ?? '')
  const [variants, setVariants] = useState(cur?.variants.join('\n') ?? '')
  const [load, setLoad] = useState<LoadType>(cur?.load ?? 'total')
  const [unit, setUnit] = useState<RepUnit>(cur?.unit ?? 'reps')
  const [art, setArt] = useState<string | null>(cur?.art ?? null)
  const [err, setErr] = useState('')
  const [pick, setPick] = useState(false)
  const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean)
  const area = (id: string, label: string, v: string, set: (s: string) => void, ph?: string) => <div className="field"><label htmlFor={id}>{label} <small>één per regel</small></label><textarea id={id} className="input" value={v} placeholder={ph} onChange={(e) => set(e.target.value)} /></div>
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const n = cleanName(name)
    if (!n) { setErr('Geef de oefening een naam.'); return }
    if (all.some((e) => !e.deletedAt && e.id !== cur?.id && e.name.toLowerCase() === n.toLowerCase())) { setErr('Er bestaat al een oefening met deze naam.'); return }
    await saveExercise({ id: cur?.id ?? uid(), name: n, muscle, secondary: cur?.secondary.filter((x) => x !== muscle) ?? [], description: description.trim(), tips: lines(tips), cautions: lines(cautions), steps: lines(steps), mistakes: lines(mistakes), easier: easier.trim(), harder: harder.trim(), variants: [...new Set(lines(variants))], art, load, unit, builtin: cur?.builtin ?? false, customized: true, deletedAt: null })
    toast('Oefening bewaard')
    back('/oefeningen')
  }
  const remove = async () => {
    const ok = await confirmDialog({ title: `${cur!.name} verwijderen?`, body: `${usedIn.length ? `De oefening verdwijnt ook uit ${usedIn.join(' en ')}. ` : ''}Je vorige trainingen blijven volledig bewaard.`, ok: 'Verwijderen', danger: true })
    if (!ok) return
    await deleteExercise(cur!.id)
    toast('Oefening verwijderd')
    back('/oefeningen')
  }
  return (
    <>
      <Top title={cur ? 'Oefening aanpassen' : 'Nieuwe oefening'} backTo="/oefeningen">{cur && <button className="icon-btn on-bg" aria-label="Oefening verwijderen" onClick={remove}><Icon n="trash" /></button>}</Top>
      <form id="eform" className="card" style={{ gap: 18 }} onSubmit={submit} noValidate>
        <div className="field"><label htmlFor="e-name">Naam</label><input id="e-name" className="input" value={name} maxLength={80} aria-invalid={!!err} onChange={(e) => { setName(e.target.value); setErr('') }} /><Err>{err}</Err></div>
        <div className="field"><label htmlFor="e-m">Spiergroep</label><select id="e-m" className="input" value={muscle} onChange={(e) => setMuscle(e.target.value)}>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</select></div>
        <div className="field"><span>Gewicht noteren als</span><Seg label="Gewicht noteren als" value={load} onChange={setLoad} options={[['total', 'Totaal'], ['perHand', 'Per hand'], ['body', 'Extra kg']]} /><small>“Extra kg” is voor oefeningen met je eigen lichaamsgewicht.</small></div>
        <div className="field"><span>Tellen in</span><Seg label="Tellen in" value={unit} onChange={setUnit} options={[['reps', 'Herhalingen'], ['seconds', 'Seconden']]} /></div>
        <div className="field"><span>Illustratie</span><div className="row"><span className="thumb" style={{ width: 104, height: 78 }}><ArtThumb art={art} /></span><button type="button" className="btn soft" onClick={() => setPick(true)}>Illustratie kiezen</button></div></div>
        <div className="field"><label htmlFor="e-d">Korte uitleg</label><textarea id="e-d" className="input" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
        {area('e-v', 'Varianten', variants, setVariants, 'Bv. diamond, incline')}
        {area('e-s', 'Stap voor stap', steps, setSteps)}
        <div className="field"><label htmlFor="e-t">Aandachtspunten <small>één per regel</small></label><textarea id="e-t" className="input" value={tips} onChange={(e) => setTips(e.target.value)} /></div>
        <div className="field"><label htmlFor="e-c">Let op <small>één per regel</small></label><textarea id="e-c" className="input" value={cautions} onChange={(e) => setCautions(e.target.value)} /></div>
        {area('e-f', 'Veelgemaakte fouten', mistakes, setMistakes)}
        <div className="field"><label htmlFor="e-e">Makkelijkere vorm</label><input id="e-e" className="input" value={easier} onChange={(e) => setEasier(e.target.value)} /></div>
        <div className="field"><label htmlFor="e-h">Moeilijkere vorm</label><input id="e-h" className="input" value={harder} onChange={(e) => setHarder(e.target.value)} /></div>
      </form>
      {cur && <p className="sub">Aanpassingen gelden vanaf je volgende training. Eerdere trainingen tonen de naam die de oefening toen had.</p>}
      <div className="dock"><div><button className="btn big" form="eform">Oefening bewaren</button></div></div>
      {pick && <Sheet title="Illustratie kiezen" onClose={() => setPick(false)}>
        <p className="sub">Kies de beweging die er het best op lijkt.</p>
        <button className="btn soft" onClick={() => { setArt(null); setPick(false) }}>Geen illustratie</button>
        <div className="tiles">{Object.keys(SCENES).map((k) => <button key={k} className="tile" style={{ border: 0, padding: 0 }} aria-label={all.find((e) => e.id === k)?.name ?? k} aria-pressed={art === k} onClick={() => { setArt(k); setPick(false) }}><span className="pic"><ArtThumb art={k} crop /></span></button>)}</div>
      </Sheet>}
    </>
  )
}

export function ProgramEdit({ id }: { id: string }) {
  const programs = usePrograms()
  const all = useExercises()
  const [pick, setPick] = useState<number | 'add' | null>(null)
  if (!programs || !all) return null
  const p = programs.find((x) => x.id === id)
  if (!p) return <Top title="Schema" backTo="/training" />
  const byId = new Map(all.map((e) => [e.id, e]))
  const ids = p.exerciseIds
  const save = (n: string[]) => setProgramExercises(p.id, n)
  const move = (i: number, d: number) => { const n = [...ids]; [n[i], n[i + d]] = [n[i + d], n[i]]; void save(n) }
  const title = sessionTitle(p)
  return (
    <div className="stack" data-cat={p.category} style={{ gap: 16 }}>
      <Top title={`${title} aanpassen`} backTo={`/training/${p.category}/${p.day}`} />
      <p className="sub">Wijzigingen gelden vanaf je volgende training. Je historiek verandert niet.</p>
      <div className="card flush list">{ids.map((x, i) => { const e = byId.get(x); return e && (
        <div key={x} className="item" style={{ flexWrap: 'wrap', gap: 6, paddingBlock: 12 }}><span className="thumb"><ArtThumb art={e.art} /></span><span className="grow" style={{ paddingLeft: 6 }}><strong>{e.name}</strong><span className="sub">{e.muscle}</span></span>
          <div className="row" style={{ width: '100%', justifyContent: 'flex-end', gap: 2 }}>
            <button className="btn soft small" style={{ marginRight: 'auto' }} onClick={() => setPick(i)}><Icon n="swap" size={19} />Vervangen</button>
            <button className="icon-btn" aria-label={`${e.name} omhoog`} disabled={i === 0} style={{ opacity: i === 0 ? 0.3 : 1 }} onClick={() => move(i, -1)}><Icon n="up" /></button>
            <button className="icon-btn" aria-label={`${e.name} omlaag`} disabled={i === ids.length - 1} style={{ opacity: i === ids.length - 1 ? 0.3 : 1 }} onClick={() => move(i, 1)}><Icon n="down" /></button>
            <button className="icon-btn" aria-label={`${e.name} uit schema halen`} onClick={async () => { if (await confirmDialog({ title: `${e.name} uit ${title} halen?`, body: 'De oefening blijft beschikbaar in je bibliotheek.', ok: 'Weghalen', danger: true })) void save(ids.filter((y) => y !== x)) }}><Icon n="trash" size={21} /></button></div></div>) })}</div>
      <button className="btn" onClick={() => setPick('add')}><Icon n="plus" size={20} />Oefening toevoegen</button>
      <button className="btn line" onClick={async () => { if (await confirmDialog({ title: 'Standaardschema terugzetten?', body: `${title} krijgt opnieuw de oefeningen die IronPath voorstelde.`, ok: 'Terugzetten' })) { await resetProgram(p.id); toast('Standaardschema teruggezet') } }}>Standaardschema terugzetten</button>
      {pick !== null && <Picker all={all.filter((e) => !ids.includes(e.id))} title={pick === 'add' ? 'Oefening toevoegen' : `${byId.get(ids[pick])?.name} vervangen`} onClose={() => setPick(null)}
        onPick={(e) => { void save(pick === 'add' ? [...ids, e.id] : ids.map((x, i) => (i === pick ? e.id : x))); setPick(null); toast(pick === 'add' ? 'Oefening toegevoegd' : 'Oefening vervangen') }} />}
    </div>
  )
}

function Picker({ all, title, onPick, onClose }: { all: Exercise[]; title: string; onPick: (e: Exercise) => void; onClose: () => void }) {
  const { list, ui } = useFilter(all)
  return (
    <Sheet title={title} onClose={onClose}>
      {ui}
      <div className="list" style={{ margin: '0 -20px' }}>{list.map((e) => <button key={e.id} className="item" onClick={() => onPick(e)}><span className="thumb"><ArtThumb art={e.art} /></span><span className="grow"><strong>{e.name}</strong><span className="sub">{e.muscle}</span></span></button>)}</div>
      {!list.length && <p className="sub">Geen oefeningen gevonden.</p>}
      <button className="btn line" onClick={() => { onClose(); go('/oefeningen/nieuw') }}><Icon n="plus" size={20} />Eigen oefening maken</button>
    </Sheet>
  )
}
