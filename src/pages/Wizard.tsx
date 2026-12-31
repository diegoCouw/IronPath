import { lazy, Suspense, useRef, useState } from 'react'
import { saveSettings, cleanName } from '../db/repo'
import type { Settings } from '../db/types'
import { nowIso, parseNum, localDate } from '../lib/util'
import { Err, NumInput, Seg } from '../ui/bits'
import { toast } from '../ui/feedback'
import { Icon } from '../ui/Icon'
import { Logo } from '../ui/Logo'
import { checkBirth, checkHeight } from './profile'

const ImportSheet = lazy(() => import('./Import').then((m) => ({ default: m.ImportSheet })))

export function Wizard({ settings }: { settings: Settings }) {
  const [name, setName] = useState(settings.username)
  const [birth, setBirth] = useState(settings.birthDate ?? '')
  const [height, setHeight] = useState('')
  const [sex, setSex] = useState<'m' | 'v'>(settings.refSex)
  const [errs, setErrs] = useState<Record<string, string | undefined>>({})
  const [file, setFile] = useState<File | null>(null)
  const pick = useRef<HTMLInputElement>(null)

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const e = { name: cleanName(name) ? undefined : 'Vul een gebruikersnaam in om verder te gaan.', birth: checkBirth(birth), height: checkHeight(height) }
    setErrs(e)
    if (Object.values(e).some(Boolean)) return
    await saveSettings({ username: name, birthDate: birth || null, heightCm: parseNum(height), refSex: sex, setupDone: true, firstUseAt: nowIso() })
    toast('Klaar, je kan beginnen')
  }
  return (
    <main className="wizard">
      <div className="wordmark"><Logo size={48} />IronPath</div>
      <div className="stack tight"><h1>Stel je logboek in</h1><p className="sub">Je gegevens blijven op dit toestel. Er is geen account en er wordt niets doorgestuurd.</p></div>
      <form className="stack" style={{ gap: 18 }} onSubmit={submit} noValidate>
        <div className="field"><label htmlFor="w-name">Gebruikersnaam</label>
          <input id="w-name" className="input" value={name} maxLength={60} autoComplete="given-name" aria-invalid={!!errs.name} onChange={(e) => setName(e.target.value)} />
          <Err>{errs.name}</Err></div>
        <div className="field"><label htmlFor="w-birth">Geboortedatum <small>voor je leeftijd</small></label>
          <input id="w-birth" className="input" type="date" value={birth} max={localDate()} min="1900-01-01" aria-invalid={!!errs.birth} onChange={(e) => setBirth(e.target.value)} />
          <Err>{errs.birth}</Err></div>
        <NumInput label="Lengte" hint="voor je BMI" unit="cm" value={height} onChange={setHeight} error={errs.height} />
        <div className="field"><span>Referentie voor vetpercentage</span>
          <Seg label="Referentie voor vetpercentage" value={sex} onChange={setSex} options={[['m', 'Man'], ['v', 'Vrouw']]} />
          <small>Je kan dit later altijd aanpassen in Instellingen.</small></div>
        <button className="btn big">Beginnen</button>
      </form>
      <button className="btn line" onClick={() => pick.current?.click()}><Icon n="upload" size={20} />Ik heb al een back-up</button>
      <input ref={pick} type="file" accept=".json,application/json" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = '' }} />
      {file && <Suspense><ImportSheet file={file} fresh onClose={() => setFile(null)} /></Suspense>}
    </main>
  )
}
