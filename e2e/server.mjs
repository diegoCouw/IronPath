/** Testserver die GitHub Pages nabootst: serveert een map op /IronPath/. De map kan tijdens een test gewisseld worden. */
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
export function serve(port = 0) {
  const state = { dir: new URL('../dist/', import.meta.url).pathname, broken: null }
  const srv = createServer((req, res) => {
    const u = new URL(req.url, 'http://x')
    if (!u.pathname.startsWith('/IronPath/')) { res.writeHead(404).end(); return }
    let f = normalize(decodeURIComponent(u.pathname.slice(10))) || 'index.html'
    if (f === '.' || f.endsWith('/')) f = 'index.html'
    const p = join(state.dir, f)
    if (!p.startsWith(state.dir) || !existsSync(p) || !statSync(p).isFile() || (state.broken && f.includes(state.broken))) { res.writeHead(404).end(); return }
    res.writeHead(200, { 'Content-Type': TYPES[extname(p)] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600' })
    createReadStream(p).pipe(res)
  })
  return new Promise((ok) => srv.listen(port, '127.0.0.1', () => ok({ state, url: `http://127.0.0.1:${srv.address().port}/IronPath/`, close: () => new Promise((r) => { srv.closeAllConnections(); srv.close(r) }) })))
}
if (process.argv[1] === new URL(import.meta.url).pathname) console.log((await serve(Number(process.argv[2] ?? 4199))).url)
