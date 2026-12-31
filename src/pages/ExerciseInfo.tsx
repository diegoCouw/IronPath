import type { Exercise } from '../db/types'
import { useExercises } from '../lib/store'
import { ArtStage } from '../ui/Art'
import { Tag } from '../ui/bits'
import { Sheet } from '../ui/feedback'
import { Icon } from '../ui/Icon'

export function ExerciseInfo({ e, onClose }: { e: Pick<Exercise, 'name' | 'muscle' | 'secondary' | 'description' | 'tips' | 'cautions' | 'art' | 'steps' | 'mistakes' | 'easier' | 'harder' | 'variants'>; onClose: () => void }) {
  return (
    <Sheet title={e.name} onClose={onClose}>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}><Tag tone="bad">{e.muscle}</Tag>{e.secondary.map((s) => <Tag key={s} tone="ok">{s}</Tag>)}</div>
      <ArtStage art={e.art} name={e.name} />
      {e.description && <p>{e.description}</p>}
      {e.steps.length > 0 && <section className="stack tight"><h3>Stap voor stap</h3><ol className="steps">{e.steps.map((t, i) => <li key={i}>{t}</li>)}</ol></section>}
      {e.tips.length > 0 && <section className="stack tight"><h3>Aandachtspunten</h3><ul className="stack tight">{e.tips.map((t, i) => <li key={i} className="row" style={{ alignItems: 'flex-start' }}><span style={{ color: 'var(--good)' }}><Icon n="check" size={20} /></span>{t}</li>)}</ul></section>}
      {e.cautions.length > 0 && <section className="stack tight"><h3>Let op</h3><ul className="stack tight">{e.cautions.map((t, i) => <li key={i} className="row" style={{ alignItems: 'flex-start' }}><span style={{ color: 'var(--warn)' }}><Icon n="warn" size={20} /></span>{t}</li>)}</ul></section>}
      {e.mistakes.length > 0 && <section className="stack tight"><h3>Veelgemaakte fouten</h3><ul className="stack tight">{e.mistakes.map((t, i) => <li key={i} className="row" style={{ alignItems: 'flex-start' }}><span style={{ color: 'var(--bad)' }}><Icon n="close" size={20} /></span>{t}</li>)}</ul></section>}
      {(e.easier || e.harder) && <table><tbody>{e.easier && <tr><td>Makkelijker</td><td>{e.easier}</td></tr>}{e.harder && <tr><td>Moeilijker</td><td>{e.harder}</td></tr>}</tbody></table>}
      {e.variants.length > 0 && <p className="sub">Varianten die je kan registreren: {e.variants.map((v) => v.toLowerCase()).join(', ')}.</p>}
    </Sheet>
  )
}

/** Info via ID; valt terug op de momentopname als de oefening niet meer in de bibliotheek staat. */
export function ExerciseInfoById({ id, fallback, onClose }: { id: string; fallback: { name: string; muscle: string; art: string | null }; onClose: () => void }) {
  const all = useExercises()
  if (!all) return null
  const e = all.find((x) => x.id === id)
  return <ExerciseInfo e={e ?? { ...fallback, secondary: [], description: 'Deze oefening staat niet meer in je bibliotheek.', tips: [], cautions: [], steps: [], mistakes: [], easier: '', harder: '', variants: [] }} onClose={onClose} />
}
