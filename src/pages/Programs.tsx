import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { CATEGORY_NAMES } from '../data/meta'
import { db } from '../db/db'
import { copyProgram, deleteProgram, resetProgram, saveProgram, setProgramItems, startSession, ValidationError } from '../db/repo'
import type { Category, Exercise, Program, ProgramItem } from '../db/types'
import { activePlan, nextItem, position } from '../lib/plans'
import { back, go } from '../lib/router'
import { CATEGORY_LABEL } from '../lib/session'
import { useExercises, useFavorites, usePlans, useSessions } from '../lib/store'
import { nowIso, plural, relDay, uid } from '../lib/util'
import { ArtThumb } from '../ui/Art'
import { Err, Note, Top } from '../ui/bits'
import { confirmDialog, Sheet, toast } from '../ui/feedback'
import { Icon } from '../ui/Icon'
import { Chunked, FilterBar, filterExercises, NO_FILTER } from '../ui/LibraryFilter'
import { ExerciseInfo } from './ExerciseInfo'

const useProgram = (id: string) => useLiveQuery(async () => (await db.programs.get(id)) ?? null, [id])
const parentOf = (p: Program) => (p.kind === 'custom' ? '/mijn' : `/training/${p.category}`)
const variantName = (e: Exercise | undefined, i: ProgramItem) => e?.variants.find((v) => v.id === i.variantId)?.name

/** Training bekijken vóór de start: er wordt niets aangemaakt tot op "Training starten" gedrukt wordt. */
export function ProgramDetail({ id }: { id: string }) {
  const p = useProgram(id)
  const sessions = useSessions()
  const exercises = useExercises()
  const plans = usePlans()
  const [info, setInfo] = useState<Exercise | null>(null)
  if (p === undefined || !sessions || !exercises || !plans) return null
  if (!p || p.deletedAt) return <><Top title="Training" backTo="/training" /><Note tone="warn">Deze training bestaat niet meer.</Note></>
  const by = new Map(exercises.map((e) => [e.id, e]))
  const items = p.items.filter((i) => by.has(i.exerciseId) && !by.get(i.exerciseId)!.deletedAt)
  const active = sessions.find((s) => !s.endedAt)
  const last = sessions.find((s) => s.endedAt && s.programId === p.id)
  const plan = activePlan(plans)
  const isNext = !!plan && nextItem(plan)?.programId === p.id
  const inPlans = plans.filter((x) => x.items.some((i) => i.programId === p.id))
  const remove = async () => {
    if (!(await confirmDialog({ title: `${p.name} verwijderen?`, body: `${inPlans.length ? `De training verdwijnt ook uit ${inPlans.map((x) => x.name).join(', ')}. ` : ''}Trainingen die je al deed, blijven in je historiek.`, ok: 'Verwijderen', danger: true }))) return
    await deleteProgram(p.id)
    toast('Training verwijderd')
    back('/mijn')
  }
  const copy = async () => {
    const c = copyProgram(p, `${p.name} (kopie)`)
    await db.programs.add(c)
    toast('Kopie gemaakt')
    go(`/schema/${c.id}`) // zodat bewaren en Terug bij de kopie uitkomen, niet bij het origineel
    go(`/schema/${c.id}/bewerken`)
  }
  return (
    <div className="stack" data-cat={p.category} style={{ gap: 16 }}>
      <Top title={p.name} backTo={parentOf(p)}><a className="icon-btn on-bg" aria-label="Training bewerken" href={`#/schema/${encodeURIComponent(p.id)}/bewerken`}><Icon n="edit" size={22} /></a></Top>
      <p className="sub">{p.description && `${p.description}${/[.!?]$/.test(p.description) ? '' : '.'} `}{CATEGORY_LABEL[p.category]}, {plural(items.length, 'oefening', 'oefeningen')}. {last ? `Laatst gedaan: ${relDay(last.startedAt)}.` : 'Nog niet gedaan.'}</p>
      {isNext ? <Note tone="good"><p>Aan de beurt in {plan!.name}, {position(plan!)} van {plan!.items.length}.</p></Note> : plan && <p className="sub">Deze training is nu niet aan de beurt in {plan.name}. Je kan ze gerust doen: je positie in de reeks verandert niet.</p>}
      <div className="card flush list">{items.map((i) => { const e = by.get(i.exerciseId)!; const v = variantName(e, i); return (
        <button key={i.id} className="item" onClick={() => setInfo(e)} aria-label={`Info over ${e.name}`}>
          <span className="thumb" style={{ width: 92, height: 68 }}><ArtThumb art={e.art} id={e.id} /></span>
          <span className="grow"><strong>{e.name}</strong><span className="sub">{e.muscle}{v && `, ${v.toLowerCase()}`}</span></span><Icon n="info" className="chev" /></button>) })}</div>
      {!items.length && <Note tone="warn">Deze training is leeg. Voeg eerst oefeningen toe.</Note>}
      {active && <Note tone="warn"><p>{active.title} is nog bezig. Rond die training eerst af of gooi ze weg.</p><a className="btn small" href={`#/sessie/${active.id}`}>Naar {active.title}</a></Note>}
      <div className="btns"><button className="btn soft" style={{ background: 'var(--surface)' }} onClick={copy}><Icon n="copy" size={20} />Kopie maken</button>
        {p.kind === 'custom' && <button className="btn danger" onClick={remove}><Icon n="trash" size={20} />Verwijderen</button>}</div>
      <div className="dock"><div><button className="btn cat big" disabled={!items.length || !!active} onClick={async () => { const s = await startSession(p.id); go(`/sessie/${s.id}`) }}><Icon n="play" size={22} />Training starten</button></div></div>
      {info && <ExerciseInfo e={info} onClose={() => setInfo(null)} />}
    </div>
  )
}

