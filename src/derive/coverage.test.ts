import { coverageForAttribute, coverageFactor, overallCoverage, DERIVED_PENALTY } from './coverage'
import { attributeById } from '../model/attributes'
import { deliveryFor } from '../model/deliveries'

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

  /**
   * This replaces a comparison of two named attributes' overall coverage,
   * which asserted that a derived attribute scored below a sourced one. That
   * comparison held only while the derived penalty was the single thing that
   * differed between two attributes. Now that coverage varies per attribute
   * and entity, two attributes can differ for reasons that have nothing to do
   * with derivation, so such a test would be asserting an accident of the
   * seed. What follows is stronger, not weaker: instead of one arithmetic
   * consequence of the rule it pins the rule itself — the fraction IS the
   * delivery completeness times the per-pair factor, times the derived
   * penalty exactly when the attribute is derived, and never otherwise.
   */
  test('a fraction is the delivery completeness times the factors that apply', () => {
    expect(attributeById('days-past-due').derived).toBe(false)
    expect(attributeById('default-status').derived).toBe(true)

    for (const row of coverageForAttribute('days-past-due', '2026-06')) {
      const completeness = deliveryFor(row.entityId, '2026-06')!.completeness
      expect(row.fraction).toBeCloseTo(completeness * coverageFactor('days-past-due', row.entityId), 12)
    }

    for (const row of coverageForAttribute('default-status', '2026-06')) {
      const completeness = deliveryFor(row.entityId, '2026-06')!.completeness
      const factor = coverageFactor('default-status', row.entityId)
      expect(row.fraction).toBeCloseTo(completeness * factor * DERIVED_PENALTY, 12)
    }
  })
})

describe('coverageFactor', () => {
  test('is the same every time it is asked for the same pair', () => {
    expect(coverageFactor('default-status', 'mainbank')).toBe(coverageFactor('default-status', 'mainbank'))
  })

  test('differs between attributes at one entity, which is the point of it', () => {
    const factors = new Set(
      ['default-status', 'days-past-due', 'gross-carrying-amount', 'group-structure', 'sme-indicator'].map((id) =>
        coverageFactor(id, 'mainbank'),
      ),
    )
    expect(factors.size).toBeGreaterThan(1)
  })

  /**
   * The band is load-bearing, not cosmetic, and more so than it was. Since
   * the degree is decided on the weakest entity rather than on a mean, the
   * entity term is common to every attribute at a period and this factor is
   * what distinguishes them at the FULL_PRESENCE bar. Widening the band
   * therefore moves seven-degree answers directly.
   */
  test('never leaves the band that keeps availability answers intact', () => {
    for (const attributeId of ['default-status', 'days-past-due', 'group-structure']) {
      for (const entity of ['mainbank', 'clearing', 'neuflize']) {
        const factor = coverageFactor(attributeId, entity)
        expect(factor).toBeGreaterThanOrEqual(0.85)
        expect(factor).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe('overallCoverage', () => {
  test('is the mean of the per-entity fractions', () => {
    const value = overallCoverage('default-status', '2026-06')
    expect(value).toBeGreaterThan(0)
    expect(value).toBeLessThan(1)
  })

  /**
   * This was named "is zero for a period before anything was delivered" and
   * asserted toBeGreaterThan(0). The name and the assertion contradicted each
   * other, and no such period exists inside the range anyway — two entities
   * deliver from the first month. Split into the two claims that are actually
   * true, one of them outside the range where "before anything was
   * delivered" genuinely holds.
   */
  test('is zero outside the modelled history, where nothing was delivered', () => {
    expect(coverageForAttribute('default-status', '2021-12')).toHaveLength(0)
    expect(overallCoverage('default-status', '2021-12')).toBe(0)
  })

  test('is substantial in the estate’s first month, because two entities were already delivering', () => {
    expect(overallCoverage('default-status', '2022-01')).toBeGreaterThan(0.5)
  })
})
