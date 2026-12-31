import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../db/db'
import { activatePlan, changePlan, savePlan, ValidationError } from '../db/repo'
import type { Plan, Program } from '../db/types'
import { duplicatePlan, newPlan, nextItem, position, restart, STATUS_NAMES, stop } from '../lib/plans'
import { back, go } from '../lib/router'
import { CATEGORY_LABEL } from '../lib/session'
import { usePrograms } from '../lib/store'
import { fmtDate, nowIso, plural, uid } from '../lib/util'
import { Err, Note, Tag, Top } from '../ui/bits'
import { confirmDialog, Sheet, toast } from '../ui/feedback'
import { Icon } from '../ui/Icon'

export function PlanDetail({ id }: { id: string }) {
  const p = useLiveQuery(async () => (await db.plans.get(id)) ?? null, [id])
  const programs = usePrograms()
  if (p === undefined || !programs) return null
  if (!p || p.deletedAt) return <><Top title="Trainingsreeks" backTo="/reeksen" /><Note tone="warn">Deze reeks bestaat niet meer.</Note></>
  const by = new Map(programs.map((x) => [x.id, x]))
  const cur = nextItem(p)
  const next = by.get(cur?.programId ?? '')
  const at = position(p) - 1
  const on = p.status === 'active'
  const last = p.log[p.log.length - 1]
  const first = p.activations[0]
  const since = p.activations[p.activations.length - 1]
  return (
    <div className="stack" data-cat={next?.category} style={{ gap: 16 }}>
      <Top title={p.name} backTo="/reeksen"><a className="icon-btn on-bg" aria-label="Reeks bewerken" href={`#/reeksen/${p.id}/bewerken`}><Icon n="edit" size={22} /></a></Top>
      <div className="row"><Tag tone={on ? 'good' : 'ok'}>{STATUS_NAMES[p.status]}</Tag>{on && since && <span className="sub">sinds {fmtDate(since.from)}</span>}</div>
      {p.description && <p>{p.description}</p>}
      {on ? <div className="btns">
        <button className="btn soft" style={{ background: 'var(--surface)' }} onClick={async () => { await changePlan(p.id, (x) => stop(x, 'paused')); toast('Reeks gepauzeerd') }}><Icon n="pause" size={20} />Pauzeren</button>
        <button className="btn soft" style={{ background: 'var(--surface)' }} onClick={async () => { if (await confirmDialog({ title: 'Reeks beëindigen?', body: 'Je voortgang en historiek blijven bewaard. Je kan de reeks later opnieuw activeren.', ok: 'Beëindigen' })) { await changePlan(p.id, (x) => stop(x, 'ended')); toast('Reeks beëindigd') } }}>Beëindigen</button>
      </div> : <button className="btn big" onClick={async () => { await activatePlan(p.id); toast(`${p.name} is nu actief`) }}><Icon n="play" size={22} />{p.log.length || p.activations.length ? 'Verdergaan met deze reeks' : 'Reeks activeren'}</button>}
      <div className="stats"><div className="stat"><span className="lbl">Volgende</span><span className="val" style={{ fontSize: '1.2rem' }}>{next?.name ?? '–'}</span></div>
        <div className="stat"><span className="lbl">Positie</span><span className="val">{position(p)}<small>van {p.items.length}</small></span></div>
        <div className="stat"><span className="lbl">Afgewerkte sessies</span><span className="val">{p.log.length}</span></div>
        <div className="stat"><span className="lbl">Ronde</span><span className="val">{p.round}</span></div></div>
      <section className="stack"><h2>Volgorde</h2>
        <ol className="card flush steps-list">{p.items.map((i, k) => {
          const w = by.get(i.programId)
          const now = i.id === cur?.id
          return (
            <li key={i.id} data-cat={w?.category} className={now ? 'now' : k < at ? 'past' : ''} aria-current={now ? 'step' : undefined}><span className="nr">{k < at ? <Icon n="check" size={18} /> : k + 1}</span>
              <span className="grow" style={{ flex: 1, minWidth: 0 }}><strong>{w?.name ?? 'Verwijderde training'}</strong><br /><span className="sub">{now ? 'Volgende training' : k < at ? 'Klaar in deze ronde' : w ? CATEGORY_LABEL[w.category] : ''}</span></span>
              {now ? w && <a className="btn cat small" href={`#/schema/${encodeURIComponent(w.id)}`}>Openen</a>
                : <button className="btn soft small" aria-label={`Verdergaan bij ${w?.name}, plaats ${k + 1}`} onClick={async () => { await changePlan(p.id, (x) => ({ ...x, cursor: i.id })); toast(`Volgende training: ${w?.name}`) }}>Hierheen</button>}</li>
          )
        })}</ol></section>
      <div className="btns">
        <button className="btn soft" style={{ background: 'var(--surface)' }} onClick={async () => { if (await confirmDialog({ title: 'Opnieuw beginnen?', body: `Je begint weer bij ${by.get(p.items[0].programId)?.name}. Je historiek blijft bewaard.`, ok: 'Opnieuw beginnen' })) { await changePlan(p.id, (x) => restart(x)); toast('Reeks begint opnieuw') } }}><Icon n="repeat" size={20} />Opnieuw starten</button>
        <button className="btn soft" style={{ background: 'var(--surface)' }} onClick={async () => { const c = duplicatePlan(p, `${p.name} (kopie)`); await db.plans.add(c); go(`/reeksen/${c.id}`); go(`/reeksen/${c.id}/bewerken`) }}><Icon n="copy" size={20} />Dupliceren</button>
      </div>
      <section className="card"><h2>Voortgang</h2><table><tbody>
        <tr><td>Aangemaakt</td><td className="r">{p.createdAt.startsWith('2000') ? 'Standaardreeks' : fmtDate(p.createdAt)}</td></tr>
        <tr><td>Eerste keer geactiveerd</td><td className="r">{first ? fmtDate(first.from) : 'Nog niet'}</td></tr>
        <tr><td>Laatst uitgevoerd</td><td className="r">{last ? `${last.title}, ${fmtDate(last.at)}` : 'Nog niets'}</td></tr></tbody></table>
        {p.log.length > 0 && <details><summary style={{ cursor: 'pointer', minHeight: 32 }}>Alle sessies in deze reeks ({p.log.length})</summary><div className="list">{[...p.log].reverse().map((l) => <a key={l.sessionId} className="item" style={{ padding: '8px 0', minHeight: 48 }} href={`#/historiek/${l.sessionId}`}><span className="grow">{l.title}</span><span className="sub">{fmtDate(l.at)}</span><Icon n="chev" size={18} className="chev" /></a>)}</div></details>}
      </section>
      <button className="btn danger" onClick={async () => { if (await confirmDialog({ title: `${p.name} verwijderen?`, body: 'De reeks en haar voortgang verdwijnen. Je trainingen en historiek blijven bestaan.', ok: 'Verwijderen', danger: true })) { await changePlan(p.id, (x) => ({ ...stop(x, 'ended'), deletedAt: nowIso() })); toast('Reeks verwijderd'); back('/reeksen') } }}>Reeks verwijderen</button>
    </div>
  )
}

