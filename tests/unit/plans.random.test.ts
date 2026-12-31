import { describe, expect, it } from 'vitest'
import type { Plan, PlanItem } from '../../src/db/types'
import { activate, advance, newPlan, nextItem, position, repairPlans, stop, withItems } from '../../src/lib/plans'

/** Vaste reeks "toevalsgetallen": elke fout is exact te herhalen met hetzelfde zaad. */
const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }

describe('reekslogica onder willekeurig gebruik', () => {
  it('in 300 gebruiksverlopen blijft de positie geldig en schuift ze enkel door een meetellende sessie', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const r = rng(seed)
      const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)]
      let id = 0
      const item = (): PlanItem => ({ id: `i${id++}`, programId: pick(['a', 'b', 'c', 'd']) })
      const start = [item(), item(), item()]
      let plans: Plan[] = ['x', 'y'].map((k) => ({ ...newPlan('2026-01-01T00:00:00.000Z'), id: k, name: k, items: start.map((i) => ({ ...i, id: k + i.id })), cursor: k === 'x' ? `x${start[0].id}` : null, status: 'paused' as const }))
      let done = 0
      for (let step = 0; step < 40; step++) {
        const p = pick(plans)
        const before = nextItem(p)
        const put = (n: Plan) => { plans = plans.map((x) => (x.id === n.id ? n : x)); return n }
        const what = Math.floor(r() * 6)
        if (what === 0) { // afgerond, aan de beurt
          const n = put(advance(p, { id: `s${done++}`, plan: { planId: p.id, itemId: before!.id }, programId: before!.programId, title: '' }))
          expect(n.log.length).toBe(p.log.length + 1)
          expect(position(n)).toBe((position(p) % p.items.length) + 1)
        } else if (what === 1) { // een andere training of andere reeks
          expect(advance(p, { id: `z${step}`, plan: pick([null, { planId: 'elders', itemId: before!.id }, { planId: p.id, itemId: 'weg' }]), programId: 'a', title: '' })).toBe(p)
        } else if (what === 2) { // verplaatsen
          const items = [...p.items].sort(() => r() - 0.5)
          expect(nextItem(put(withItems(p, items)))!.id).toBe(before!.id)
        } else if (what === 3) expect(nextItem(put(withItems(p, [...p.items, item()])))!.id).toBe(before!.id)
        else if (what === 4 && p.items.length > 1) { // iets weghalen
          const gone = pick(p.items)
          const n = put(withItems(p, p.items.filter((i) => i !== gone)))
          if (gone.id !== before!.id) expect(nextItem(n)!.id).toBe(before!.id)
          else expect(nextItem(n)!.id).toBe(p.items[(p.items.indexOf(gone) + 1) % p.items.length].id)
        } else if (what === 5) {
          const old = plans.map((x) => [nextItem(x)!.id, x.log.length])
          for (const n of r() < 0.7 ? activate(plans, p.id) : [stop(p, 'paused')]) put(n)
          expect(plans.map((x) => [nextItem(x)!.id, x.log.length])).toEqual(old)
        }
        expect(plans.filter((x) => x.status === 'active').length).toBeLessThanOrEqual(1)
        for (const x of plans) expect(position(x), `zaad ${seed}, stap ${step}`).toBeGreaterThan(0)
        expect(repairPlans(plans, ['a', 'b', 'c', 'd'].map((k) => ({ id: k, deletedAt: null })))).toEqual([])
      }
    }
  })
})
