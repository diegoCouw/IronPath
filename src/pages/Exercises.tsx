import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { SCENES } from '../art'
import { MUSCLES } from '../data/exercises'
import { CATEGORY_NAMES, EQUIPMENT_NAMES, EXECUTION_NAMES, EXERCISE_CATEGORIES, LEVEL_NAMES, MECHANIC_NAMES } from '../data/meta'
import { db } from '../db/db'
import { slug } from '../db/migrate'
import { cleanName, deleteExercise, resetExercise, saveExercise } from '../db/repo'
import type { Category, Equipment, Exercise, Execution, Level, LoadType, Mechanic, RepUnit } from '../db/types'
import { fileToImage } from '../lib/image'
import { back, go } from '../lib/router'
import { useExercises, useFavorites, usePrograms } from '../lib/store'
import { plural, uid } from '../lib/util'
import { ArtThumb } from '../ui/Art'
import { Err, Note, Seg, Tag, Top } from '../ui/bits'
import { confirmDialog, Sheet, toast } from '../ui/feedback'
import { Icon } from '../ui/Icon'
import { Chunked, FilterBar, filterExercises, NO_FILTER, type LibFilter } from '../ui/LibraryFilter'
import { Alternatives, ExerciseBody, FavButton } from './ExerciseInfo'
import { HubTabs } from './MyHub'

// Filter en lijstlengte blijven staan zolang de app open is
let saved: LibFilter = NO_FILTER
let shown = 24

export const Origin = ({ e }: { e: Exercise }) => (!e.builtin ? <Tag tone="good">Eigen</Tag> : e.customized ? <Tag tone="warn">Aangepast</Tag> : null)

export function ExerciseLibrary() {
  const all = useExercises()
  const favorites = useFavorites()
  const [f, setF] = useState(saved)
  if (!all || !favorites) return null
  const list = filterExercises(all, f, favorites)
  const gone = all.filter((e) => e.builtin && e.deletedAt)
  return (
    <>
      <Top title="Oefeningen"><a className="btn small" href="#/oefeningen/nieuw/bewerken"><Icon n="plus" size={20} />Nieuw</a></Top>
      <HubTabs value="oefeningen" />
      <FilterBar f={f} total={list.length} set={(n) => { saved = n; shown = 24; setF(n) }} />
      <div className="tiles"><Chunked key={JSON.stringify(f)} items={list} start={shown} onGrow={(n) => { shown = Math.max(shown, n) }}>{(e) => (
        <div key={e.id} className="tile lib-tile"><a className="open" href={`#/oefeningen/${encodeURIComponent(e.id)}`}><span className="pic"><ArtThumb art={e.art} id={e.id} crop /></span><span className="name">{e.name}</span><span className="state">{e.muscle}<Origin e={e} /></span></a>
          <FavButton id={e.id} name={e.name} className="icon-btn" /></div>
      )}</Chunked></div>
      {!list.length && <div className="card empty"><p>{f.fav ? 'Je hebt nog geen favorieten met deze filters. Tik op de ster bij een oefening om ze te bewaren.' : 'Geen oefeningen gevonden. Wis een filter of maak zelf een oefening.'}</p><button className="btn soft" onClick={() => { saved = NO_FILTER; setF(NO_FILTER) }}>Alles tonen</button></div>}
      {gone.length > 0 && <button className="btn line" onClick={async () => { if (await confirmDialog({ title: 'Oefeningen terugzetten?', body: `${gone.map((e) => e.name).join(', ')}.`, ok: 'Terugzetten' })) { for (const e of gone) await resetExercise(e.id); toast('Teruggezet') } }}>{plural(gone.length, 'verwijderde standaardoefening', 'verwijderde standaardoefeningen')} terugzetten</button>}
    </>
  )
}

