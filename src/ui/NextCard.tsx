import { startSession } from '../db/repo'
import type { Plan, Program } from '../db/types'
import { go } from '../lib/router'
import { activePlan, nextItem, position } from '../lib/plans'
import { Icon } from './Icon'

/** Volgende training uit de actieve reeks. Zonder actieve reeks: uitnodiging om er een te kiezen. */
export function NextCard({ plans, programs }: { plans: Plan[]; programs: Program[] }) {
  const plan = activePlan(plans)
  const item = plan && nextItem(plan)
  const p = programs.find((x) => x.id === item?.programId)
  if (!plan || !p) return (
    <section className="card"><h2>Volgende training</h2>
      <p>Er is geen actieve trainingsreeks. Kies een reeks of maak er zelf een, dan weet IronPath altijd welke training aan de beurt is.</p>
      <div className="btns"><a className="btn" href="#/reeksen">Reeks kiezen</a><a className="btn soft" href="#/reeksen/nieuw/bewerken">Reeks maken</a></div></section>
  )
  return (
    <section className="card next" data-cat={p.category} aria-label="Volgende training" style={{ background: 'var(--cat)', color: 'var(--cat-on)' }}>
      <div><p>Volgende training, {position(plan)} van {plan.items.length}</p><h2 style={{ fontSize: '1.75rem', fontStretch: '122%', margin: '2px 0 4px' }}>{p.name}</h2><p>{plan.name}</p></div>
      <div className="btns">
        <a className="btn" style={{ background: 'transparent', color: 'inherit', boxShadow: 'inset 0 0 0 1.5px currentColor' }} href={`#/reeksen/${plan.id}`}>Reeks bekijken</a>
        <a className="btn" style={{ background: 'transparent', color: 'inherit', boxShadow: 'inset 0 0 0 1.5px currentColor' }} href={`#/schema/${encodeURIComponent(p.id)}`}>Oefeningen</a>
      </div>
      <button className="btn big" style={{ background: 'var(--cat-on)', color: 'var(--cat)' }} onClick={async () => { const s = await startSession(p.id); go(`/sessie/${s.id}`) }}><Icon n="play" size={22} />{p.name} starten</button>
    </section>
  )
}
