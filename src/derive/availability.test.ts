import {
  availabilityFor,
  availabilityBasis,
  availabilityLabel,
  portfolioAvailability,
  FULL_PRESENCE,
  MEANINGFUL_PRESENCE,
} from './availability'
import { requirementsForUseCase } from '../model/requirements'
import { attributes } from '../model/attributes'
import { overallCoverage } from './coverage'

describe('availabilityFor', () => {
  test('an orphan attribute is data without a concept', () => {
    expect(availabilityFor('legacy-risk-indicator', '2026-06')).toBe('data-without-concept')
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
    expect(availabilityFor('legacy-risk-indicator', '2026-06')).toBe('data-without-concept')
    expect(availabilityFor('pd-ifrs9-lifetime', '2026-06')).toBe('concept-without-data')
  })

  /**
   * The finding this replaces: forbearance status answered "Have it" at
   * 2026-06 over a coverage table reading 88 · 93 · 89 · 80 · 37 · 29. The
   * mean of those is comfortably over the old bar, which is exactly what a
   * mean is for and exactly why it is the wrong statistic here — the seven
   * degrees exist to expose what an average hides.
   */
  test('an attribute an entity is short of is not "have it", whatever the mean says', () => {
    expect(overallCoverage('forbearance-status', '2026-06')).toBeGreaterThan(0.55)
    expect(availabilityFor('forbearance-status', '2026-06')).toBe('have-it-partially')

    const basis = availabilityBasis('forbearance-status', '2026-06')
    expect(basis.weakest!.fraction).toBeLessThan(FULL_PRESENCE)
  })

  test('nothing answers "have it" while an entity it is judged on falls short', () => {
    for (const attribute of attributes) {
      const basis = availabilityBasis(attribute.id, '2026-06')
      if (basis.degree !== 'have-it') continue
      for (const row of basis.judged) {
        expect(row.fraction).toBeGreaterThanOrEqual(FULL_PRESENCE)
      }
    }
  })

  test('the answer names the entities it did and did not judge', () => {
    const basis = availabilityBasis('forbearance-status', '2026-06')
    expect(basis.judged.map((row) => row.entityId)).toEqual(['mainbank', 'ics', 'new10', 'neuflize'])
    expect(basis.onboarding.map((row) => row.entityId)).toEqual(['aahg', 'clearing'])
  })

  /**
   * Degree 7 was unreachable: it tested coverage === 0, and the generator's
   * floor is well above zero, so "new source, new delivery agreement, a
   * project" never appeared anywhere in the estate. It is reachable on its
   * own terms now — nobody delivers it meaningfully — and January 2022 is
   * where it lives, because in the estate's first month two entities had
   * just started and nothing had meaningfully arrived from either.
   */
  test('an attribute nobody delivers meaningfully is have-nothing', () => {
    expect(availabilityFor('gross-carrying-amount', '2022-01')).toBe('have-nothing')

    const basis = availabilityBasis('gross-carrying-amount', '2022-01')
    for (const row of basis.judged) {
      expect(row.fraction).toBeLessThan(MEANINGFUL_PRESENCE)
    }
  })

  test('every degree the environment can reach is reached somewhere', () => {
    const reached = new Set<string>()
    for (const period of ['2022-01', '2022-06', '2024-06', '2026-06']) {
      for (const attribute of attributes) reached.add(availabilityFor(attribute.id, period))
    }

    expect([...reached].sort()).toEqual([
      'concept-without-data',
      'data-without-concept',
      'have-it',
      'have-it-differently',
      'have-it-partially',
      'have-nothing',
    ])
  })

  /**
   * The opposite failure to the one above, and just as bad: a bar so high
   * that every attribute reads as broken says nothing at all. The estate has
   * real gaps and real strengths, and both have to be visible at the period
   * a visitor lands on.
   */
  test('the estate does not read as uniformly broken at the landing period', () => {
    const counts = new Map<string, number>()
    for (const attribute of attributes) {
      const degree = availabilityFor(attribute.id, '2026-06')
      counts.set(degree, (counts.get(degree) ?? 0) + 1)
    }

    expect(counts.get('have-it')).toBeGreaterThan(10)
    expect(counts.get('have-it-partially')).toBeGreaterThan(10)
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

  /**
   * The period switch claimed to recompute the estate with the definitions
   * that held at the time. Measured, the availability distribution was
   * identical from mid-2022 onward and only the coverage percentages moved,
   * which makes the control a filter dressed as a recomputation. Approval
   * and deviation both have dates now, so the answer genuinely differs
   * between periods that differ in more than delivery volume.
   */
  test('the distribution differs between every named period', () => {
    const distributions = ['2022-01', '2022-06', '2023-06', '2024-06', '2026-06'].map((period) =>
      JSON.stringify(portfolioAvailability('anacredit', period)),
    )
    expect(new Set(distributions).size).toBe(distributions.length)
  })

  test('a term approved in 2023 is not approved in 2022', () => {
    expect(availabilityFor('sme-indicator', '2022-06')).toBe('concept-without-data')
    expect(availabilityFor('sme-indicator', '2026-06')).toBe('have-it-differently')
  })

  test('an attribute whose term did not exist yet is have-nothing', () => {
    expect(availabilityFor('pd-ifrs9-lifetime', '2024-06')).toBe('have-nothing')
    expect(availabilityFor('pd-ifrs9-lifetime', '2026-06')).toBe('concept-without-data')
  })

  test('the answer changes as at an earlier period', () => {
    const now = portfolioAvailability('anacredit', '2026-06')
    const then = portfolioAvailability('anacredit', '2022-06')
    expect(now).not.toEqual(then)
  })
})
