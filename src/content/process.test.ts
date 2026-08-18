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

  test('every step names an accountable and a reviewer role', () => {
    const knownRoles = new Set([
      'Use Case Owner',
      'Grid Lead',
      'Requirements & Modelling Team',
      'Data Product Owner',
      'FRIM Lexicon Expert',
      'Report Owner',
      'Data Owner',
    ])
    for (const step of steps) {
      expect(step.accountable.length).toBeGreaterThan(0)
      expect(step.reviewer.length).toBeGreaterThan(0)
      expect(knownRoles.has(step.accountable)).toBe(true)
      expect(knownRoles.has(step.reviewer)).toBe(true)
    }
  })

  test('step 1 (Business Needs) matches the observed RACI: Use Case Owner accountable, Grid Lead reviewing', () => {
    const step = steps.find((s) => s.number === 1)!
    expect(step.accountable).toBe('Use Case Owner')
    expect(step.reviewer).toBe('Grid Lead')
  })

  test('step 2 (FRIM Lexicon Mapping) matches the observed RACI: Data Product Owner accountable, FRIM Lexicon Expert reviewing', () => {
    const step = steps.find((s) => s.number === 2)!
    expect(step.accountable).toBe('Data Product Owner')
    expect(step.reviewer).toBe('FRIM Lexicon Expert')
  })
})