export function ExerciseDetail({ id }: { id: string }) {
  const e = useLiveQuery(async () => (await db.exercises.get(id)) ?? null, [id])
  const programs = usePrograms()
  const all = useExercises()
  const used = useLiveQuery(async () => (await db.sessions.toArray()).some((s) => s.endedAt && s.exercises.some((x) => x.exerciseId === id && x.status === 'done')), [id])
  if (e === undefined || !programs || !all) return null
  if (!e || e.deletedAt) return <><Top title="Oefening" backTo="/oefeningen" /><Note tone="warn">Deze oefening staat niet meer in je bibliotheek.</Note></>
  const inPrograms = programs.filter((p) => p.items.some((i) => i.exerciseId === id))
  return (
    <>
      <Top title={e.name} backTo="/oefeningen"><FavButton id={e.id} name={e.name} /><a className="icon-btn on-bg" aria-label="Oefening bewerken" href={`#/oefeningen/${encodeURIComponent(id)}/bewerken`}><Icon n="edit" size={22} /></a></Top>
      <div className="row">{e.builtin ? !e.customized && <Tag tone="ok">Standaardoefening</Tag> : null}<Origin e={e} /></div>
      <article className="card" style={{ gap: 18 }}><h2 className="vh">Uitleg</h2><ExerciseBody e={e} /></article>
      <Alternatives e={e} all={all} />
      {used && <a className="btn soft" style={{ background: 'var(--surface)' }} href={`#/evolutie/${encodeURIComponent(id)}`}><Icon n="chart" size={20} />Mijn evolutie bekijken</a>}
      {inPrograms.length > 0 && <section className="card"><h2>Zit in deze trainingen</h2><div className="list">{inPrograms.map((p) => <a key={p.id} className="item" data-cat={p.category} style={{ padding: '8px 0', minHeight: 48 }} href={`#/schema/${encodeURIComponent(p.id)}`}><span className="mark" /><span className="grow">{p.name}</span><Icon n="chev" size={18} className="chev" /></a>)}</div></section>}
    </>
  )
}

export function ExerciseEdit({ id }: { id: string }) {
  const all = useExercises()
  const programs = usePrograms()
  if (!all || !programs) return null
  const cur = all.find((e) => e.id === id && !e.deletedAt)
  if (id !== 'nieuw' && !cur) return <><Top title="Oefening" backTo="/oefeningen" /><Note tone="warn">Deze oefening bestaat niet meer.</Note></>
  return <EditForm cur={cur} all={all} usedIn={programs.filter((p) => p.items.some((i) => i.exerciseId === id)).map((p) => p.name)} />
}

function Multi<T extends string>({ label, hint, value, options, onChange }: { label: string; hint?: string; value: T[]; options: [T, string][]; onChange: (v: T[]) => void }) {
  return <div className="field"><span>{label} {hint && <small>{hint}</small>}</span><div className="chips" role="group" aria-label={label}>{options.map(([v, l]) => <button key={v} type="button" aria-pressed={value.includes(v)} onClick={() => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])}>{l}</button>)}</div></div>
}
const pairs = <K extends string>(o: Record<K, string>) => Object.entries(o) as [K, string][]

