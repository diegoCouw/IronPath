import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../../src/data/exercises'
import { toVariants } from '../../src/db/migrate'
import type { Exercise } from '../../src/db/types'
import { filterExercises, NO_FILTER, type LibFilter } from '../../src/ui/LibraryFilter'

const all: Exercise[] = SEED_EXERCISES.map((s) => ({ ...s, variants: toVariants(s.id, s.variants), art: s.id, image: null, builtin: true, customized: false, deletedAt: null, updatedAt: '' }))
all.push({ ...all[0], id: 'eigen', name: 'Mijn oefening', builtin: false, equipment: ['band'], muscle: 'Kuiten', secondary: [] }, { ...all[1], id: 'weg', name: 'Verwijderd', deletedAt: '2026-01-01' })
const find = (f: Partial<LibFilter>, fav = new Set<string>()) => filterExercises(all, { ...NO_FILTER, ...f }, fav)

describe('zoeken en filteren', () => {
  it('toont alles behalve verwijderde oefeningen', () => { expect(find({})).toHaveLength(174) })
  it('zoekt zonder hoofdletters, koppeltekens of accenten en in elke volgorde', () => {
    expect(find({ q: 'pushup' }).map((e) => e.id)).toContain('push-up')
    expect(find({ q: 'PRESS bench smith' }).map((e) => e.id)).toEqual(['smith-bench-press'])
    expect(find({ q: 'captains' }).map((e) => e.id)).toEqual(['captains-chair-raise'])
    expect(find({ q: 'zzz' })).toEqual([])
  })
  it('naamtreffers staan voor andere treffers', () => { expect(find({ q: 'kettlebell' })[0].name).toContain('Kettlebell') })
  it('combineert filters', () => {
    const r = find({ muscle: 'Rug', equipment: 'cable', category: 'pull', mechanic: 'compound', level: 1 })
    expect(r.length).toBeGreaterThan(3)
    expect(r.every((e) => e.equipment.includes('cable') && e.categories.includes('pull') && e.mechanic === 'compound' && e.level === 1)).toBe(true)
  })
  it('spiergroep: primaire spier eerst, secundaire erna, detailspieren tellen mee', () => {
    const r = find({ muscle: 'Rug' }).map((e) => e.muscle)
    expect(r).toContain('Trapezius')
    const main = r.map((m) => ['Rug', 'Trapezius', 'Onderrug'].includes(m))
    expect(main.lastIndexOf(true)).toBeLessThan(main.indexOf(false))
  })
  it('favorieten en eigen oefeningen', () => {
    expect(find({ fav: true }, new Set(['dips', 'weg'])).map((e) => e.id)).toEqual(['dips'])
    expect(find({ own: true }).map((e) => e.id)).toEqual(['eigen'])
  })
})