/* ---------- bewerken ---------- */
function ItemList({ items, by, onChange, onReplace }: { items: ProgramItem[]; by: Map<string, Exercise>; onChange: (n: ProgramItem[]) => void; onReplace: (i: ProgramItem) => void }) {
  const move = (i: number, d: number) => { const n = [...items]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n) }
  return (
    <div className="card flush list">{items.map((i, k) => {
      const e = by.get(i.exerciseId)
      const label = `${e?.name}, plaats ${k + 1}`
      return e && (
        <div key={i.id} className="item prog-item" style={{ flexWrap: 'wrap', gap: 6, paddingBlock: 12 }}><span className="thumb"><ArtThumb art={e.art} id={e.id} /></span><span className="grow" style={{ paddingLeft: 6 }}><strong>{e.name}</strong><span className="sub">{e.muscle}</span></span>
          {e.variants.length > 0 && <select className="input" style={{ minHeight: 44 }} aria-label={`Variant van ${label}`} value={i.variantId ?? ''} onChange={(ev) => onChange(items.map((x) => (x.id === i.id ? { ...x, variantId: ev.target.value || null } : x)))}><option value="">Gewone uitvoering</option>{e.variants.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>}
          <div className="row" style={{ width: '100%', justifyContent: 'flex-end', gap: 2 }}>
            <button className="btn soft small" style={{ marginRight: 'auto' }} onClick={() => onReplace(i)}><Icon n="swap" size={19} />Vervangen</button>
            <button className="icon-btn" aria-label={`${label}, omhoog`} disabled={!k} style={{ opacity: k ? 1 : 0.3 }} onClick={() => move(k, -1)}><Icon n="up" /></button>
            <button className="icon-btn" aria-label={`${label}, omlaag`} disabled={k === items.length - 1} style={{ opacity: k === items.length - 1 ? 0.3 : 1 }} onClick={() => move(k, 1)}><Icon n="down" /></button>
            <button className="icon-btn" aria-label={`${label}, weghalen`} onClick={() => onChange(items.filter((x) => x.id !== i.id))}><Icon n="trash" size={21} /></button></div></div>
      )
    })}</div>
  )
}

export function ProgramEdit({ id }: { id: string }) {
  const p = useProgram(id)
  const all = useExercises()
  if (p === undefined || !all) return null
  if (id === 'nieuw') { const t = nowIso(); return <WorkoutForm fresh all={all} init={{ id: uid(), kind: 'custom', name: '', description: '', category: 'mix', day: null, items: [], createdAt: t, deletedAt: null, updatedAt: t }} /> }
  if (!p || p.deletedAt) return <><Top title="Training" backTo="/mijn" /><Note tone="warn">Deze training bestaat niet meer.</Note></>
  return p.kind === 'custom' ? <WorkoutForm init={p} all={all} /> : <StandardForm p={p} all={all} />
}

