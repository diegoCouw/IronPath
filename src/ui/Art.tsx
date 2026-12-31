import { useEffect, useMemo, useRef, useState } from 'react'
import { renderScene } from '../art/rig'
import { SCENES, thumbPose } from '../art/scenes'
import { Icon } from './Icon'

export const hasArt = (k: string | null | undefined): k is string => !!k && k in SCENES

/** Kleine, stilstaande versie voor tegels en lijsten */
export function ArtThumb({ art, crop = false }: { art: string | null; crop?: boolean }) {
  const html = useMemo(() => (hasArt(art) ? renderScene(SCENES[art], thumbPose(art), false) : ''), [art])
  if (!html) return <span style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--art-steel)' }}><Icon n="dumbbell" size={34} /></span>
  return <svg viewBox={crop ? '30 24 260 196' : '0 14 320 210'} preserveAspectRatio="xMidYMid slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
}

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2)
type Mode = 'play' | 0 | 1

/** Grote illustratie: speelt de beweging af, of toont een van beide posities. */
export function ArtStage({ art, name }: { art: string | null; name: string }) {
  const g = useRef<SVGGElement>(null)
  const [mode, setMode] = useState<Mode>(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 'play'))
  const scene = hasArt(art) ? SCENES[art] : null
  useEffect(() => {
    if (!scene || !g.current) return
    const el = g.current
    if (mode !== 'play') { el.innerHTML = renderScene(scene, mode, mode === 0); return }
    let raf = 0
    let last = 0
    const start = performance.now()
    // 1,1 s inspanning, 0,35 s vasthouden, 1,5 s terug, 0,35 s rust
    const phase = (ms: number) => {
      const t = ms % 3300
      if (t < 1100) return ease(t / 1100)
      if (t < 1450) return 1
      if (t < 2950) return 1 - ease((t - 1450) / 1500)
      return 0
    }
    const tick = (now: number) => {
      if (now - last > 30) { last = now; el.innerHTML = renderScene(scene, phase(now - start), true) }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [scene, mode])
  if (!scene) return null
  const opt = (m: Mode, label: string) => <button type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{label}</button>
  return (
    <div className="stack tight" style={{ gap: 10 }}>
      <div className="art"><svg viewBox="0 0 320 232" role="img" aria-label={`Illustratie van de uitvoering: ${name}`}><g ref={g} /></svg></div>
      <div className="seg">{opt(0, 'Positie 1')}{opt('play', 'Beweging')}{opt(1, 'Positie 2')}</div>
      <p className="sub">Pijl: richting van de inspanning. Rood: spieren die werken.</p>
    </div>
  )
}
