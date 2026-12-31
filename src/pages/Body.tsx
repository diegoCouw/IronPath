import { useState } from 'react'
import { db } from '../db/db'
import type { Measurement, Settings } from '../db/types'
import { SOURCES } from '../data/references'
import { ageOn, bmi, diff, fatMass, leanMass, METRICS, rateBmi, rateBodyFat, rateWaist, references, type Diff, type MetricKey } from '../lib/body'
import { back } from '../lib/router'
import { useMeasurements, useSettings } from '../lib/store'
import { fmtDate, fmtLong, isValidDate, localDate, nowIso, num, parseDate, parseNum, signed, uid } from '../lib/util'
import { Err, Note, NumInput, Seg, Tag, Top } from '../ui/bits'
import { LineChart } from '../ui/Chart'
import { confirmDialog, toast } from '../ui/feedback'
import { Icon } from '../ui/Icon'

type Range = 'all' | '3' | '6' | '12'

/** Verschil in de eigen eenheid. Bij vetpercentage zijn dat procentpunten, nooit "%". */
export function Delta({ k, d, suffix, neutral }: { k: MetricKey; d: Diff | null; suffix: string; neutral?: boolean }) {
  if (!d) return null
  const r = Number(d.abs.toFixed(1))
  const b = METRICS[k].better
  const tone = neutral || r === 0 || b === 0 ? '' : Math.sign(r) === b ? 'good' : 'bad'
  const unit = k === 'fatPct' && Math.abs(r) !== 1 ? 'procentpunten' : METRICS[k].diffUnit
  return <span className={`delta ${tone}`}><b>{signed(d.abs)} {unit}</b> {suffix}</span>
}

export function BodyStats({ m, all, settings, compact }: { m: Measurement; all: Measurement[]; settings: Settings; compact?: boolean }) {
  const stat = (k: MetricKey) => {
    const v = METRICS[k].get(m)
    if (v === null) return null
    const { prev, first } = references(k, all, m)
    return (
      <div className="stat" key={k}><span className="lbl">{METRICS[k].label}</span><span className="val">{num(v, 1, 1)}<small>{METRICS[k].unit}</small></span>
        <Delta k={k} d={diff(k, m, prev)} suffix="sinds vorige" />
        {!compact && first && first.id !== prev?.id && <Delta k={k} d={diff(k, m, first)} suffix="sinds eerste" />}
      </div>
    )
  }
  const v = settings.heightCm ? bmi(m.weightKg, settings.heightCm) : null
  return <div className="stats">{(['weight', 'fatPct', 'fatMass', 'leanMass'] as const).map(stat)}{!compact && stat('waist')}
    {!compact && v !== null && <div className="stat" style={m.waistCm === null ? { gridColumn: '1 / -1' } : undefined}><span className="lbl">BMI</span><span className="val">{num(v, 1, 1)}</span><span className="delta">zegt niets over spier of vet</span></div>}</div>
}

/** Evolutie tegenover de meting van ongeveer drie maanden terug (of de oudste binnen die periode). */
function trendRef(all: Measurement[], cur: Measurement): Measurement | undefined {
  const d = parseDate(cur.date)
  const from = localDate(new Date(d.getFullYear(), d.getMonth() - 3, d.getDate() - 10))
  return all.find((m) => m.date >= from && m.date < cur.date)
}

