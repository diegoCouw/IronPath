import { scaleLinear, scaleTime } from 'd3-scale'
import { line } from 'd3-shape'
import { useEffect, useId, useRef, useState } from 'react'
import { fmtDate, num, parseDate, signed } from '../lib/util'

export interface Point { id: string; date: string; value: number }

const tick = (d: Date, long: boolean, withDay: boolean) =>
  new Intl.DateTimeFormat('nl-BE', withDay ? { day: 'numeric', month: 'short' } : long ? { month: 'short', year: '2-digit' } : { month: 'short' }).format(d)

/** Lijngrafiek met datumas. Tik of sleep om een meting te kiezen; pijltjestoetsen werken ook. */
export function LineChart({ points, unit, diffUnit, label, digits = 1 }: { points: Point[]; unit: string; diffUnit: string; label: string; digits?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(340)
  const [sel, setSel] = useState<string | null>(null)
  const hint = useId()
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width)))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])
  const H = 196
  const m = { t: 12, r: 14, b: 26, l: 40 }
  const ds = points.map((p) => parseDate(p.date))
  const vs = points.map((p) => p.value)
  const lo = Math.min(...vs)
  const hi = Math.max(...vs)
  const padv = Math.max((hi - lo) * 0.15, digits ? 0.5 : 1)
  const y = scaleLinear([Math.max(0, lo - padv), hi + padv], [H - m.b, m.t]).nice(4)
  const one = 86400000
  const x0 = +ds[0]
  const x1 = +ds[ds.length - 1]
  const x = scaleTime(x1 - x0 < one ? [x0 - 15 * one, x1 + 15 * one] : [x0, x1], [m.l + 6, w - m.r])
  const span = (x1 - x0) / one
  const xt: Date[] = []
  for (const t of x.ticks(Math.max(2, Math.min(6, Math.floor(w / 72))))) if (x(t) > m.l + 12 && x(t) < w - 20 && (!xt.length || x(t) - x(xt[xt.length - 1]) > 54)) xt.push(t)
  const i = Math.max(0, sel ? points.findIndex((p) => p.id === sel) : points.length - 1)
  const cur = points[i] ?? points[points.length - 1]
  const prev = points[i - 1]
  const pick = (clientX: number) => {
    const px = clientX - box.current!.getBoundingClientRect().left
    let best = 0
    ds.forEach((d, k) => { if (Math.abs(x(d) - px) < Math.abs(x(ds[best]) - px)) best = k })
    setSel(points[best].id)
  }
  const cx = x(parseDate(cur.date))
  const cy = y(cur.value)
  const yt = y.ticks(4)
  return (
    <div className="stack tight">
      <div className="readout" aria-live="polite">
        <b>{num(cur.value, digits, digits ? 1 : 0)} {unit}</b>
        <span className="sub">{fmtDate(cur.date)}{prev && <>, {signed(cur.value - prev.value, digits)} {diffUnit}</>}</span>
      </div>
      <div ref={box} className="chart" tabIndex={0} role="application" aria-label={`Grafiek ${label}, ${points.length} metingen`} aria-describedby={hint}
        onPointerDown={(e) => pick(e.clientX)} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) pick(e.clientX) }}
        onKeyDown={(e) => {
          const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
          if (d) { e.preventDefault(); setSel(points[Math.min(points.length - 1, Math.max(0, i + d))].id) }
        }}>
        <span id={hint} className="vh">Gebruik de pijltjestoetsen om metingen te bekijken.</span>
        <svg height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true">
          {yt.map((t) => <g key={t}><path d={`M${m.l},${y(t)}H${w - m.r}`} stroke="var(--line)" /><text x={m.l - 8} y={y(t) + 4} textAnchor="end">{num(t, 1)}</text></g>)}
          {xt.map((t) => <text key={+t} x={x(t)} y={H - 6} textAnchor="middle">{tick(t, span > 330, span < 75)}</text>)}
          <path d={`M${cx},${m.t}V${H - m.b}`} stroke="var(--ink2)" strokeWidth="1" />
          <path d={line<number>((k) => x(ds[k]), (k) => y(vs[k]))(points.map((_, k) => k)) ?? ''} fill="none" stroke="var(--series)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
          {points.length <= 40 && points.map((p, k) => <circle key={p.id} cx={x(ds[k])} cy={y(p.value)} r="4.2" fill="var(--series)" stroke="var(--surface)" strokeWidth="2" />)}
          <circle cx={cx} cy={cy} r="7.5" fill="var(--series)" stroke="var(--surface)" strokeWidth="3" />
        </svg>
      </div>
    </div>
  )
}

/** Kolommen: trainingen per week */
export function WeekBars({ data }: { data: { label: string; n: number; title: string }[] }) {
  const max = Math.max(4, ...data.map((d) => d.n))
  const W = 320
  const H = 92
  const bw = W / data.length
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} role="img" aria-label={data.map((d) => `${d.title}: ${d.n}`).join(', ')} style={{ display: 'block', width: '100%' }}>
      <path d={`M0,${H}H${W}`} stroke="var(--line)" />
      {data.map((d, i) => {
        const h = (d.n / max) * (H - 18)
        const x = i * bw + (bw - 22) / 2
        const cur = i === data.length - 1
        return (
          <g key={i}><title>{`${d.title}: ${d.n}`}</title>
            {d.n > 0 && <path d={`M${x},${H}V${H - h + 4}q0,-4 4,-4h14q4,0 4,4V${H}Z`} fill={cur ? 'var(--ink)' : 'var(--art-steel)'} />}
            {d.n > 0 && <text x={x + 11} y={H - h - 5} textAnchor="middle" fontSize="12" fontWeight="640" fill="var(--ink)">{d.n}</text>}
            <text x={x + 11} y={H + 14} textAnchor="middle" fontSize="11" fill="var(--ink2)">{d.label}</text>
          </g>
        )
      })}
    </svg>
  )
}