function EditForm({ cur, all, usedIn }: { cur?: Exercise; all: Exercise[]; usedIn: string[] }) {
  const [e, setE] = useState<Exercise>(() => cur ?? {
    id: uid(), name: '', muscle: 'Borst', secondary: [], description: '', tips: [], cautions: [], steps: [], mistakes: [], easier: '', harder: '', variants: [], art: null, image: null,
    categories: [], equipment: [], level: 1, mechanic: 'compound', execution: 'bilateral', load: 'total', unit: 'reps', builtin: false, customized: true, deletedAt: null, updatedAt: '',
  })
  const upd = (p: Partial<Exercise>) => setE((x) => ({ ...x, ...p }))
  const [text, setText] = useState(() => ({ steps: e.steps.join('\n'), tips: e.tips.join('\n'), cautions: e.cautions.join('\n'), mistakes: e.mistakes.join('\n'), variants: e.variants.map((v) => v.name).join('\n') }))
  const [err, setErr] = useState('')
  const [imgErr, setImgErr] = useState('')
  const [pick, setPick] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const home = cur ? `/oefeningen/${encodeURIComponent(cur.id)}` : '/oefeningen'
  const lines = (s: string) => [...new Set(s.split('\n').map((x) => x.trim()).filter(Boolean))]
  const area = (k: keyof typeof text, label: string, ph?: string) => <div className="field"><label htmlFor={`e-${k}`}>{label} <small>één per regel</small></label><textarea id={`e-${k}`} className="input" value={text[k]} placeholder={ph} onChange={(ev) => setText({ ...text, [k]: ev.target.value })} /></div>
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const name = cleanName(e.name)
    if (!name) { setErr('Geef de oefening een naam.'); scrollTo(0, 0); return }
    if (all.some((x) => !x.deletedAt && x.id !== e.id && x.name.toLowerCase() === name.toLowerCase())) { setErr('Er bestaat al een oefening met deze naam.'); scrollTo(0, 0); return }
    // Een hernoemde variant is een andere variant; een bestaande naam behoudt haar ID en dus haar historiek.
    const variants = lines(text.variants).map((n) => e.variants.find((v) => v.name.toLowerCase() === n.toLowerCase()) ?? { id: `${e.id}--${slug(n) || uid()}`, name: n })
    await saveExercise({ ...e, name, secondary: e.secondary.filter((x) => x !== e.muscle), description: e.description.trim(), easier: e.easier.trim(), harder: e.harder.trim(), steps: lines(text.steps), tips: lines(text.tips), cautions: lines(text.cautions), mistakes: lines(text.mistakes), variants })
    toast('Oefening bewaard')
    if (cur) back(home); else go(`/oefeningen/${encodeURIComponent(e.id)}`, true)
  }
  const remove = async () => {
    const ok = await confirmDialog({ title: `${cur!.name} verwijderen?`, body: `${usedIn.length ? `De oefening verdwijnt ook uit ${usedIn.join(', ')}. ` : ''}Je vorige trainingen blijven volledig bewaard.`, ok: 'Verwijderen', danger: true })
    if (!ok) return
    await deleteExercise(cur!.id)
    toast('Oefening verwijderd')
    go('/oefeningen', true)
  }
  const photo = async (f?: File) => {
    if (!f) return
    setImgErr('')
    try { upd({ image: await fileToImage(f) }) } catch { setImgErr('Deze afbeelding kan niet geopend worden. Kies een foto in JPEG- of PNG-formaat.') }
  }
  return (
    <>
      <Top title={cur ? 'Oefening aanpassen' : 'Nieuwe oefening'} backTo={home}>{cur && <button className="icon-btn on-bg" aria-label="Oefening verwijderen" onClick={remove}><Icon n="trash" /></button>}</Top>
      {cur?.builtin && <Note><p>{cur.customized ? 'Je hebt deze standaardoefening aangepast. Updates van IronPath laten jouw versie ongemoeid.' : 'Dit is een standaardoefening. Pas je ze aan, dan laten updates van IronPath jouw versie ongemoeid.'}</p>{cur.customized && <button className="btn small" onClick={async () => { if (await confirmDialog({ title: 'Standaard terugzetten?', body: `Je aanpassingen aan ${cur.name} gaan verloren. Je historiek blijft bewaard.`, ok: 'Terugzetten' })) { await resetExercise(cur.id); toast('Standaard teruggezet'); back(home) } }}>Standaard terugzetten</button>}</Note>}
      <form id="eform" className="card" style={{ gap: 20 }} onSubmit={submit} noValidate>
        <div className="field"><label htmlFor="e-name">Naam</label><input id="e-name" className="input" value={e.name} maxLength={80} aria-invalid={!!err} onChange={(ev) => { upd({ name: ev.target.value }); setErr('') }} /><Err>{err}</Err></div>
        <div className="field"><span>Afbeelding</span><div className="row"><span className="thumb" style={{ width: 120, height: 90 }}>{e.image ? <img src={e.image} alt="Gekozen foto" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <ArtThumb art={e.art} />}</span>
          <div className="stack tight grow"><button type="button" className="btn soft small" onClick={() => file.current?.click()}><Icon n="camera" size={20} />Eigen foto</button><button type="button" className="btn soft small" onClick={() => setPick(true)}>Illustratie kiezen</button>
            {(e.image || e.art) && <button type="button" className="btn line small" onClick={() => upd(e.image ? { image: null } : { art: null })}>{e.image ? 'Foto verwijderen' : 'Zonder illustratie'}</button>}</div></div>
          <input ref={file} type="file" accept="image/*" hidden aria-label="Foto kiezen" onChange={(ev) => { void photo(ev.target.files?.[0]); ev.target.value = '' }} /><Err>{imgErr}</Err></div>
        <div className="field"><label htmlFor="e-m">Primaire spiergroep</label><select id="e-m" className="input" value={e.muscle} onChange={(ev) => upd({ muscle: ev.target.value })}>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</select></div>
        <Multi label="Secundaire spiergroepen" hint="optioneel" value={e.secondary} onChange={(secondary) => upd({ secondary })} options={MUSCLES.filter((m) => m !== e.muscle).map((m) => [m, m])} />
        <Multi<Category> label="Trainingscategorieën" value={e.categories} onChange={(categories) => upd({ categories })} options={EXERCISE_CATEGORIES.map((c) => [c, CATEGORY_NAMES[c]])} />
        <Multi<Equipment> label="Materiaal" value={e.equipment} onChange={(equipment) => upd({ equipment })} options={pairs(EQUIPMENT_NAMES)} />
        <div className="field"><span>Moeilijkheid</span><Seg<Level> label="Moeilijkheid" value={e.level} onChange={(level) => upd({ level })} options={[[1, LEVEL_NAMES[1]], [2, LEVEL_NAMES[2]], [3, LEVEL_NAMES[3]]]} /></div>
        <div className="field"><span>Soort</span><Seg<Mechanic> label="Soort" value={e.mechanic} onChange={(mechanic) => upd({ mechanic })} options={pairs(MECHANIC_NAMES)} /></div>
        <div className="field"><label htmlFor="e-x">Uitvoering</label><select id="e-x" className="input" value={e.execution} onChange={(ev) => upd({ execution: ev.target.value as Execution })}>{pairs(EXECUTION_NAMES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div className="field"><span>Gewicht noteren als</span><Seg<LoadType> label="Gewicht noteren als" value={e.load} onChange={(load) => upd({ load })} options={[['total', 'Totaal'], ['perHand', 'Per hand'], ['body', 'Extra kg']]} /><small>“Extra kg” is voor oefeningen met je eigen lichaamsgewicht.</small></div>
        <div className="field"><span>Tellen in</span><Seg<RepUnit> label="Tellen in" value={e.unit} onChange={(unit) => upd({ unit })} options={[['reps', 'Herhalingen'], ['seconds', 'Seconden']]} /></div>
        <div className="field"><label htmlFor="e-d">Uitleg</label><textarea id="e-d" className="input" value={e.description} onChange={(ev) => upd({ description: ev.target.value })} /></div>
        {area('steps', 'Stap voor stap')}{area('tips', 'Aandachtspunten')}{area('cautions', 'Let op')}{area('mistakes', 'Veelgemaakte fouten')}
        {area('variants', 'Varianten', 'Bv. smalle greep')}
        <div className="field"><label htmlFor="e-e">Makkelijkere vorm</label><input id="e-e" className="input" value={e.easier} onChange={(ev) => upd({ easier: ev.target.value })} /></div>
        <div className="field"><label htmlFor="e-h">Moeilijkere vorm</label><input id="e-h" className="input" value={e.harder} onChange={(ev) => upd({ harder: ev.target.value })} /></div>
      </form>
      {cur && <p className="sub">Aanpassingen gelden vanaf je volgende training. Eerdere trainingen tonen de naam die de oefening toen had.</p>}
      <div className="dock"><div><button className="btn big" form="eform">Oefening bewaren</button></div></div>
      {pick && <Sheet title="Illustratie kiezen" onClose={() => setPick(false)}>
        <p className="sub">Kies enkel een illustratie die jouw oefening echt toont. Past er geen, neem dan een eigen foto.</p>
        <div className="tiles"><Chunked items={Object.keys(SCENES)} start={18}>{(k) => { const n = all.find((x) => x.id === k)?.name ?? k; return <button key={k} type="button" className="tile" style={{ border: 0, padding: '0 0 8px', textAlign: 'left' }} aria-pressed={e.art === k} onClick={() => { upd({ art: k, image: null }); setPick(false) }}><span className="pic"><ArtThumb art={k} crop /></span><span className="name" style={{ fontSize: '0.88rem' }}>{n}</span></button> }}</Chunked></div>
      </Sheet>}
    </>
  )
}