export function StatusCard({ m, all, settings }: { m: Measurement; all: Measurement[]; settings: Settings }) {
  const [open, setOpen] = useState(false)
  const age = settings.birthDate ? ageOn(settings.birthDate, parseDate(m.date)) : null
  const fat = age !== null ? rateBodyFat(m.bodyFatPct, settings.refSex, age) : null
  const b = settings.heightCm ? bmi(m.weightKg, settings.heightCm) : null
  const bmiR = b !== null ? rateBmi(b, age) : null
  const waist = m.waistCm !== null ? rateWaist(m.waistCm, settings.refSex) : null
  const ref = trendRef(all, m)
  const LV = ['Onvoldoende', 'Gemiddeld', 'Goed', 'Zeer goed', 'Uitstekend']
  const trend = (k: MetricKey) => {
    const d = diff(k, m, ref)
    if (!d) return null
    const r = Number(d.abs.toFixed(1))
    return <tr key={k}><td>{METRICS[k].label}</td><td className="r"><Delta k={k} d={d} suffix="" />{r === 0 && <span className="sub"> stabiel</span>}</td></tr>
  }
  return (
    <section className="card" data-tone={fat?.tone ?? 'ok'} aria-label="Fysieke status">
      <div className="between"><h2>Fysieke status</h2>{fat && <Tag tone={fat.tone}>{fat.label}</Tag>}</div>
      {fat ? <>
        <div className="stack tight">
          <div className="scale" aria-hidden="true">{LV.map((l, i) => <span key={l} className={i + 1 === fat.level ? 'on' : ''} />)}{LV.map((l, i) => <small key={l} className={i + 1 === fat.level ? 'on' : ''}>{l}</small>)}</div>
        </div>
        <p>Je vetpercentage van {num(m.bodyFatPct, 1, 1)} % valt in de groep “{fat.label.toLowerCase()}” voor {settings.refSex === 'm' ? 'mannen' : 'vrouwen'} van {age} jaar. {fat.detail}</p>
      </> : <Note>{age === null ? 'Vul je geboortedatum in bij Instellingen om je vetpercentage te beoordelen.' : 'De referentietabel voor vetpercentage begint bij 20 jaar, dus er is geen beoordeling.'}</Note>}
      <table><tbody>
        {waist && <tr><td>Tailleomtrek<br /><span className="sub">{waist.detail}</span></td><td className="r"><Tag tone={waist.tone}>{waist.label}</Tag></td></tr>}
        {bmiR && b !== null && <tr><td>BMI {num(b, 1, 1)}<br /><span className="sub">{bmiR.detail}</span></td><td className="r"><Tag tone="ok">{bmiR.label}</Tag></td></tr>}
      </tbody></table>
      {ref && <div className="stack tight"><h3>Evolutie sinds {fmtDate(ref.date)}</h3><table><tbody>{(['weight', 'fatMass', 'leanMass', 'waist'] as const).map(trend)}</tbody></table></div>}
      <p className="sub">Dit zijn indicatieve referentiewaarden en geen medische diagnose.</p>
      <button className="btn line small" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Uitleg verbergen' : 'Uitleg en bronnen'}</button>
      {open && <div className="stack">
        {fat && <table><thead><tr><th>Categorie</th><th className="r">Vetpercentage, {age} jaar</th></tr></thead><tbody>
          <tr><td>Uitstekend</td><td className="r">tot {num(fat.bounds[0], 1, 1)} %</td></tr><tr><td>Zeer goed</td><td className="r">tot {num(fat.bounds[1], 1, 1)} %</td></tr>
          <tr><td>Goed</td><td className="r">tot {num(fat.bounds[2], 1, 1)} %</td></tr><tr><td>Gemiddeld</td><td className="r">tot {num(fat.bounds[3], 1, 1)} %</td></tr>
          <tr><td>Onvoldoende</td><td className="r">meer dan {num(fat.bounds[3], 1, 1)} %</td></tr></tbody></table>}
        <p className="sub">Je vetpercentage weegt het zwaarst. BMI staat er enkel ter informatie bij: iemand met veel spiermassa kan een hoge BMI hebben en toch weinig vet. Meet altijd op dezelfde manier en op hetzelfde moment, want elk toestel meet anders.</p>
        <ul className="stack tight">{SOURCES.map((s) => <li key={s.what} className="sub"><strong>{s.what}:</strong> {s.text}</li>)}</ul>
      </div>}
    </section>
  )
}

