import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { readFileSync } from 'node:fs'
// @ts-expect-error eenvoudig JS-hulpscript
import { parseChangelog } from './scripts/changelog.mjs'
// @ts-expect-error eenvoudig JS-hulpscript
import { appVersion } from './scripts/version.mjs'

/** CHANGELOG.md als module: dezelfde bron als het updatevenster, ook offline leesbaar. */
const changelog = () => ({
  name: 'changelog',
  resolveId: (id: string) => (id === 'virtual:changelog' ? '\0changelog' : undefined),
  load: (id: string) => (id === '\0changelog' ? `export default ${JSON.stringify(parseChangelog(readFileSync('CHANGELOG.md', 'utf8')))}` : undefined),
})

export default defineConfig({
  // Relatieve paden: werkt op https://<gebruiker>.github.io/IronPath/ en overal elders
  base: './',
  plugins: [react(), changelog()],
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { environment: 'jsdom', setupFiles: ['fake-indexeddb/auto'], include: ['tests/**/*.test.ts'] },
})
