/** Ingevuld tijdens de build (vite.config.ts): package.json-versie + korte commit. */
declare const __APP_VERSION__: string
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0+dev'
declare const __APP_BUILT_AT__: string
export const APP_BUILT_AT: string = typeof __APP_BUILT_AT__ === 'string' ? __APP_BUILT_AT__ : '1970-01-01T00:00:00.000Z'
