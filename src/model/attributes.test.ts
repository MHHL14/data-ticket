import { attributes, attributeById, orphanAttributes } from './attributes'
import { terms } from './terms'

describe('attributes', () => {
  test('there are enough to make the estate realistic', () => {
    expect(attributes.length).toBeGreaterThanOrEqual(200)
    expect(attributes.length).toBeLessThanOrEqual(230)
  })

  test('every attribute id is unique', () => {
    expect(new Set(attributes.map((attribute) => attribute.id)).size).toBe(attributes.length)
  })

  test('every non-orphan attribute points at a real term', () => {
    const known = new Set(terms.map((term) => term.id))
    for (const attribute of attributes.filter((candidate) => !candidate.orphan)) {
      expect(known.has(attribute.termId)).toBe(true)
    }
  })

  test('the spine attributes are present and critical', () => {
    expect(attributeById('default-status').cde).toBe(true)
    expect(attributeById('days-past-due').cde).toBe(true)
  })

  test('the default status attribute is derived', () => {
    expect(attributeById('default-status').derived).toBe(true)
  })
})

describe('orphanAttributes', () => {
  test('some attributes sit in the store with no term against them', () => {
    const orphans = orphanAttributes()
    expect(orphans.length).toBeGreaterThan(0)
    expect(orphans.length).toBeLessThan(30)
  })
})

/**
 * The unsourced attributes used to be tested here, against a boolean this file
 * drew onto every attribute. Where a datum originates is a relation rather
 * than a flag, so the three assertions moved with it to `sources.test.ts`,
 * unchanged and joined there by the one that matters most: that replacing the
 * boolean left the same nine attributes with no source behind them.
 */
