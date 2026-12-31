import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CATEGORY_NAMES, EQUIPMENT_NAMES, EXERCISE_CATEGORIES, LEVEL_NAMES, MECHANIC_NAMES, MUSCLE_GROUPS } from '../data/meta'
import type { Category, Equipment, Exercise, Level, Mechanic } from '../db/types'
import { plural } from '../lib/util'
import { Sheet } from './feedback'
import { Icon } from './Icon'

export interface LibFilter { q: string; muscle: string; category: '' | Category; equipment: '' | Equipment; level: 0 | Level; mechanic: '' | Mechanic; fav: boolean; own: boolean }
export const NO_FILTER: LibFilter = { q: '', muscle: '', category: '', equipment: '', level: 0, mechanic: '', fav: false, own: false }

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f’'-]/g, '').toLowerCase()
/** Zoekt op naam, spier, materiaal en variant; elk woord moet voorkomen. Naamtreffers staan eerst. */
export function filterExercises(all: Exercise[], f: LibFilter, favorites: Set<string>): Exercise[] {
  const words = norm(f.q).split(/\s+/).filter(Boolean)
  const muscles = MUSCLE_GROUPS.find(([g]) => g === f.muscle)?.[1]
  const list = all.filter((e) => !e.deletedAt
    && (!muscles || muscles.some((m) => e.muscle === m || e.secondary.includes(m)))
    && (!f.category || e.categories.includes(f.category)) && (!f.equipment || e.equipment.includes(f.equipment))
    && (!f.level || e.level === f.level) && (!f.mechanic || e.mechanic === f.mechanic)
    && (!f.fav || favorites.has(e.id)) && (!f.own || !e.builtin)
    && (!words.length || (() => { const hay = norm([e.name, e.muscle, ...e.secondary, ...e.equipment.map((x) => EQUIPMENT_NAMES[x]), ...e.variants.map((v) => v.name)].join(' ')); return words.every((w) => hay.includes(w)) })()))
  // Primaire spier en treffers in de naam eerst
  const score = (e: Exercise) => (muscles && !muscles.includes(e.muscle) ? 2 : 0) + (words.length && !words.every((w) => norm(e.name).includes(w)) ? 1 : 0)
  return list.map((e, i) => [e, score(e), i] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0])
}

function Chips<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <section className="stack tight"><h3>{label}</h3><div className="chips" role="group" aria-label={label}>{options.map(([v, l]) => <button key={String(v)} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}</div></section>
}
const entries = <K extends string>(o: Record<K, string>) => Object.entries(o) as [K, string][]

export function FilterBar({ f, set, total }: { f: LibFilter; set: (f: LibFilter) => void; total: number }) {
  const [open, setOpen] = useState(false)
  const upd = (p: Partial<LibFilter>) => set({ ...f, ...p })
  const active: [string, Partial<LibFilter>][] = []
  if (f.fav) active.push(['Favorieten', { fav: false }])
  if (f.own) active.push(['Eigen oefeningen', { own: false }])
  if (f.muscle) active.push([f.muscle, { muscle: '' }])
  if (f.category) active.push([CATEGORY_NAMES[f.category], { category: '' }])
  if (f.equipment) active.push([EQUIPMENT_NAMES[f.equipment], { equipment: '' }])
  if (f.level) active.push([LEVEL_NAMES[f.level], { level: 0 }])
  if (f.mechanic) active.push([MECHANIC_NAMES[f.mechanic], { mechanic: '' }])
  return (
    <div className="stack tight" style={{ gap: 10 }}>
      <div className="row"><div className="search grow"><Icon n="search" size={22} /><input className="input" type="search" aria-label="Zoek een oefening" placeholder="Zoek oefening" value={f.q} onChange={(e) => upd({ q: e.target.value })} /></div>
        <button className="btn soft" style={{ background: 'var(--surface)', minHeight: 50, padding: '0 14px' }} onClick={() => setOpen(true)}><Icon n="filter" size={20} />Filter{active.length > 0 && ` (${active.length})`}</button></div>
      <div className="chips"><button aria-pressed={f.fav} onClick={() => upd({ fav: !f.fav })}>Favorieten</button><button aria-pressed={f.own} onClick={() => upd({ own: !f.own })}>Eigen</button>
        {active.filter(([l]) => l !== 'Favorieten' && l !== 'Eigen oefeningen').map(([l, p]) => <button key={l} aria-pressed="true" aria-label={`Filter ${l} wissen`} onClick={() => upd(p)}>{l} ×</button>)}</div>
      <p className="sub" role="status">{plural(total, 'oefening', 'oefeningen')}</p>
      {open && <Sheet title="Filters" onClose={() => setOpen(false)}>
        <Chips label="Spiergroep" value={f.muscle} onChange={(muscle) => upd({ muscle })} options={[['', 'Alle'], ...MUSCLE_GROUPS.map(([g]) => [g, g] as [string, string])]} />
        <Chips label="Trainingscategorie" value={f.category} onChange={(category) => upd({ category })} options={[['', 'Alle'], ...EXERCISE_CATEGORIES.map((c) => [c, CATEGORY_NAMES[c]] as [Category, string])]} />
        <Chips label="Materiaal" value={f.equipment} onChange={(equipment) => upd({ equipment })} options={[['', 'Alle'], ...entries(EQUIPMENT_NAMES)]} />
        <Chips label="Moeilijkheid" value={f.level} onChange={(level) => upd({ level })} options={[[0, 'Alle'], [1, LEVEL_NAMES[1]], [2, LEVEL_NAMES[2]], [3, LEVEL_NAMES[3]]]} />
        <Chips label="Soort" value={f.mechanic} onChange={(mechanic) => upd({ mechanic })} options={[['', 'Alle'], ...entries(MECHANIC_NAMES)]} />
        <div className="sheet-foot btns"><button className="btn soft" onClick={() => set({ ...NO_FILTER, q: f.q })}>Filters wissen</button><button className="btn" onClick={() => setOpen(false)}>Toon {total}</button></div>
      </Sheet>}
    </div>
  )
}

/** Hoeveel er nu getoond wordt, en een onzichtbaar eindpunt dat bij het scrollen meer laadt. */
export function useGrow(total: number, start: number, reset = '', onGrow?: (n: number) => void): [number, ReactNode] {
  const [s, setS] = useState({ n: start, reset })
  const n = s.reset === reset ? s.n : start
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (n >= total) return
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { onGrow?.(n + 24); setS({ n: n + 24, reset }) } }, { rootMargin: '700px' })
    o.observe(end.current!)
    return () => o.disconnect()
  }, [n, total, reset])
  return [n, n < total && <div key="end" ref={end} style={{ height: 1, gridColumn: '1 / -1' }} />]
}

/** Toont lange lijsten in stukken, zodat de telefoon niet alle illustraties tegelijk moet tekenen. */
export function Chunked<T>({ items, start, onGrow, children }: { items: T[]; start: number; onGrow?: (n: number) => void; children: (x: T) => ReactNode }) {
  const [n, end] = useGrow(items.length, start, '', onGrow)
  return <>{items.slice(0, n).map(children)}{end}</>
}
