import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/db/db'
import { activatePlan, closeSession, ensureSeed, saveSettings, setProgramItems, startSession, updateSession } from '../../src/db/repo'
import { Dashboard } from '../../src/pages/Dashboard'
import { ExerciseLog, FinishPage, SessionPage } from '../../src/pages/Session'
import { ErrorBoundary } from '../../src/ui/Rescue'

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
  await ensureSeed(true)
  await saveSettings({ username: 'Sam', birthDate: '1990-01-01', heightCm: 180, setupDone: true })
  Object.assign(globalThis, { IntersectionObserver: class { observe() {} disconnect() {} }, ResizeObserver: class { observe() {} disconnect() {} }, matchMedia: () => ({ matches: true }) })
  Element.prototype.scrollIntoView = () => {}
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
  location.hash = ''
})
afterEach(cleanup)
const set = (kg: number, reps: number) => ({ id: `${kg}-${reps}`, weightKg: kg, reps })
const doneWith = async (kg: number, reps: number[]) => {
  const s = await startSession('push-A')
  await updateSession(s.id, (x) => ({ ...x, exercises: x.exercises.map((e, i) => (i ? e : { ...e, sets: reps.map((r) => set(kg, r)) })) }))
  await closeSession(s.id, 'completed')
  await db.sessions.update(s.id, { startedAt: '2026-01-01T10:00:00.000Z', endedAt: '2026-01-01T11:00:00.000Z' })
}

describe('sets registreren', () => {
  it('één tik per set: zoals vorige keer, daarna zelfde als de vorige set; alles staat meteen in de database', async () => {
    await doneWith(60, [8, 7])
    const s = await startSession('push-A')
    render(<ExerciseLog id={s.id} ex={s.exercises[0].id} />)
    fireEvent.click(await screen.findByRole('button', { name: /Zoals vorige keer: 60 kg × 8/ }))
    fireEvent.click(screen.getByRole('button', { name: /Zelfde als set 1: 60 kg × 8/ }))
    await waitFor(async () => expect((await db.sessions.get(s.id))!.exercises[0].sets.map((x) => [x.weightKg, x.reps])).toEqual([[60, 8], [60, 8]]))
    fireEvent.click(screen.getByRole('button', { name: 'Set 2 herhalingen verhogen' }))
    expect(screen.getByRole('button', { name: /Zelfde als set 2: 60 kg × 9/ })).toBeTruthy()
  })
  it('een onvolledige set wordt niet gekopieerd en houdt "klaar" tegen', async () => {
    const s = await startSession('push-A')
    render(<ExerciseLog id={s.id} ex={s.exercises[0].id} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Set toevoegen' }))
    expect(screen.queryByRole('button', { name: /Zelfde als/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Oefening klaar/ }))
    expect(screen.getByRole('alert').textContent).toContain('vul gewicht en herhalingen in')
    expect((await db.sessions.get(s.id))!.exercises[0].status).toBe('open')
  })
  it('geeft pas een zwaarder-tip als elke set bovenaan de marge zat', async () => {
    await doneWith(60, [12, 12, 12])
    const s = await startSession('push-A')
    render(<ExerciseLog id={s.id} ex={s.exercises[0].id} />)
    expect(await screen.findByText(/Probeer iets meer gewicht/)).toBeTruthy()
  })
  it('andere oefening kiezen vervangt ze enkel in deze training', async () => {
    const s = await startSession('push-A')
    render(<ExerciseLog id={s.id} ex={s.exercises[0].id} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Andere oefening kiezen' }))
    const list = within(screen.getByRole('dialog', { hidden: true }))
    fireEvent.click(list.getByText('Goede alternatieven').parentElement!.querySelector('button.item')!)
    await waitFor(async () => expect((await db.sessions.get(s.id))!.exercises[0].exerciseId).not.toBe('bench-press'))
    expect((await db.programs.get('push-A'))!.items[0].exerciseId).toBe('bench-press')
  })
})

describe('niets gaat stil verloren', () => {
  it('een getypte notitie wordt bewaard als je het scherm verlaat, en maar één keer', async () => {
    const s = await startSession('push-A')
    const { unmount } = render(<SessionPage id={s.id} />)
    fireEvent.change(await screen.findByLabelText('Notitie'), { target: { value: 'Weinig geslapen' } })
    unmount()
    await waitFor(async () => expect((await db.sessions.get(s.id))!.notes.map((n) => n.text)).toEqual(['Weinig geslapen']))
  })
  it('dubbel tikken op bewaren geeft één notitie', async () => {
    const s = await startSession('push-A')
    render(<SessionPage id={s.id} />)
    fireEvent.change(await screen.findByLabelText('Notitie'), { target: { value: 'Eén keer' } })
    const b = screen.getByRole('button', { name: 'Notitie bewaren' })
    fireEvent.click(b); fireEvent.click(b)
    await waitFor(async () => expect((await db.sessions.get(s.id))!.notes).toHaveLength(1))
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect((await db.sessions.get(s.id))!.notes).toHaveLength(1)
  })
  it('een fout in een scherm toont het noodscherm met back-up in plaats van een leeg scherm', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const Boom = () => { throw new Error('kapot') }
    render(<ErrorBoundary><Boom /></ErrorBoundary>)
    for (const name of ['Opnieuw openen', 'Back-up opslaan', 'Nieuwste versie ophalen']) expect(screen.getByRole('button', { name })).toBeTruthy()
    quiet.mockRestore()
  })
})

describe('dashboard en afronden', () => {
  it('toont de volgende training uit de reeks, ook na een losse training', async () => {
    await activatePlan('reeks-fullbody')
    await doneWith(60, [8])
    render(<Dashboard />)
    const next = await screen.findByRole('region', { name: 'Volgende training' })
    expect(next.textContent).toContain('Full Body A')
    expect(next.textContent).toContain('1 van 3')
  })
  it('een lege training in de reeks geeft uitleg in plaats van een lege sessie', async () => {
    await activatePlan('reeks-ppl')
    await setProgramItems('push-A', [])
    render(<Dashboard />)
    fireEvent.click(await screen.findByRole('button', { name: /Push A starten/ }))
    await waitFor(() => expect(location.hash).toBe('#/schema/push-A'))
    expect(await db.sessions.count()).toBe(0)
  })
  it('afronden vermeldt de reeks en staat uit zolang er niets geregistreerd is', async () => {
    await activatePlan('reeks-ppl')
    const s = await startSession('push-A')
    render(<FinishPage id={s.id} />)
    expect((await screen.findByRole('button', { name: 'Afronden' }) as HTMLButtonElement).disabled).toBe(true)
    await act(() => updateSession(s.id, (x) => ({ ...x, exercises: x.exercises.map((e, i) => (i ? e : { ...e, sets: [set(60, 8)] })) })))
    expect(await screen.findByText(/schuift Push Pull Legs door, nu 1 van 9/)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Afronden' }) as HTMLButtonElement).disabled).toBe(false)
  })
})
