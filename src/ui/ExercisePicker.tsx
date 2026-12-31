import { useState } from 'react'
import type { Alternative } from '../data/coach'
import { EQUIPMENT_NAMES } from '../data/meta'
import type { Exercise } from '../db/types'
import { go } from '../lib/router'
import { useFavorites } from '../lib/store'
import { plural } from '../lib/util'
import { ArtThumb } from './Art'
import { Sheet } from './feedback'
import { Icon } from './Icon'
import { Chunked, FilterBar, filterExercises, NO_FILTER } from './LibraryFilter'

export const sparesText = (j: string[]) => (j.length ? `Vraagt minder van je ${j.length > 1 ? `${j.slice(0, -1).join(', ')} en ${j.at(-1)}` : j[0]}` : '')

/** De centrale bibliotheek als keuzevenster. Meermaals tikken voegt dezelfde oefening meermaals toe. */
export function ExercisePicker({ all, items, replace, suggest = [], own = true, onDone, onClose }: { all: Exercise[]; items: { exerciseId: string }[]; replace?: string; /** voorstellen bovenaan */ suggest?: Alternative[]; own?: boolean; onDone: (ids: string[]) => void; onClose: () => void }) {
  const favorites = useFavorites()
  const [f, setF] = useState(NO_FILTER)
  const [ids, setIds] = useState<string[]>([])
  const list = filterExercises(all, f, favorites ?? new Set())
  return (
    <Sheet title={replace ? `${replace} vervangen` : 'Oefeningen toevoegen'} onClose={onClose}>
      {suggest.length > 0 && !f.q && <section className="stack tight"><h3>Goede alternatieven</h3><div className="list" style={{ margin: '0 -20px' }}>{suggest.map(({ e, spares }) => (
        <button key={e.id} type="button" className="item" onClick={() => onDone([e.id])}><span className="thumb"><ArtThumb art={e.art} id={e.id} /></span><span className="grow"><strong>{e.name}</strong><span className="sub">{sparesText(spares) || e.equipment.map((q) => EQUIPMENT_NAMES[q]).join(', ')}</span></span><Icon n="chev" size={18} className="chev" /></button>))}</div><h3>Volledige bibliotheek</h3></section>}
      <FilterBar f={f} set={setF} total={list.length} />
      <div className="tiles"><Chunked key={JSON.stringify(f)} items={list} start={18}>{(e) => {
        const n = ids.filter((x) => x === e.id).length
        const has = items.filter((x) => x.exerciseId === e.id).length
        return <button key={e.id} type="button" className={`tile lib-tile ${n ? 'on' : ''}`} style={{ border: 0, padding: '0 0 10px', textAlign: 'left' }} aria-label={`${e.name}, ${e.muscle}${n ? `, ${n} keer gekozen` : ''}`} onClick={() => (replace ? onDone([e.id]) : setIds([...ids, e.id]))}>
          <span className="pic"><ArtThumb art={e.art} id={e.id} crop /></span>{n > 0 && <span className="count">{n > 1 ? `${n} ×` : <Icon n="check" size={20} />}</span>}<span className="name">{e.name}</span><span className="state">{e.muscle}{has > 0 && ', zit er al in'}</span></button>
      }}</Chunked></div>
      {!list.length && <p className="sub">Geen oefeningen gevonden.</p>}
      {own && <button className="btn line" onClick={() => { onClose(); go('/oefeningen/nieuw/bewerken') }}><Icon n="plus" size={20} />Eigen oefening maken</button>}
      {!replace && <div className="sheet-foot btns">{ids.length > 0 && <button className="btn soft" onClick={() => setIds(ids.slice(0, -1))}>Laatste ongedaan</button>}<button className="btn" disabled={!ids.length} onClick={() => onDone(ids)}>{ids.length ? `${plural(ids.length, 'oefening', 'oefeningen')} toevoegen` : 'Tik op oefeningen'}</button></div>}
    </Sheet>
  )
}
