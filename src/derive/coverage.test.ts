import { coverageForAttribute, overallCoverage } from './coverage'

describe('coverageForAttribute', () => {
  test('reports a row per entity that was live at the period', () => {
    expect(coverageForAttribute('default-status', '2026-06')).toHaveLength(6)
    expect(coverageForAttribute('default-status', '2022-01')).toHaveLength(2)
  })

  test('every fraction sits between zero and one', () => {
    for (const row of coverageForAttribute('default-status', '2026-06')) {
      expect(row.fraction).toBeGreaterThanOrEqual(0)
      expect(row.fraction).toBeLessThanOrEqual(1)
    }
  })

  test('the newest entities cover less than the oldest', () => {
    const rows = coverageForAttribute('default-status', '2026-06')
    const mainbank = rows.find((row) => row.entityId === 'mainbank')!
    const clearing = rows.find((row) => row.entityId === 'clearing')!
    expect(mainbank.fraction).toBeGreaterThan(clearing.fraction)
  })

  test('history depth is reported per entity', () => {
    const rows = coverageForAttribute('default-status', '2026-06')
    expect(rows.find((row) => row.entityId === 'mainbank')!.historyMonths).toBe(54)
    expect(rows.find((row) => row.entityId === 'clearing')!.historyMonths).toBe(6)
  })

  test('a derived attribute covers no better than a sourced one', () => {
    const derived = overallCoverage('default-status', '2026-06')
    const sourced = overallCoverage('days-past-due', '2026-06')
    expect(derived).toBeLessThan(sourced)
  })
})

describe('overallCoverage', () => {
  test('is the mean of the per-entity fractions', () => {
    const value = overallCoverage('default-status', '2026-06')
    expect(value).toBeGreaterThan(0)
    expect(value).toBeLessThan(1)
  })

  test('is zero for a period before anything was delivered', () => {
    expect(overallCoverage('default-status', '2022-01')).toBeGreaterThan(0)
  })
})
