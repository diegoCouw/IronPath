import { useSyncExternalStore } from 'react'

/** Kleine hash-router: werkt op GitHub Pages zonder serverconfiguratie en respecteert de terugveeg op iPhone. */
let depth = 0
let forward = false
/** true als de gebruiker vooruit navigeerde; terugkeren herstelt de scrollpositie */
export const takeForward = () => { const f = forward; forward = false; return f }
const get = () => location.hash.replace(/^#/, '') || '/'
const sub = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
export const usePath = () => useSyncExternalStore(sub, get)

/** Sluit het toetsenbord voor we van pagina wisselen, anders verschuift iOS de nieuwe pagina */
const leave = () => { forward = true; (document.activeElement as HTMLElement | null)?.blur?.() }

export function go(path: string, replace = false) {
  leave()
  if (replace) location.replace(`#${path}`)
  else { depth++; location.hash = path }
}
addEventListener('click', (e) => { if ((e.target as Element)?.closest?.('a[href^="#"]')) { depth++; leave() } })
export function back(fallback: string) {
  if (depth > 0) { depth--; history.back() } else go(fallback, true)
}
export function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/')
  const b = path.split('?')[0].split('/')
  if (a.length !== b.length) return null
  const out: Record<string, string> = {}
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) out[a[i].slice(1)] = decodeURIComponent(b[i])
    else if (a[i] !== b[i]) return null
  }
  return out
}