export function BodyPage() {
  const all = useMeasurements()
  const settings = useSettings()
  const [range, setRange] = useState<Range>('all')
  const [extra, setExtra] = useState<MetricKey>('fatMass')
  if (!all || !settings) return null
  const last = all[all.length - 1]
  const now = new Date()
  const from = range === 'all' ? '' : localDate(new Date(now.getFullYear(), now.getMonth() - Number(range), now.getDate()))
  const shown = all.filter((m) => m.date >= from)
  const chart = (k: MetricKey) => {
    const pts = shown.flatMap((m) => { const v = METRICS[k].get(m); return v === null ? [] : [{ id: m.id, date: m.date, value: v }] })
    return pts.length ? <LineChart key={k + range} points={pts} unit={METRICS[k].unit} diffUnit={METRICS[k].diffUnit === 'procentpunt' ? 'procentpunten' : METRICS[k].diffUnit} label={METRICS[k].label} />
      : <p className="sub">Geen metingen {k === 'waist' ? 'van je tailleomtrek ' : ''}in deze periode.</p>
  }
  return (
    <>
      <Top title="Metingen"><a className="btn small" href="#/metingen/nieuw"><Icon n="plus" size={20} />Meting</a></Top>
      {!last ? (
        <div className="card empty"><Icon n="body" size={40} /><h2>Nog geen metingen</h2><p>Voeg je gewicht en vetpercentage toe. Eén keer per maand volstaat om je evolutie te zien.</p><a className="btn" href="#/metingen/nieuw">Eerste meting toevoegen</a></div>
      ) : <>
        <p className="sub">Laatste meting op {fmtLong(last.date)}</p>
        <BodyStats m={last} all={all} settings={settings} />
        <StatusCard m={last} all={all} settings={settings} />
        <Seg label="Periode" value={range} onChange={setRange} options={[['3', '3 mnd'], ['6', '6 mnd'], ['12', '12 mnd'], ['all', 'Alles']]} />
        <section className="card"><h2>Gewicht</h2>{chart('weight')}</section>
        <section className="card"><h2>Vetpercentage</h2>{chart('fatPct')}</section>
        <section className="card"><h2>{METRICS[extra].label}</h2>
          <Seg label="Kies een meetwaarde" value={extra} onChange={setExtra} options={[['fatMass', 'Vetmassa'], ['leanMass', 'Vetvrij'], ['waist', 'Taille']]} />
          {chart(extra)}</section>
        <section className="stack"><h2>Alle metingen</h2>
          <div className="card flush list">{[...all].reverse().map((m) => {
            const { prev } = references('weight', all, m)
            return <a key={m.id} className="item" href={`#/metingen/${m.id}`}><span className="grow"><strong>{fmtDate(m.date)}</strong>
              <span className="sub tnum">{num(m.weightKg, 1, 1)} kg, {num(m.bodyFatPct, 1, 1)} % vet{m.waistCm !== null && `, taille ${num(m.waistCm)} cm`}</span>
              <span className="sub tnum">Vetmassa {num(fatMass(m.weightKg, m.bodyFatPct), 1, 1)} kg, vetvrij {num(leanMass(m.weightKg, m.bodyFatPct), 1, 1)} kg</span></span>
              {prev && <span className="sub tnum">{signed(m.weightKg - prev.weightKg)} kg</span>}<Icon n="chev" size={18} className="chev" /></a>
          })}</div></section>
      </>}
    </>
  )
}

export function MeasurementForm({ id }: { id: string }) {
  const all = useMeasurements()
  if (!all) return null
  const cur = all.find((m) => m.id === id)
  if (id !== 'nieuw' && !cur) return <><Top title="Meting" backTo="/metingen" /><Note tone="warn">Deze meting bestaat niet meer.</Note></>
  return <Form cur={cur} all={all} />
}