/** Standaardtraining: samenstelling aanpassen, met de mogelijkheid om alles terug te zetten. */
function StandardForm({ p, all }: { p: Program; all: Exercise[] }) {
  const [pick, setPick] = useState<ProgramItem | 'add' | null>(null)
  const by = new Map(all.map((e) => [e.id, e]))
  return (
    <div className="stack" data-cat={p.category} style={{ gap: 16 }}>
      <Top title={`${p.name} aanpassen`} backTo={`/schema/${p.id}`} />
      <p className="sub">Wijzigingen worden meteen bewaard en gelden vanaf je volgende training. Je historiek verandert niet.</p>
      <ItemList items={p.items} by={by} onChange={(n) => void setProgramItems(p.id, n)} onReplace={setPick} />
      <button className="btn" onClick={() => setPick('add')}><Icon n="plus" size={20} />Oefeningen toevoegen</button>
      <button className="btn line" onClick={async () => { if (await confirmDialog({ title: 'Standaardschema terugzetten?', body: `${p.name} krijgt opnieuw de oefeningen die IronPath voorstelde.`, ok: 'Terugzetten' })) { await resetProgram(p.id); toast('Standaardschema teruggezet') } }}>Standaardschema terugzetten</button>
      {pick && <ExercisePicker all={all} items={p.items} replace={pick === 'add' ? undefined : by.get(pick.exerciseId)?.name} onClose={() => setPick(null)}
        onDone={(ids) => { void setProgramItems(p.id, pick === 'add' ? [...p.items, ...ids.map(toItem)] : p.items.map((x) => (x.id === pick.id ? toItem(ids[0]) : x))); toast(pick === 'add' ? 'Toegevoegd' : 'Oefening vervangen'); setPick(null) }} />}
    </div>
  )
}
const toItem = (exerciseId: string): ProgramItem => ({ id: uid(), exerciseId, variantId: null })

// Onbewaarde training: blijft staan als je even een eigen oefening gaat maken.
let draft: Program | null = null
let draftIsNew = false

function WorkoutForm({ init, all, fresh = false }: { init: Program; all: Exercise[]; fresh?: boolean }) {
  const [p, setP] = useState<Program>(() => (draft && (fresh ? draftIsNew : !draftIsNew && draft.id === init.id) ? draft : init))
  // Vergelijk met wat er bewaard is, ook als we verdergaan met een onbewaarde versie
  const [start] = useState(init)
  const [pick, setPick] = useState<ProgramItem | 'add' | null>(null)
  const [err, setErr] = useState('')
  const by = new Map(all.map((e) => [e.id, e]))
  const upd = (x: Partial<Program>) => { const n = { ...p, ...x }; draft = n; draftIsNew = fresh; setP(n); setErr('') }
  const dirty = p.name !== start.name || p.description !== start.description || p.category !== start.category || p.items !== start.items
  const leave = async () => { if (!dirty || (await confirmDialog({ title: 'Wijzigingen weggooien?', body: 'Je hebt deze training nog niet bewaard.', ok: 'Weggooien', danger: true }))) { draft = null; back(fresh ? '/mijn' : `/schema/${p.id}`) } }
  const save = async () => {
    try { await saveProgram(p) } catch (e) { if (!(e instanceof ValidationError)) throw e; setErr(e.message); return }
    draft = null
    toast('Training bewaard')
    if (fresh) go(`/schema/${p.id}`, true); else back(`/schema/${p.id}`)
  }
  const cats = Object.keys(CATEGORY_NAMES) as Category[]
  return (
    <div className="stack" data-cat={p.category} style={{ gap: 16 }}>
      <header className="top"><button className="icon-btn on-bg" aria-label="Terug" onClick={leave}><Icon n="back" /></button><h1>{fresh ? 'Nieuwe training' : 'Training bewerken'}</h1></header>
      <section className="card" style={{ gap: 16 }}>
        <div className="field"><label htmlFor="t-name">Naam</label><input id="t-name" className="input" value={p.name} maxLength={60} placeholder="Bv. Mijn Upper Body" onChange={(e) => upd({ name: e.target.value })} /></div>
        <div className="field"><label htmlFor="t-desc">Beschrijving <small>optioneel</small></label><textarea id="t-desc" className="input" style={{ minHeight: 64 }} value={p.description} onChange={(e) => upd({ description: e.target.value })} /></div>
        <div className="field"><span>Categorie</span><div className="chips" role="group" aria-label="Categorie">{cats.map((c) => <button key={c} type="button" aria-pressed={p.category === c} onClick={() => upd({ category: c })}>{CATEGORY_NAMES[c]}</button>)}</div></div>
      </section>
      <div className="between"><h2>Oefeningen</h2><span className="sub">{plural(p.items.length, 'oefening', 'oefeningen')}</span></div>
      {p.items.length > 0 && <ItemList items={p.items} by={by} onChange={(items) => upd({ items })} onReplace={setPick} />}
      <button className="btn soft" style={{ background: 'var(--surface)' }} onClick={() => setPick('add')}><Icon n="plus" size={20} />Oefeningen toevoegen</button>
      <Err>{err}</Err>
      <div className="dock"><div><button className="btn cat big" onClick={save}>Training bewaren</button></div></div>
      {pick && <ExercisePicker all={all} items={p.items} replace={pick === 'add' ? undefined : by.get(pick.exerciseId)?.name} onClose={() => setPick(null)}
        onDone={(ids) => { upd({ items: pick === 'add' ? [...p.items, ...ids.map(toItem)] : p.items.map((x) => (x.id === pick.id ? toItem(ids[0]) : x)) }); setPick(null) }} />}
    </div>
  )
}

