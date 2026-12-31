import { useState } from 'react'
import { Icon } from './Icon'

export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
export const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export function InstallHelp() {
  return (
    <div className="stack tight">
      {isIos() ? <ol className="stack tight" style={{ listStyle: 'decimal', paddingLeft: 22 }}>
        <li>Open deze pagina in Safari.</li>
        <li>Tik op Deel <span style={{ verticalAlign: '-5px' }}><Icon n="share" size={20} /></span>. Zie je die knop niet, tik dan eerst op de drie puntjes.</li>
        <li>Kies “Zet op beginscherm” en tik op “Voeg toe”.</li>
      </ol> : <p>Open deze pagina op je iPhone in Safari en kies Deel, “Zet op beginscherm”. Op een computer of Android vind je “Installeren” in het menu van je browser.</p>}
      <p className="sub">Doe dit vóór je gegevens invoert: de app op je beginscherm heeft een eigen opslag, los van Safari. Heb je al gegevens in Safari, maak dan eerst een back-up en zet die terug in de geïnstalleerde app.</p>
    </div>
  )
}

const KEY = 'ironpath-install-hidden'
export function InstallCard() {
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(KEY) === '1' } catch { return false } })
  if (hidden || isStandalone()) return null
  const hide = () => { setHidden(true); try { localStorage.setItem(KEY, '1') } catch { /* enkel een voorkeur */ } }
  return <section className="card"><div className="row"><Icon n="phone" /><h2 className="grow">Zet IronPath op je beginscherm</h2><button className="icon-btn" aria-label="Verbergen" onClick={hide}><Icon n="close" size={20} /></button></div><InstallHelp /></section>
}