export function PlanEdit({ id }: { id: string }) {
  const p = useLiveQuery(async () => (id === 'nieuw' ? newPlan() : (await db.plans.get(id)) ?? null), [id])
  const programs = usePrograms()
  if (p === undefined || !programs) return null
  if (!p || p.deletedAt) return <><Top title="Trainingsreeks" backTo="/reeksen" /><Note tone="warn">Deze reeks bestaat niet meer.</Note></>
  return <PlanForm init={p} fresh={id === 'nieuw'} programs={programs} />
}

function PlanForm({ init, fresh, programs }: { init: Plan; fresh: boolean; programs: Program[] }) {
  const [p] = useState(init)
  const [name, setName] = useState(p.name)
  const [description, setDescription] = useState(p.description)
  const [items, setItems] = useState(p.items)
  const [err, setErr] = useState('')
  const [pick, setPick] = useState(false)
  const by = new Map(programs.map((x) => [x.id, x]))
  const home = fresh ? '/reeksen' : `/reeksen/${p.id}`
  const dirty = name !== p.name || description !== p.description || items !== p.items
  const move = (i: number, d: number) => { const n = [...items]; [n[i], n[i + d]] = [n[i + d], n[i]]; setItems(n) }
  const leave = async () => { if (!dirty || (await confirmDialog({ title: 'Wijzigingen weggooien?', body: 'Je hebt de reeks nog niet bewaard.', ok: 'Weggooien', danger: true }))) back(home) }
  const save = async () => {
    try { await savePlan({ ...p, name, description, items }) } catch (e) { if (!(e instanceof ValidationError)) throw e; setErr(e.message); return }
    toast('Reeks bewaard')
    if (fresh) go(`/reeksen/${p.id}`, true); else back(home)
  }
  return (
    <>
      <header className="top"><button className="icon-btn on-bg" aria-label="Terug" onClick={leave}><Icon n="back" /></button><h1>{fresh ? 'Nieuwe reeks' : 'Reeks bewerken'}</h1></header>
      <section className="card" style={{ gap: 16 }}>
        <div className="field"><label htmlFor="p-name">Naam</label><input id="p-name" className="input" value={name} maxLength={60} placeholder="Bv. Winterreeks" onChange={(e) => { setName(e.target.value); setErr('') }} /></div>
        <div className="field"><label htmlFor="p-desc">Beschrijving <small>optioneel</small></label><textarea id="p-desc" className="input" style={{ minHeight: 64 }} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
      </section>
      <section className="stack"><div className="between"><h2>Trainingen in volgorde</h2><span className="sub">{plural(items.length, 'training', 'trainingen')}</span></div>
        {items.length > 0 && <ol className="card flush steps-list">{items.map((i, k) => {
          const w = by.get(i.programId)
          return (
            <li key={i.id} data-cat={w?.category} style={{ paddingRight: 4, gap: 8 }}><span className="nr">{k + 1}</span><span style={{ flex: 1, minWidth: 0 }}><strong>{w?.name ?? 'Verwijderde training'}</strong>{!fresh && i.id === p.cursor && <><br /><span className="sub">Volgende training</span></>}</span>
              <button className="icon-btn" aria-label={`${w?.name}, plaats ${k + 1}, omhoog`} disabled={!k} style={{ opacity: k ? 1 : 0.3 }} onClick={() => move(k, -1)}><Icon n="up" /></button>
              <button className="icon-btn" aria-label={`${w?.name}, plaats ${k + 1}, omlaag`} disabled={k === items.length - 1} style={{ opacity: k === items.length - 1 ? 0.3 : 1 }} onClick={() => move(k, 1)}><Icon n="down" /></button>
              <button className="icon-btn" aria-label={`${w?.name}, plaats ${k + 1}, verwijderen`} onClick={() => setItems(items.filter((x) => x.id !== i.id))}><Icon n="trash" size={21} /></button></li>
          )
        })}</ol>}
        <button className="btn soft" style={{ background: 'var(--surface)' }} onClick={() => setPick(true)}><Icon n="plus" size={20} />Trainingen toevoegen</button></section>
      {!fresh && <p className="sub">Je voortgang blijft behouden. Haal je de volgende training weg, dan schuift de reeks door naar de training die erna komt.</p>}
      <Err>{err}</Err>
      <div className="dock"><div><button className="btn big" onClick={save}>Reeks bewaren</button></div></div>
      {pick && <ProgramPicker programs={programs} onClose={() => setPick(false)} onDone={(ids) => { setItems([...items, ...ids.map((programId) => ({ id: uid(), programId }))]); setErr(''); setPick(false) }} />}
    </>
  )
}

