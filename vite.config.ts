import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { readFileSync } from 'node:fs'
// @ts-expect-error eenvoudig JS-hulpscript
import { parseChangelog } from './scripts/changelog.mjs'
// @ts-expect-error eenvoudig JS-hulpscript
import { appVersion, builtAt } from './scripts/version.mjs'
import { createHash } from 'node:crypto'

/** CHANGELOG.md als module: dezelfde bron als het updatevenster, ook offline leesbaar. */
const changelog = () => ({
  name: 'changelog',
  resolveId: (id: string) => (id === 'virtual:changelog' ? '\0changelog' : undefined),
  load: (id: string) => (id === '\0changelog' ? `export default ${JSON.stringify(parseChangelog(readFileSync('CHANGELOG.md', 'utf8')))}` : undefined),
})

/**
 * Strikte inhoudsbeveiliging: enkel code en verbindingen van de app zelf. Zelfs als er ooit vreemde inhoud in een
 * back-up of afbeelding zit, kan die niets uitvoeren of versturen. Enkel in de build; de ontwikkelserver heeft eigen scripts.
 */
const csp = () => ({
  name: 'csp', apply: 'build' as const,
  transformIndexHtml: { order: 'post' as const, handler: (html: string) => {
    const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
    const rules = ["default-src 'none'", `script-src 'self' ${hashes.join(' ')}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self'", "manifest-src 'self'", "worker-src 'self'", "base-uri 'none'", "form-action 'none'"]
    return html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${rules.join('; ')}" />\n    <meta name="referrer" content="no-referrer" />`)
  } },
})

export default defineConfig({
  // Relatieve paden: werkt op https://<gebruiker>.github.io/IronPath/ en overal elders
  base: './',
  plugins: [react(), changelog(), csp()],
  define: { __APP_VERSION__: JSON.stringify(appVersion()), __APP_BUILT_AT__: JSON.stringify(builtAt()) },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { environment: 'jsdom', setupFiles: ['fake-indexeddb/auto'], include: ['tests/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8', include: ['src/**/*.{ts,tsx}'], exclude: ['src/main.tsx', 'src/env.d.ts'], reporter: ['text', 'json-summary', 'html'],
      // Ondergrens voor alles wat gegevens berekent of bewaart. Schermen worden vooral door de schermtests gedekt.
      thresholds: {
        'src/lib/plans.ts': { lines: 95, branches: 85 }, 'src/lib/session.ts': { lines: 95, branches: 85 }, 'src/db/**': { lines: 95, branches: 80 },
        'src/lib/{backup,backup-info,rescue}.ts': { lines: 78, branches: 72 }, 'src/lib/body.ts': { lines: 90, branches: 85 }, 'src/data/**': { lines: 95, branches: 90 },
      },
    } },
})
