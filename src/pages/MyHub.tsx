import { go } from '../lib/router'
import { usePlans, usePrograms } from '../lib/store'
import { CATEGORY_LABEL } from '../lib/session'
import { plural } from '../lib/util'
import { nextItem, position, STATUS_NAMES } from '../lib/plans'
import { Seg, Tag, Top } from '../ui/bits'
import { Icon } from '../ui/Icon'

export function HubTabs({ value }: { value: 'mijn' | 'reeksen' | 'oefeningen' }) {
  return <Seg label="Onderdeel" value={value} onChange={(v) => go(`/${v}`, true)} options={[['mijn', 'Trainingen'], ['reeksen', 'Reeksen'], ['oefeningen', 'Oefeningen']]} />
}

export function MyWorkouts() {
  const programs = usePrograms()
  if (!programs) return null
  const own = programs.filter((p) => p.kind === 'custom')
  return (
    <>
      <Top title="Mijn trainingen"><a className="btn small" href="#/schema/nieuw/bewerken"><Icon n="plus" size={20} />Nieuw</a></Top>
      <HubTabs value="mijn" />
      {own.length ? <div className="stack">{own.map((p) => (
        <a key={p.id} className="card" data-cat={p.category} href={`#/schema/${p.id}`} style={{ textDecoration: 'none' }}>
          <div className="row"><span className="mark" /><div className="grow"><h2>{p.name}</h2><p className="sub">{CATEGORY_LABEL[p.category]}, {plural(p.items.length, 'oefening', 'oefeningen')}</p></div><Icon n="chev" size={20} /></div>
          {p.description && <p className="sub">{p.description}</p>}</a>
      ))}</div> : <div className="card empty"><Icon n="edit" size={40} /><h2>Stel je eigen training samen</h2><p>Kies oefeningen uit de bibliotheek, zet ze in jouw volgorde en geef je training een naam.</p><a className="btn" href="#/schema/nieuw/bewerken">Training maken</a></div>}
      <p className="sub">Liever een standaardtraining aanpassen? Open ze via Training en kies “Kopie maken”.</p>
    </>
  )
}

export function PlansPage() {
  const plans = usePlans()
  const programs = usePrograms()
  if (!plans || !programs) return null
  return (
    <>
      <Top title="Reeksen"><a className="btn small" href="#/reeksen/nieuw/bewerken"><Icon n="plus" size={20} />Nieuw</a></Top>
      <HubTabs value="reeksen" />
      <p className="sub">De actieve reeks bepaalt je volgende training op het dashboard. Wissel gerust: elke reeks onthoudt waar je zat.</p>
      <div className="stack">{plans.map((p) => {
        const n = programs.find((x) => x.id === nextItem(p)?.programId)
        return (
          <a key={p.id} className="card" data-cat={n?.category} href={`#/reeksen/${p.id}`} style={{ textDecoration: 'none' }}>
            <div className="row"><span className="mark" /><div className="grow"><h2>{p.name}</h2><p className="sub">{plural(p.items.length, 'training', 'trainingen')}, {plural(p.log.length, 'sessie', 'sessies')} afgewerkt</p></div>
              <Tag tone={p.status === 'active' ? 'good' : 'ok'}>{STATUS_NAMES[p.status]}</Tag></div>
            {n && <p className="sub">Volgende: <strong style={{ color: 'var(--ink)' }}>{n.name}</strong>, {position(p)} van {p.items.length}</p>}</a>
        )
      })}</div>
      {!plans.length && <div className="card empty"><Icon n="repeat" size={40} /><h2>Nog geen reeksen</h2><p>Zet standaardtrainingen en eigen trainingen in de volgorde die jij wil.</p><a className="btn" href="#/reeksen/nieuw/bewerken">Reeks maken</a></div>}
    </>
  )
}
