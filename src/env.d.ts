/// <reference types="vite/client" />
declare module 'virtual:changelog' {
  const releases: { version: string; date: string; changes: string[] }[]
  export default releases
}
