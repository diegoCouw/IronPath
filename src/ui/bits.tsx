import { useId, type ReactNode } from 'react'
import { back } from '../lib/router'
import type { Tone } from '../data/references'
import { parseNum } from '../lib/util'
import { Icon } from './Icon'

export function Top({ title, backTo, onBack, children }: { title: string; backTo?: string; /** in plaats van meteen terug te gaan */ onBack?: () => void; children?: ReactNode }) {
  return <header className="top">{backTo !== undefined && <button className="icon-btn on-bg" aria-label="Terug" onClick={onBack ?? (() => back(backTo))}><Icon n="back" /></button>}<h1>{title}</h1>{children}</header>
}

export function Note({ tone, icon, children }: { tone?: 'warn' | 'bad' | 'good'; icon?: string; children: ReactNode }) {
  return <div className={`note ${tone ?? ''}`} role={tone === 'bad' ? 'alert' : undefined}><Icon n={icon ?? (tone === 'warn' || tone === 'bad' ? 'warn' : tone === 'good' ? 'check' : 'info')} size={22} /><div>{children}</div></div>
}

export const Tag = ({ tone, children }: { tone: Tone; children: ReactNode }) => <span className={`tag ${tone}`}>{children}</span>
export const Err = ({ children }: { children?: ReactNode }) => (children ? <p className="err" role="alert"><Icon n="warn" size={18} />{children}</p> : null)

export function Seg<T extends string | number>({ value, options, onChange, label, wrap }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string; wrap?: boolean }) {
  return <div className={`seg ${wrap ? 'wrap' : ''}`} role="group" aria-label={label}>{options.map(([v, l]) => <button type="button" key={String(v)} aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}</div>
}

/** Decimaal veld dat komma en punt aanvaardt; de tekst blijft bij de ouder. */
export function NumInput({ label, hint, unit, value, onChange, error, placeholder, integer }: {
  label: string; hint?: string; unit?: string; value: string; onChange: (v: string) => void; error?: string; placeholder?: string; integer?: boolean
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label} {hint && <small>{hint}</small>}</label>
      <div className="with-unit">
        <input id={id} className="input" type="text" inputMode={integer ? 'numeric' : 'decimal'} autoComplete="off" value={value} placeholder={placeholder}
          aria-invalid={!!error} onChange={(e) => onChange(e.target.value)} />
        {unit && <em>{unit}</em>}
      </div>
      <Err>{error}</Err>
    </div>
  )
}

/** Groot invoerveld met min en plus, voor tijdens het trainen */
export function Stepper({ label, text, onText, step, placeholder, bad, integer }: { label: string; text: string; onText: (t: string) => void; step: number; placeholder?: string; bad?: boolean; integer?: boolean }) {
  const bump = (d: number) => {
    const cur = parseNum(text) ?? parseNum(placeholder ?? '') ?? 0
    const v = Math.max(0, Math.round(((Number.isNaN(cur) ? 0 : cur) + d) * 100) / 100)
    onText(String(v).replace('.', ','))
  }
  return (
    <div className={`step ${bad ? 'bad' : ''}`}>
      <button type="button" aria-label={`${label} verlagen`} tabIndex={-1} onClick={() => bump(-step)}><Icon n="minus" size={20} /></button>
      <input type="text" inputMode={integer ? 'numeric' : 'decimal'} autoComplete="off" aria-label={label} aria-invalid={bad} value={text} placeholder={placeholder}
        onFocus={(e) => e.target.select()} onChange={(e) => onText(e.target.value)} />
      <button type="button" aria-label={`${label} verhogen`} tabIndex={-1} onClick={() => bump(step)}><Icon n="plus" size={20} /></button>
    </div>
  )
}
