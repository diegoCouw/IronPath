import { expect, it } from 'vitest'
import { fatMass } from '../../src/lib/body'

it('PROEF: deze test faalt met opzet', () => { expect(fatMass(100, 20)).toBe(21) })
