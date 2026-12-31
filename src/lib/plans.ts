import type { Plan, PlanItem, Session } from '../db/types'
import { nowIso, uid } from './util'

/**
 * Regels van een trainingsreeks
 *  - De volgende training volgt enkel uit de positie (cursor) in de actieve reeks, nooit uit de laatste training.
 *  - Een sessie telt mee als ze bij de start aan de beurt was én als 'afgerond' bewaard wordt.
 *  - Weggooien of bewaren als 'afgebroken' verschuift niets. Een andere training evenmin.
 *  - Na het laatste item begint de reeks opnieuw.
 */
export const nextItem = (p: Plan): PlanItem | null => p.items.find((i) => i.id === p.cursor) ?? p.items[0] ?? null
export const position = (p: Plan): number => { const n = nextItem(p); return n ? p.items.indexOf(n) + 1 : 0 }
export const activePlan = (plans: Plan[]) => plans.find((p) => p.status === 'active' && !p.deletedAt)

export function advance(p: Plan, s: Pick<Session, 'id' | 'plan' | 'programId' | 'title'>, at = nowIso()): Plan {
  const cur = nextItem(p)
  if (!cur || s.plan?.planId !== p.id || s.plan.itemId !== cur.id || p.log.some((l) => l.sessionId === s.id)) return p
  const i = p.items.indexOf(cur)
  const last = i === p.items.length - 1
  return {
    ...p, cursor: p.items[last ? 0 : i + 1].id, round: p.round + (last ? 1 : 0), updatedAt: at,
    log: [...p.log, { sessionId: s.id, itemId: cur.id, programId: s.programId, title: s.title, at }],
  }
}

/** Nieuwe samenstelling met behoud van positie. Verdween het huidige item, dan is het eerstvolgende overblijvende aan de beurt. */
export function withItems(p: Plan, items: PlanItem[]): Plan {
  const has = (id: string) => items.some((i) => i.id === id)
  let cursor: string | null = items[0]?.id ?? null
  const at = p.items.findIndex((i) => i.id === p.cursor)
  if (at >= 0) for (let k = 0; k < p.items.length; k++) {
    const id = p.items[(at + k) % p.items.length].id
    if (has(id)) { cursor = id; break }
  }
  return { ...p, items, cursor }
}

const close = (p: Plan, t: string) => p.activations.map((a) => (a.to ? a : { ...a, to: t }))
/** Zet één reeks op actief en de vorige op pauze; ieders voortgang blijft staan. Geeft enkel gewijzigde reeksen terug. */
export function activate(plans: Plan[], id: string, t = nowIso()): Plan[] {
  return plans.flatMap((p): Plan[] => {
    if (p.id === id) return p.status === 'active' || !p.items.length ? [] : [{ ...p, status: 'active', activations: [...close(p, t), { from: t, to: null }], updatedAt: t }]
    return p.status === 'active' ? [{ ...p, status: 'paused', activations: close(p, t), updatedAt: t }] : []
  })
}
export const stop = (p: Plan, status: 'paused' | 'ended', t = nowIso()): Plan => ({ ...p, status, activations: close(p, t), updatedAt: t })
export const restart = (p: Plan, t = nowIso()): Plan => ({ ...p, cursor: p.items[0]?.id ?? null, round: p.round + (p.cursor === p.items[0]?.id ? 0 : 1), updatedAt: t })

export const newPlan = (t = nowIso()): Plan => ({ id: uid(), name: '', description: '', items: [], cursor: null, status: 'new', round: 1, log: [], activations: [], createdAt: t, deletedAt: null, updatedAt: t })
export function duplicatePlan(p: Plan, name: string): Plan {
  const items = p.items.map((i) => ({ id: uid(), programId: i.programId }))
  return { ...newPlan(), name, description: p.description, items, cursor: items[0]?.id ?? null }
}
export const STATUS_NAMES: Record<Plan['status'], string> = { new: 'Nog niet gestart', active: 'Actief', paused: 'Gepauzeerd', ended: 'Beëindigd' }
