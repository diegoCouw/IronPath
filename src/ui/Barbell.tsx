/** Voortgang als halter: elke afgewerkte oefening legt een schijf op de stang. */
export type PlateState = 'open' | 'busy' | 'done' | 'skipped'
export function Barbell({ plates, label, height = 64 }: { plates: PlateState[]; label: string; height?: number }) {
  const n = Math.max(plates.length, 1)
  const W = 320
  const H = height
  const x0 = 26
  const step = Math.min(44, (W - x0 - 46) / n)
  const w = Math.min(30, step - 7)
  const end = x0 + n * step
  return (
    <svg className="barbell" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <rect x="2" y={H / 2 - 4} width={W - 4} height="8" rx="4" fill="var(--art-steel)" opacity=".55" />
      <rect x={end + 2} y={H / 2 - 13} width="9" height="26" rx="3" fill="var(--art-steel)" />
      {plates.map((s, i) => {
        const h = (H - 6) * (0.46 + (0.54 * (i + 1)) / n)
        return <g key={i}>
          <rect x={x0 + i * step} y={(H - h) / 2} width={w} height={h} rx="6" fill="var(--surface)" />
          <rect className={`plate ${s}`} x={x0 + i * step} y={(H - h) / 2} width={w} height={h} rx="6" />
        </g>
      })}
    </svg>
  )
}
