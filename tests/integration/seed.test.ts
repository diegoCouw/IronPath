import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/db/db'
import { refreshSeedPlans, seedPlans } from '../../src/db/migrate'
import { closeSession, ensureSeed, savePlan, setProgramItems, startSession, updateSession } from '../../src/db/repo'
import type { Plan } from '../../src/db/types'
import { position } from '../../src/lib/plans'

const OLD = ['push-A', 'pull-A', 'legs-A', 'push-B', 'pull-B', 'legs-B', 'push-C', 'pull-C', 'legs-C']
const NEW = ['push-A', 'pull-A', 'legs-A', 'push-B', 'pull-B', 'legs-C', 'push-C', 'pull-C', 'legs-B']
const old = (at = 0): Plan => { const items = OLD.map((programId) => ({ id: `reeks-ppl:${programId}`, programId })); return { ...seedPlans()[0], description: 'De negen standaardtrainingen, afwisselend.', items, cursor: items[at].id, status: 'active' } }
const order = async () => (await db.plans.get('reeks-ppl'))!.items.map((i) => i.programId)

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); await ensureSeed(true) })
/** toestel met versie 1.1: oude volgorde en oude standaardinhoud */
const as11 = async (at = 0) => { await db.plans.put(old(at)); await db.meta.delete('pplOrder'); await db.meta.put({ key: 'seedVersion', value: 2 }) }

describe('nieuwe standaardinhoud na een update', () => {
  it('Push Pull Legs krijgt de betere volgorde zonder dat je plaats verspringt', () => {
    for (let at = 0; at < 9; at++) {
      const [p = old(at)] = refreshSeedPlans([old(at)], true)
      expect(position(p), `plaats ${at + 1}`).toBe(at + 1)
      expect(p.items.map((i) => i.programId)).toEqual(at <= 5 ? NEW : OLD)
      // wat in deze ronde al gedaan is, komt niet terug en er valt niets weg
      const todo = p.items.slice(at).map((i) => i.programId)
      expect([...OLD.slice(0, at), ...todo].sort()).toEqual([...OLD].sort())
    }
  })
  it('gebeurt één keer; je eigen volgorde blijft daarna staan', async () => {
    await as11(1)
    await ensureSeed()
    expect(await order()).toEqual(NEW)
    const p = (await db.plans.get('reeks-ppl'))!
    await savePlan({ ...p, items: OLD.map((id) => p.items.find((i) => i.programId === id)!) })
    await ensureSeed(true)
    expect(await order()).toEqual(OLD)
  })
  it('wacht tijdens een lopende training en tot een volgende ronde', async () => {
    await as11(5)
    const s = await startSession('legs-B')
    await ensureSeed()
    expect(await order()).toEqual(OLD)
    await updateSession(s.id, (x) => ({ ...x, exercises: x.exercises.map((e) => ({ ...e, sets: [{ id: '1', weightKg: 1, reps: 1 }] })) }))
    await closeSession(s.id, 'completed')
    await ensureSeed()
    expect(await order()).toEqual(OLD) // plaats 7: eerst deze ronde afwerken
    expect(position((await db.plans.get('reeks-ppl'))!)).toBe(7)
    await db.plans.update('reeks-ppl', { cursor: 'reeks-ppl:push-A' })
    await ensureSeed()
    expect(await order()).toEqual(NEW)
  })
  it('een aangepaste standaardtraining blijft van jou, een onaangeroerde wordt bijgewerkt', async () => {
    await as11()
    const legsC = (await db.programs.get('legs-C'))!
    await db.programs.put({ ...legsC, items: legsC.items.map((i) => (i.exerciseId === 'standing-leg-curl' ? { ...i, exerciseId: 'back-extension' } : i)) })
    await setProgramItems('push-A', [{ id: 'z', exerciseId: 'dips', variantId: null }])
    await ensureSeed()
    expect((await db.programs.get('legs-C'))!.items.map((i) => i.exerciseId)).toContain('standing-leg-curl')
    expect((await db.programs.get('push-A'))!.items.map((i) => i.exerciseId)).toEqual(['dips'])
  })
})
