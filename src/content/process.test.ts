import { describe, expect, test } from 'vitest'
import { bands, steps } from './process'

describe('landscape bands', () => {
  test('has the four bands in order', () => {
    expect(bands.map((b) => b.id)).toEqual(['sources', 'domains', 'platform', 'delivery'])
  })
})

describe('process steps', () => {
  test('has seven steps numbered one to seven', () => {
    expect(steps.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  test('step 1 is owned by GRID and only consults', () => {
    const step = steps.find((s) => s.number === 1)!
    expect(step.responsible).toBe('GRID')
    expect(step.bands.every((b) => b.relation === 'consults')).toBe(true)
  })

  test('step 3 is the only step touching the sources band', () => {
    const touching = steps.filter((s) => s.bands.some((b) => b.band === 'sources' && b.relation === 'produces'))
    expect(touching.map((s) => s.number)).toEqual([3])
  })

  test('step 7 is the governance flow and consults every band', () => {
    const step = steps.find((s) => s.number === 7)!
    expect(step.responsible).toBe('DPO')
    expect(step.bands).toHaveLength(4)
    expect(step.bands.every((b) => b.relation === 'consults')).toBe(true)
  })

  test('every time split sums to one hundred', () => {
    for (const step of steps) {
      const { waiting, reexplaining, checking } = step.timeSplit
      expect(waiting + reexplaining + checking).toBe(100)
    }
  })

  test('every step references only known bands', () => {
    const known = new Set(bands.map((b) => b.id))
    for (const step of steps) {
      for (const entry of step.bands) {
        expect(known.has(entry.band)).toBe(true)
      }
    }
  })
})
