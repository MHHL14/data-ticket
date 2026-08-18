import { describe, expect, test } from 'vitest'
import { MAX_REDUCTION, calculateStep, calculateSensitivity } from './businessCase'

const split = { waiting: 40, reexplaining: 30, checking: 30 }

describe('calculateStep', () => {
  test('returns zero freed capacity when no fte is entered', () => {
    const result = calculateStep({ fte: null, timeSplit: split, reductions: { reexplaining: 50, checking: 50 } })
    expect(result.freedFte).toBe(0)
    expect(result.hasBaseline).toBe(false)
  })

  test('never reduces waiting time', () => {
    const result = calculateStep({ fte: 10, timeSplit: { waiting: 100, reexplaining: 0, checking: 0 }, reductions: { reexplaining: 100, checking: 100 } })
    expect(result.freedFte).toBe(0)
  })

  test('reduces only the reducible share', () => {
    const result = calculateStep({ fte: 10, timeSplit: split, reductions: { reexplaining: 50, checking: 0 } })
    expect(result.freedFte).toBeCloseTo(1.5, 5)
  })

  test('caps every reduction at the maximum so review effort always remains', () => {
    expect(MAX_REDUCTION).toBe(85)
    const result = calculateStep({ fte: 10, timeSplit: split, reductions: { reexplaining: 100, checking: 100 } })
    expect(result.freedFte).toBeCloseTo(5.1, 5)
    expect(result.residualReviewFte).toBeCloseTo(0.9, 5)
  })

  test('reports the residual review effort separately', () => {
    const result = calculateStep({ fte: 10, timeSplit: split, reductions: { reexplaining: 85, checking: 85 } })
    expect(result.residualReviewFte).toBeCloseTo(0.9, 5)
  })
})

describe('calculateSensitivity', () => {
  test('shows what remains when every reduction drops ten points', () => {
    const input = { fte: 10, timeSplit: split, reductions: { reexplaining: 50, checking: 50 } }
    const result = calculateSensitivity(input, 10)
    expect(result.freedFte).toBeCloseTo(2.4, 5)
  })

  test('never drops a reduction below zero', () => {
    const input = { fte: 10, timeSplit: split, reductions: { reexplaining: 5, checking: 5 } }
    const result = calculateSensitivity(input, 10)
    expect(result.freedFte).toBe(0)
  })
})
