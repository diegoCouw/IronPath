import { CATEGORY_NAMES, EQUIPMENT_NAMES, EXECUTION_NAMES, LEVEL_NAMES, MECHANIC_NAMES } from '../data/meta'
import { alternatives, guide, guideText, stressOf } from '../data/coach'
import { toggleFavorite } from '../db/repo'
import type { Exercise } from '../db/types'
import { useExercises, useFavorites } from '../lib/store'
import { ArtStage, ArtThumb } from '../ui/Art'
import { sparesText } from '../ui/ExercisePicker'
import { Note, Tag } from '../ui/bits'
import { Sheet } from '../ui/feedback'
import { Icon } from '../ui/Icon'

const Bullets = ({ title, items, icon, color }: { title: string; items: string[]; icon: string; color: string }) => items.length > 0 && (
  <section className="stack tight"><h3>{title}</h3><ul className="stack tight">{items.map((t, i) => <li key={i} className="row" style={{ alignItems: 'flex-start' }}><span style={{ color: `var(--${color})` }}><Icon n={icon} size={20} /></span>{t}</li>)}</ul></section>
)

export function FavButton({ id, name, className = 'icon-btn on-bg' }: { id: string; name: string; className?: string }) {
  const on = useFavorites()?.has(id) ?? false
  return <button className={`${className} fav ${on ? 'on' : ''}`} aria-pressed={on} aria-label={`${name} ${on ? 'uit favorieten halen' : 'als favoriet'}`} onClick={() => toggleFavorite(id)}><Icon n="star" fill={on} /></button>
}

/** Alle informatie over een oefening; gedeeld door het venster en de detailpagina. */
export function ExerciseBody({ e }: { e: Exercise }) {
  return (
    <>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}><Tag tone="bad">{e.muscle}</Tag>{e.secondary.map((s) => <Tag key={s} tone="ok">{s}</Tag>)}</div>
      <ArtStage art={e.art} id={e.id} name={e.name} />
      {e.description && <p>{e.description}</p>}
      <dl className="facts">
        {e.categories.length > 0 && <div><dt>Categorieën</dt><dd>{e.categories.map((c) => CATEGORY_NAMES[c]).join(', ')}</dd></div>}
        {e.equipment.length > 0 && <div><dt>Materiaal</dt><dd>{e.equipment.map((c) => EQUIPMENT_NAMES[c]).join(', ')}</dd></div>}
        <div><dt>Moeilijkheid</dt><dd>{LEVEL_NAMES[e.level]}</dd></div><div><dt>Soort</dt><dd>{MECHANIC_NAMES[e.mechanic]}</dd></div>
        <div style={{ gridColumn: '1 / -1' }}><dt>Uitvoering</dt><dd>{EXECUTION_NAMES[e.execution]}, geteld in {e.unit === 'seconds' ? 'seconden' : 'herhalingen'}</dd></div>
      </dl>
      {e.steps.length > 0 && <section className="stack tight"><h3>Stap voor stap</h3><ol className="steps">{e.steps.map((t, i) => <li key={i}>{t}</li>)}</ol></section>}
      <Bullets title="Aandachtspunten" items={e.tips} icon="check" color="good" />
      <Bullets title="Let op" items={e.cautions} icon="warn" color="warn" />
      <Bullets title="Veelgemaakte fouten" items={e.mistakes} icon="close" color="bad" />
      <section className="stack tight"><h3>Richtlijn</h3><p>{guideText(guide(e))}. Haal je in elke set het hoogste aantal, maak het dan iets zwaarder.</p>
        {stressOf(e.id).length > 0 && <p className="sub">Deze oefening vraagt relatief veel van je {stressOf(e.id).join(' en ')}. Voelt ze niet goed, kies dan een van de alternatieven.</p>}</section>
      {(e.easier || e.harder) && <table><tbody>{e.easier && <tr><td>Makkelijker</td><td>{e.easier}</td></tr>}{e.harder && <tr><td>Moeilijker</td><td>{e.harder}</td></tr>}</tbody></table>}
      {e.variants.length > 0 && <section className="stack tight"><h3>Varianten</h3><p className="sub">Kies je variant tijdens het registreren. Elke variant heeft een eigen vergelijking.</p><div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>{e.variants.map((v) => <Tag key={v.id} tone="ok">{v.name}</Tag>)}</div></section>}
    </>
  )
}

/** Vergelijkbare oefeningen, met wat ze minder belasten. */
export function Alternatives({ e, all }: { e: Exercise; all: Exercise[] }) {
  const list = alternatives(e, all)
  if (!list.length) return null
  return <section className="card"><h2>Alternatieven</h2><div className="list">{list.map(({ e: x, spares }) => (
    <a key={x.id} className="item" style={{ padding: '8px 0' }} href={`#/oefeningen/${encodeURIComponent(x.id)}`}><span className="thumb"><ArtThumb art={x.art} id={x.id} /></span><span className="grow"><strong>{x.name}</strong><span className="sub">{sparesText(spares) || x.equipment.map((q) => EQUIPMENT_NAMES[q]).join(', ')}</span></span><Icon n="chev" size={18} className="chev" /></a>))}</div></section>
}

export function ExerciseInfo({ e, onClose }: { e: Exercise; onClose: () => void }) {
  return <Sheet title={e.name} onClose={onClose}><ExerciseBody e={e} /></Sheet>
}

/** Info via ID. Oefeningen worden nooit echt gewist, dus ook bij oude trainingen is de uitleg er nog. */
export function ExerciseInfoById({ id, fallback, onClose }: { id: string; fallback: { name: string; art: string | null }; onClose: () => void }) {
  const all = useExercises()
  if (!all) return null
  const e = all.find((x) => x.id === id)
  if (e) return <ExerciseInfo e={e} onClose={onClose} />
  return <Sheet title={fallback.name} onClose={onClose}><ArtStage art={fallback.art} name={fallback.name} /><Note>Deze oefening staat niet meer in je bibliotheek.</Note></Sheet>
}