function Form({ cur, all }: { cur?: Measurement; all: Measurement[] }) {
  const s = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))
  const [date, setDate] = useState(cur?.date ?? localDate())
  const [kg, setKg] = useState(s(cur?.weightKg))
  const [fat, setFat] = useState(s(cur?.bodyFatPct))
  const [waist, setWaist] = useState(s(cur?.waistCm))
  const [errs, setErrs] = useState<Record<string, string | undefined>>({})
  const last = all[all.length - 1]
  const inRange = (t: string, lo: number, hi: number, msg: string) => { const n = parseNum(t); return n === null || Number.isNaN(n) || n < lo || n > hi ? msg : undefined }
  const w = parseNum(kg)
  const f = parseNum(fat)
  const preview = w && f !== null && !Number.isNaN(w) && !Number.isNaN(f) && f <= 100 ? { fat: fatMass(w, f), lean: leanMass(w, f) } : null

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const e = {
      date: !isValidDate(date) ? 'Kies een geldige datum.' : date > localDate() ? 'De datum ligt in de toekomst.' : undefined,
      kg: inRange(kg, 25, 400, 'Vul je gewicht in, tussen 25 en 400 kg.'),
      fat: inRange(fat, 2, 70, 'Vul je vetpercentage in, tussen 2 en 70 %.'),
      waist: waist.trim() ? inRange(waist, 40, 250, 'Vul een omtrek tussen 40 en 250 cm in, of laat dit leeg.') : undefined,
    }
    setErrs(e)
    if (Object.values(e).some(Boolean)) return
    const other = all.find((m) => m.date === date && m.id !== cur?.id)
    if (other && !(await confirmDialog({ title: 'Al een meting op deze dag', body: `Op ${fmtDate(date)} staat al een meting van ${num(other.weightKg, 1, 1)} kg. Wil je er nog een bewaren?`, ok: 'Toch bewaren' }))) return
    const t = nowIso()
    await db.measurements.put({ id: cur?.id ?? uid(), date, weightKg: w!, bodyFatPct: f!, waistCm: parseNum(waist), createdAt: cur?.createdAt ?? t, updatedAt: t })
    toast(cur ? 'Meting aangepast' : 'Meting bewaard')
    back('/metingen')
  }
  const remove = async () => {
    if (!(await confirmDialog({ title: 'Meting verwijderen?', body: `De meting van ${fmtDate(cur!.date)} verdwijnt uit je grafieken.`, ok: 'Verwijderen', danger: true }))) return
    await db.measurements.delete(cur!.id)
    toast('Meting verwijderd')
    back('/metingen')
  }
  return (
    <>
      <Top title={cur ? 'Meting aanpassen' : 'Nieuwe meting'} backTo="/metingen">{cur && <button className="icon-btn on-bg" aria-label="Meting verwijderen" onClick={remove}><Icon n="trash" /></button>}</Top>
      <form id="mform" className="card" style={{ gap: 18 }} onSubmit={submit} noValidate>
        <div className="field"><label htmlFor="m-date">Datum</label><input id="m-date" type="date" className="input" value={date} max={localDate()} onChange={(e) => setDate(e.target.value)} aria-invalid={!!errs.date} /><Err>{errs.date}</Err></div>
        <NumInput label="Gewicht" unit="kg" value={kg} onChange={setKg} error={errs.kg} placeholder={cur ? '' : s(last?.weightKg)} />
        <NumInput label="Vetpercentage" unit="%" value={fat} onChange={setFat} error={errs.fat} placeholder={cur ? '' : s(last?.bodyFatPct)} />
        <NumInput label="Tailleomtrek" hint="optioneel" unit="cm" value={waist} onChange={setWaist} error={errs.waist} placeholder={cur ? '' : s(last?.waistCm)} />
        {preview && <p className="sub tnum">Vetmassa {num(preview.fat, 1, 1)} kg, vetvrije massa {num(preview.lean, 1, 1)} kg</p>}
      </form>
      <div className="dock"><div><button className="btn big" form="mform">Meting bewaren</button></div></div>
    </>
  )
}