function ProgramPicker({ programs, onDone, onClose }: { programs: Program[]; onDone: (ids: string[]) => void; onClose: () => void }) {
  const [ids, setIds] = useState<string[]>([])
  const groups: [string, Program[]][] = [['Mijn trainingen', programs.filter((p) => p.kind === 'custom')], ['Standaardtrainingen', programs.filter((p) => p.kind === 'standard')]]
  return (
    <Sheet title="Trainingen toevoegen" onClose={onClose}>
      <p className="sub">Tik in de volgorde die je wil. Dezelfde training mag meermaals.</p>
      {groups.map(([g, list]) => list.length > 0 && <section key={g} className="stack tight"><h3>{g}</h3><div className="list" style={{ margin: '0 -20px' }}>{list.map((p) => {
        const n = ids.filter((x) => x === p.id).length
        return <button key={p.id} className="item" data-cat={p.category} onClick={() => setIds([...ids, p.id])}><span className="mark" /><span className="grow"><strong>{p.name}</strong>{p.description && <span className="sub">{p.description}</span>}</span>{n > 0 ? <Tag tone="good">{n} ×</Tag> : <Icon n="plus" size={20} className="chev" />}</button>
      })}</div></section>)}
      <div className="sheet-foot"><div className="btns">{ids.length > 0 && <button className="btn soft" onClick={() => setIds(ids.slice(0, -1))}>Laatste ongedaan</button>}<button className="btn" disabled={!ids.length} onClick={() => onDone(ids)}>{ids.length ? `${plural(ids.length, 'training', 'trainingen')} toevoegen` : 'Kies trainingen'}</button></div></div>
    </Sheet>
  )
}