/** De centrale bibliotheek als keuzevenster. Meermaals tikken voegt dezelfde oefening meermaals toe. */
function ExercisePicker({ all, items, replace, onDone, onClose }: { all: Exercise[]; items: ProgramItem[]; replace?: string; onDone: (ids: string[]) => void; onClose: () => void }) {
  const favorites = useFavorites()
  const [f, setF] = useState(NO_FILTER)
  const [ids, setIds] = useState<string[]>([])
  const list = filterExercises(all, f, favorites ?? new Set())
  return (
    <Sheet title={replace ? `${replace} vervangen` : 'Oefeningen toevoegen'} onClose={onClose}>
      <FilterBar f={f} set={setF} total={list.length} />
      <div className="tiles"><Chunked key={JSON.stringify(f)} items={list} start={18}>{(e) => {
        const n = ids.filter((x) => x === e.id).length
        const has = items.filter((x) => x.exerciseId === e.id).length
        return <button key={e.id} type="button" className={`tile lib-tile ${n ? 'on' : ''}`} style={{ border: 0, padding: '0 0 10px', textAlign: 'left' }} aria-label={`${e.name}, ${e.muscle}${n ? `, ${n} keer gekozen` : ''}`} onClick={() => (replace ? onDone([e.id]) : setIds([...ids, e.id]))}>
          <span className="pic"><ArtThumb art={e.art} id={e.id} crop /></span>{n > 0 && <span className="count">{n > 1 ? `${n} ×` : <Icon n="check" size={20} />}</span>}<span className="name">{e.name}</span><span className="state">{e.muscle}{has > 0 && ', zit er al in'}</span></button>
      }}</Chunked></div>
      {!list.length && <p className="sub">Geen oefeningen gevonden.</p>}
      <button className="btn line" onClick={() => { onClose(); go('/oefeningen/nieuw/bewerken') }}><Icon n="plus" size={20} />Eigen oefening maken</button>
      {!replace && <div className="sheet-foot btns">{ids.length > 0 && <button className="btn soft" onClick={() => setIds(ids.slice(0, -1))}>Laatste ongedaan</button>}<button className="btn" disabled={!ids.length} onClick={() => onDone(ids)}>{ids.length ? `${plural(ids.length, 'oefening', 'oefeningen')} toevoegen` : 'Tik op oefeningen'}</button></div>}
    </Sheet>
  )
}
