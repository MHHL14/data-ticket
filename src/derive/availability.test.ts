import { availabilityFor, availabilityLabel, portfolioAvailability } from './availability'
import { requirementsForUseCase } from '../model/requirements'

describe('availabilityFor', () => {
  test('an orphan attribute is data without a concept', () => {
    expect(availabilityFor('legacy-risk-indicator', '2026-06')).toBe('data-without-concept')
  })

  test('a well covered, approved attribute is have-it', () => {
    expect(availabilityFor('gross-carrying-amount', '2026-06')).toBe('have-it')
  })

  test('an unapproved term is a concept without data', () => {
    expect(availabilityFor('pd-ifrs9-lifetime', '2026-06')).toBe('concept-without-data')
  })

  test('a term two consumers define differently is have-it-differently', () => {
    expect(availabilityFor('sme-indicator', '2026-06')).toBe('have-it-differently')
  })

  test('a derived attribute at partial coverage is have-it-partially', () => {
    expect(availabilityFor('group-structure', '2026-06')).toBe('have-it-partially')
  })

  test('every degree has a human label', () => {
    expect(availabilityLabel('have-it')).toBe('Have it')
    expect(availabilityLabel('data-without-concept')).toBe('Have the data, not the concept')
  })

  test('meaning is settled before supply is asked about', () => {
    // An attribute nobody has defined is not a coverage question. Both of these
    // are well covered at this period; the answer is about the concept, not the data.
    expect(availabilityFor('legacy-risk-indicator', '2026-06')).toBe('data-without-concept')
    expect(availabilityFor('pd-ifrs9-lifetime', '2026-06')).toBe('concept-without-data')
  })
})

describe('portfolioAvailability', () => {
  test('every requirement of a consumer falls into exactly one degree', () => {
    const counts = portfolioAvailability('anacredit', '2026-06')
    const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
    expect(total).toBe(requirementsForUseCase('anacredit').length)
  })

  test('a consumer has requirements in more than one degree', () => {
    const counts = portfolioAvailability('anacredit', '2026-06')
    const used = Object.values(counts).filter((count) => count > 0)
    expect(used.length).toBeGreaterThan(1)
  })

  test('the answer changes as at an earlier period', () => {
    const now = portfolioAvailability('anacredit', '2026-06')
    const then = portfolioAvailability('anacredit', '2022-06')
    expect(now).not.toEqual(then)
  })
})
