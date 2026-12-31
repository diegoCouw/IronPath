import { APP_BUILT_AT, APP_VERSION } from './version'

export interface Release { version: string; date: string; changes: string[] }
export interface VersionManifest { version: string; builtAt: string; changelog: Release[] }

export const semver = (v: string) => v.split('+')[0].split('.').map(Number)
export function cmpVersion(a: string, b: string): number {
  const x = semver(a)
  const y = semver(b)
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0)
  return 0
}

/** Wijzigingen sinds de huidige versie. Leeg bij een onderhoudsbuild met hetzelfde versienummer. */
export const newReleases = (m: VersionManifest, current = APP_VERSION) => m.changelog.filter((r) => cmpVersion(r.version, current) > 0)

const isManifest = (m: unknown): m is VersionManifest => {
  const x = m as VersionManifest
  return !!x && typeof x.version === 'string' && /^\d+\.\d+\.\d+/.test(x.version) && Array.isArray(x.changelog)
}

/**
 * Enkel een echt nieuwere publicatie is een update. Zo stelt de app nooit een oudere versie voor als een server
 * of tussenstation nog even een vorig version.json teruggeeft.
 */
export function isNewer(m: VersionManifest, current = APP_VERSION, builtAt = APP_BUILT_AT): boolean {
  if (m.version === current) return false
  const d = cmpVersion(m.version, current)
  return d ? d > 0 : !(Date.parse(m.builtAt) <= Date.parse(builtAt))
}

export type CheckResult = { state: 'offline' } | { state: 'error' } | { state: 'current' } | { state: 'available'; manifest: VersionManifest }

/** Klein publiek bestand, met unieke querystring en no-store zodat geen enkele cache een oude versie teruggeeft. */
export async function checkForUpdate(current = APP_VERSION): Promise<CheckResult> {
  if (!navigator.onLine) return { state: 'offline' }
  try {
    const c = new AbortController()
    const timer = setTimeout(() => c.abort(), 10000)
    const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store', signal: c.signal })
    clearTimeout(timer)
    if (!r.ok) return { state: 'error' }
    const m: unknown = await r.json()
    if (!isManifest(m)) return { state: 'error' }
    return isNewer(m, current) ? { state: 'available', manifest: m } : { state: 'current' }
  } catch {
    return { state: 'offline' }
  }
}

/**
 * Vraagt de service worker om de nieuwe versie volledig te downloaden en te controleren.
 * Pas als alles binnen is, schakelt hij om; lukt dat niet, dan blijft de huidige versie actief.
 */
export async function installUpdate(version: string, onProgress?: (done: number, total: number) => void): Promise<void> {
  const reg = await navigator.serviceWorker?.getRegistration()
  const sw = navigator.serviceWorker?.controller ?? reg?.active
  if (!reg || !sw) { location.reload(); return }
  await new Promise<void>((resolve, reject) => {
    const ch = new MessageChannel()
    let timer = 0
    let settled = false
    const arm = () => { clearTimeout(timer); timer = window.setTimeout(() => { settled = true; reject(new Error('timeout')) }, 45000) }
    arm()
    ch.port1.onmessage = (e) => {
      const d = e.data as { type: string; done?: number; total?: number; message?: string }
      if (settled) return
      arm()
      if (d.type === 'progress') onProgress?.(d.done!, d.total!)
      else { settled = true; clearTimeout(timer); if (d.type === 'ok') resolve(); else reject(new Error(d.message)) }
    }
    sw.postMessage({ type: 'INSTALL_VERSION', version }, [ch.port2])
  })
  // Is ook sw.js zelf vernieuwd, dan mag die nu (na bevestiging door de gebruiker) actief worden.
  await reg.update().catch(() => {})
  const next = reg.waiting ?? reg.installing
  if (next) {
    await new Promise<void>((res) => {
      const done = () => res()
      navigator.serviceWorker.addEventListener('controllerchange', done, { once: true })
      setTimeout(done, 4000)
      const go = () => next.postMessage({ type: 'ACTIVATE_WORKER' })
      if (next.state === 'installed') go()
      else next.addEventListener('statechange', () => { if (next.state === 'installed') go() })
    })
  }
  location.reload()
}

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const go = () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL, updateViaCache: 'none' }).catch(() => {})
  if (document.readyState === 'complete') go()
  else addEventListener('load', go, { once: true })
}
