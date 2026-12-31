import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { uid } from '../lib/util'
import { Icon } from './Icon'

/* ---------- venster ---------- */
export function Sheet({ title, onClose, children, dismissable = true }: { title: string; onClose: () => void; children: ReactNode; dismissable?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) { d.showModal(); d.focus({ preventScroll: true }) }
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = overflow; if (d.open) d.close() }
  }, [])
  return (
    <dialog ref={ref} tabIndex={-1} aria-label={title} onCancel={(e) => { e.preventDefault(); if (dismissable) onClose() }}
      onPointerDown={(e) => { if (dismissable && e.target === ref.current) onClose() }}>
      <div className="dlg-head"><h2>{title}</h2>{dismissable && <button className="icon-btn" aria-label="Sluiten" onClick={onClose}><Icon n="close" /></button>}</div>
      <div className="dlg-body">{children}</div>
    </dialog>
  )
}

/* ---------- bevestiging en meldingen ---------- */
interface Ask { id: string; title: string; body?: ReactNode; ok: string; cancel: string; danger: boolean; resolve: (v: boolean) => void }
interface Toast { id: string; text: string; bad?: boolean }
let state: { asks: Ask[]; toasts: Toast[] } = { asks: [], toasts: [] }
const subs = new Set<() => void>()
const set = (p: Partial<typeof state>) => { state = { ...state, ...p }; subs.forEach((f) => f()) }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

export const confirmDialog = (o: { title: string; body?: ReactNode; ok: string; cancel?: string; danger?: boolean }) =>
  new Promise<boolean>((resolve) => set({ asks: [...state.asks, { id: uid(), cancel: 'Annuleren', danger: false, ...o, resolve }] }))

export function toast(text: string, bad = false) {
  const t = { id: uid(), text, bad }
  set({ toasts: [...state.toasts.slice(-1), t] })
  setTimeout(() => set({ toasts: state.toasts.filter((x) => x.id !== t.id) }), bad ? 7000 : 3200)
}

export function FeedbackHost() {
  const s = useSyncExternalStore(subscribe, () => state)
  const ask = s.asks[0]
  const done = (v: boolean) => { ask.resolve(v); set({ asks: state.asks.slice(1) }) }
  return (
    <>
      {ask && (
        <Sheet key={ask.id} title={ask.title} onClose={() => done(false)}>
          {ask.body && <div className="stack">{typeof ask.body === 'string' ? <p>{ask.body}</p> : ask.body}</div>}
          <div className="btns">
            <button className="btn soft" onClick={() => done(false)}>{ask.cancel}</button>
            <button className={`btn ${ask.danger ? 'danger' : ''}`} onClick={() => done(true)}>{ask.ok}</button>
          </div>
        </Sheet>
      )}
      <div className="toasts" role="status">{s.toasts.map((t) => <div key={t.id} className={`toast ${t.bad ? 'bad' : ''}`}><Icon n={t.bad ? 'warn' : 'check'} size={20} />{t.text}</div>)}</div>
    </>
  )
}
