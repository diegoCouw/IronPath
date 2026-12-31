import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { renderScene } from '../art/rig'
import { SCENES, thumbPose } from '../art'
import { db } from '../db/db'
import { Icon } from './Icon'

export const hasArt = (k: string | null | undefined): k is string => !!k && Object.hasOwn(SCENES, k)

/** Eigen foto's per oefening, zodat ook tegels en historiek ze tonen zonder ze te kopiëren. */
const Images = createContext<Map<string, string>>(new Map())
export function ImageProvider({ children }: { children: ReactNode }) {
  const m = useLiveQuery(async () => new Map((await db.exercises.filter((e) => !!e.image).toArray()).map((e) => [e.id, e.image!])))
  return <Images.Provider value={m ?? new Map()}>{children}</Images.Provider>
}

/** Kleine, stilstaande versie voor tegels en lijsten. id = oefening, voor een eventuele eigen foto. */
export function ArtThumb({ art, id, crop = false }: { art: string | null; id?: string; crop?: boolean }) {
  const image = useContext(Images).get(id ?? '')
  const html = useMemo(() => (!image && hasArt(art) ? renderScene(SCENES[art], thumbPose(art), false) : ''), [art, image])
  if (image) return <img src={image} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
  if (!html) return <span className="no-art"><Icon n="dumbbell" size={34} /></span>
  return <svg viewBox={crop ? '30 24 260 196' : '0 14 320 210'} preserveAspectRatio="xMidYMid slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
}

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2)
type Mode = 'play' | 0 | 1

/** Grote illustratie: speelt de beweging af, of toont een van beide posities. */
export function ArtStage({ art, name, id }: { art: string | null; name: string; id?: string }) {
  const image = useContext(Images).get(id ?? '')
  const g = useRef<SVGGElement>(null)
  const [mode, setMode] = useState<Mode>(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 'play'))
  const scene = !image && hasArt(art) ? SCENES[art] : null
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
  if (image) return <div className="art"><img src={image} alt={`Foto van ${name}`} style={{ display: 'block', width: '100%', maxHeight: 420, objectFit: 'contain' }} /></div>
  if (!scene) return <div className="art no-art big"><Icon n="dumbbell" size={56} /><p>Voor deze oefening is er nog geen illustratie.</p></div>
  const opt = (m: Mode, label: string) => <button type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{label}</button>
  return (
    <div className="stack tight" style={{ gap: 10 }}>
      <div className="art"><svg viewBox="0 0 320 232" role="img" aria-label={`Illustratie van de uitvoering: ${name}`}><g ref={g} /></svg></div>
      <div className="seg">{opt(0, 'Positie 1')}{opt('play', 'Beweging')}{opt(1, 'Positie 2')}</div>
      <p className="sub">Pijl: richting van de inspanning. Rood: spieren die werken.{scene.note && ` ${scene.note}`}</p>
    </div>
  )
}
