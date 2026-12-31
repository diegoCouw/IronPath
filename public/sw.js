/*
 * IronPath service worker
 *
 * De versie van de app wordt NIET bepaald door de levenscyclus van dit script, maar door een
 * verwijzing ("actieve versie") in Cache Storage. Een gewone PWA activeert een nieuwe versie
 * vanzelf zodra alle vensters gesloten zijn; hier gebeurt dat pas als de gebruiker op
 * "Update nu" drukt:
 *
 *   1. alle bestanden van de nieuwe versie downloaden in een aparte cache
 *   2. elk bestand controleren met een SHA-256-hash
 *   3. pas dan de verwijzing omzetten en de oude cache opruimen
 *
 * Mislukt stap 1 of 2, dan wordt de halve cache weggegooid en blijft de oude versie werken.
 */
const PREFIX = 'ironpath-'
const META = 'ironpath-meta'
const POINTER = new URL('__active-version', self.registration.scope).href
const url = (p) => new URL(p, self.registration.scope).href

const readActive = async () => {
  const r = await (await caches.open(META)).match(POINTER)
  return r ? r.text() : null
}
const writeActive = async (v) => (await caches.open(META)).put(POINTER, new Response(v))

const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')

async function download(manifest, onProgress) {
  const name = PREFIX + manifest.version
  // Nooit de actieve cache overschrijven terwijl ze in gebruik is
  if ((await readActive()) === manifest.version && (await caches.has(name))) return
  await caches.delete(name)
  const cache = await caches.open(name)
  let done = 0
  let failed = false
  try {
    const queue = [...manifest.files]
    const worker = async () => {
      for (let f = queue.shift(); f && !failed; f = queue.shift()) {
        const res = await fetch(`${url(f.url)}?v=${encodeURIComponent(manifest.version)}`, { cache: 'reload', credentials: 'same-origin' })
        if (!res.ok) throw new Error(`${f.url}: ${res.status}`)
        const body = await res.arrayBuffer()
        if (hex(await crypto.subtle.digest('SHA-256', body)) !== f.hash) throw new Error(`${f.url}: inhoud klopt niet`)
        await cache.put(url(f.url), new Response(body, { headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream' } }))
        if (!failed) onProgress?.(++done, manifest.files.length)
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()])
  } catch (e) {
    failed = true
    await caches.delete(name)
    throw e
  }
}

async function fetchManifest() {
  const r = await fetch(`${url('precache.json')}?t=${Date.now()}`, { cache: 'no-store' })
  if (!r.ok) throw new Error(`precache.json: ${r.status}`)
  return r.json()
}

async function installVersion(expected, onProgress) {
  const manifest = await fetchManifest()
  if (expected && manifest.version !== expected) throw new Error('De nieuwe versie wordt nog gepubliceerd')
  await download(manifest, onProgress)
  await writeActive(manifest.version)
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== META && k !== PREFIX + manifest.version) await caches.delete(k)
}

self.addEventListener('install', (event) => {
  // Alleen bij de allereerste installatie downloaden. Bestaat er al een actieve versie, dan blijft die.
  event.waitUntil((async () => {
    const active = await readActive()
    if (!active || !(await caches.has(PREFIX + active))) await installVersion()
  })())
})

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('message', (event) => {
  const { type, version } = event.data || {}
  if (type === 'INSTALL_VERSION') {
    const port = event.ports[0]
    event.waitUntil(installVersion(version, (done, total) => port?.postMessage({ type: 'progress', done, total }))
      .then(() => port?.postMessage({ type: 'ok' }), (e) => port?.postMessage({ type: 'error', message: String(e?.message || e) })))
  }
  // Wordt enkel verstuurd nadat de gebruiker "Update nu" bevestigde
  if (type === 'ACTIVATE_WORKER') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  const u = new URL(req.url)
  const scope = new URL(self.registration.scope)
  if (req.method !== 'GET' || u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname)) return
  const path = u.pathname.slice(scope.pathname.length)
  if (path === 'version.json' || path === 'precache.json' || path === 'sw.js') return
  event.respondWith((async () => {
    const active = await readActive()
    if (active) {
      const cache = await caches.open(PREFIX + active)
      const hit = await cache.match(req.mode === 'navigate' ? url('index.html') : u.origin + u.pathname)
      if (hit) return hit
    }
    // Offline cache verdwenen (het systeem ruimde op)? Haal ze op de achtergrond opnieuw binnen.
    if (req.mode === 'navigate' && !(active && (await caches.has(PREFIX + active)))) event.waitUntil(installVersion().catch(() => {}))
    return fetch(req)
  })())
})
