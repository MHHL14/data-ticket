import { sortByDemand } from './attributeOrder'
import { attributes } from '../model/attributes'
import { useCasesForAttribute } from '../model/requirements'

describe('sortByDemand', () => {
  test('the first attribute is requested by at least as many consumers as the second', () => {
    const sorted = sortByDemand(attributes)
    const first = sorted[0]!
    const second = sorted[1]!
    expect(useCasesForAttribute(first.id).length).toBeGreaterThanOrEqual(useCasesForAttribute(second.id).length)
  })

  test('the order does not depend on where an attribute sits in the source array', () => {
    const forward = sortByDemand(attributes).map((attribute) => attribute.id)
    const backward = sortByDemand([...attributes].reverse()).map((attribute) => attribute.id)
    expect(backward).toEqual(forward)
  })

  test('ties are broken by name, ascending', () => {
    const sorted = sortByDemand(attributes)
    for (let i = 1; i < sorted.length; i += 1) {
      const previous = sorted[i - 1]!
      const current = sorted[i]!
      if (useCasesForAttribute(previous.id).length === useCasesForAttribute(current.id).length) {
        expect(previous.name.localeCompare(current.name)).toBeLessThanOrEqual(0)
      }
    }
  })
})
