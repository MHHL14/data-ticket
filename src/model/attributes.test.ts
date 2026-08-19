import { attributes, attributeById, orphanAttributes, unsourcedAttributes } from './attributes'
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

describe('unsourcedAttributes', () => {
  test('some concepts are modelled with nothing behind them', () => {
    const unsourced = unsourcedAttributes()
    expect(unsourced.length).toBeGreaterThan(0)
    expect(unsourced.length).toBeLessThan(attributes.length * 0.15)
  })

  /**
   * The two exceptional cases are opposites and must not overlap: an orphan
   * is data with no concept, an unsourced attribute is a concept with no
   * data. One row claiming both would be claiming nothing.
   */
  test('no attribute is both an orphan and unsourced', () => {
    for (const attribute of unsourcedAttributes()) {
      expect(attribute.orphan).toBe(false)
    }
  })

  test('the spine every consumer asks for is all sourced', () => {
    expect(attributeById('days-past-due').sourced).toBe(true)
    expect(attributeById('gross-carrying-amount').sourced).toBe(true)
  })
})
