import {
  availabilityFor,
  availabilityBasis,
  availabilityLabel,
  portfolioAvailability,
  FULL_PRESENCE,
  MEANINGFUL_PRESENCE,
} from './availability'
import { requirementsForUseCase } from '../model/requirements'
import { attributes, attributeById } from '../model/attributes'
import { unsourcedAttributes } from '../model/sources'
import { entities, stillOnboarding } from '../model/entities'
import { termById, approvedAsAt } from '../model/terms'
import { overallCoverage, coverageForAttribute } from './coverage'

describe('availabilityFor', () => {
  test('an orphan attribute is data without a concept', () => {
    expect(availabilityFor('legacy-risk-indicator', '2026-06')).toBe('data-without-concept')
  })

  /**
   * Degree 5 is "it is in the model, it is not in the store": the concept is
   * settled and the data is missing. A term still in the approval queue is
   * the exact inverse — the data is arriving and the meaning is what has not
   * been settled — so answering degree 5 for it stated the opposite of the
   * case, directly above a coverage table showing the data.
   */
  test('a term still awaiting approval is not a settled concept', () => {
    expect(availabilityFor('pd-ifrs9-lifetime', '2026-06')).toBe('data-without-concept')
    expect(availabilityBasis('pd-ifrs9-lifetime', '2026-06').reason).toBe('awaiting-approval')
  })

  test('nothing answers degree 5 while its own term is unapproved as at the period', () => {
    for (const period of ['2022-01', '2022-06', '2024-06', '2026-06']) {
      for (const attribute of attributes) {
        if (availabilityFor(attribute.id, period) !== 'concept-without-data') continue
        const term = termById(attributeById(attribute.id).termId)
        expect(approvedAsAt(term, period)).toBe(true)
      }
    }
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
    expect(availabilityBasis('legacy-risk-indicator', '2026-06').reason).toBe('no-term')
    expect(availabilityBasis('pd-ifrs9-lifetime', '2026-06').reason).toBe('awaiting-approval')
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
   * WHO IS ONBOARDING IS ONE QUESTION WITH ONE ANSWER.
   *
   * This filtered on the twelve months alone and so read the edge of the
   * record the way the sourcing screen had already been corrected not to: for
   * the whole of 2022 no entity had reached a full year, so every live entity
   * fell in the onboarding bucket, the basis fell through to judging all of
   * them, and the drawer then reported `onboarding: []` — naming nobody. The
   * sourcing screen, one click away, said two were in steady state and every
   * figure below was a steady-state figure. Both statements were on screen at
   * the same period, and they cannot both be true.
   */
  test('an entity already delivering when the record opened is judged, not treated as onboarding', () => {
    for (const period of ['2022-01', '2022-06'] as const) {
      const basis = availabilityBasis('days-past-due', period)
      expect(basis.judged.map((row) => row.entityId)).toEqual(['mainbank', 'ics'])
      expect(basis.steadyState).toBe(true)
      expect(basis.onboarding).toEqual([])
    }
  })

  test('an entity that joined inside the record is named as onboarding through its first year', () => {
    const basis = availabilityBasis('days-past-due', '2022-07')
    expect(basis.judged.map((row) => row.entityId)).toEqual(['mainbank', 'ics'])
    expect(basis.onboarding.map((row) => row.entityId)).toEqual(['new10'])
  })

  /**
   * The two screens, at the three periods, on one function. `stillOnboarding`
   * is the model's, and both readers call it rather than restating twelve
   * months in their own words.
   */
  test('the basis names exactly the entities the model calls onboarding', () => {
    for (const period of ['2022-01', '2022-06', '2026-06'] as const) {
      const basis = availabilityBasis('days-past-due', period)
      const onboarding = entities.filter((entity) => stillOnboarding(entity, period)).map((entity) => entity.id)
      expect(basis.onboarding.map((row) => row.entityId)).toEqual(onboarding)
    }
  })

  /**
   * This used to assert that gross carrying amount was "have nothing" at
   * January 2022, and it passed for a reason that was not true of the bank:
   * the delivery generator ramped the two entities that were already
   * delivering when the record opens, so the whole estate sat at 13% in its
   * first month. With the ramp applied only to entities that genuinely joined
   * inside the history, January 2022 is a bank with data — so the floor is
   * never breached and degree 7 does not occur in this estate.
   *
   * What is asserted instead is the rule itself, which is the part that has
   * to hold: nothing answers a "we do not have it" degree while an entity is
   * meaningfully delivering it.
   */
  test('no attribute answers have-nothing while an entity is meaningfully delivering it', () => {
    for (const period of ['2022-01', '2022-06', '2024-06', '2026-06']) {
      for (const attribute of attributes) {
        const basis = availabilityBasis(attribute.id, period)
        if (basis.degree !== 'have-nothing') continue
        expect(basis.best === null || basis.best.fraction < MEANINGFUL_PRESENCE).toBe(true)
      }
    }
  })

  test('the estate holds data in its first month rather than nothing', () => {
    expect(availabilityFor('gross-carrying-amount', '2022-01')).not.toBe('have-nothing')

    const basis = availabilityBasis('gross-carrying-amount', '2022-01')
    expect(basis.best!.fraction).toBeGreaterThan(MEANINGFUL_PRESENCE)
  })

  /**
   * Six of the seven. The one absent is absent for a stated reason rather
   * than by oversight: 'have-it-elsewhere' needs the cross-domain search,
   * which does not exist in this environment and is not faked.
   */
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
   * Degree 5 — agreed, modelled, nobody ever went and got it — is the answer
   * that separates a fortnight's work from a delivery agreement, and this
   * estate could not produce it at all: every term had exactly one attribute
   * and every attribute arrived in the feed. An environment that can never
   * say "we have the concept, someone has to source it" understates what a
   * new question costs.
   */
  test('an attribute nobody registered a source for is a concept without data', () => {
    const unsourced = unsourcedAttributes()
    expect(unsourced.length).toBeGreaterThan(0)

    const settled = unsourced.filter((attribute) => approvedAsAt(termById(attribute.termId), '2026-06'))
    expect(settled.length).toBeGreaterThan(0)

    for (const attribute of settled) {
      expect(availabilityFor(attribute.id, '2026-06')).toBe('concept-without-data')
      expect(availabilityBasis(attribute.id, '2026-06').reason).toBe('not-sourced')
    }
  })

  test('an unsourced attribute reads zero at every entity, not merely low', () => {
    const attribute = unsourcedAttributes()[0]!
    for (const row of coverageForAttribute(attribute.id, '2026-06')) {
      expect(row.fraction).toBe(0)
    }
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
    expect(total).toBe(requirementsForUseCase('anacredit', '2026-06').length)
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

  /**
   * This used to be asserted of the SME indicator, requested in April 2022 and
   * approved in February 2023 — which was the lexicon starting from zero. A
   * bank does not spend its first year agreeing what a small enterprise is; it
   * has had that settled for decades, and the term is now in force before the
   * record opens along with the rest of the spine. The rule is unchanged and
   * has to be shown on a term the record genuinely did approve: the impairment
   * allowance was requested in November 2023 and approved in August 2024.
   */
  test('a term approved in 2024 was not approved in 2023', () => {
    expect(availabilityBasis('impairment-allowance', '2023-12').reason).toBe('awaiting-approval')
    expect(availabilityBasis('impairment-allowance', '2026-06').reason).toBe('weakest-entity')
  })

  /**
   * And the other half of the same correction: a term the bank has always had
   * is settled in the first month of the record, not pending in it.
   */
  test('the settled vocabulary is not in the approval queue in January 2022', () => {
    for (const id of ['gross-carrying-amount', 'counterparty-sector', 'days-past-due', 'obligor-rating-grade']) {
      expect(availabilityBasis(id, '2022-01').reason).not.toBe('awaiting-approval')
      expect(availabilityFor(id, '2022-01')).not.toBe('data-without-concept')
    }
  })

  /**
   * A term first requested in 2025 did not exist in 2024 — but the figure was
   * already being produced and delivered, which is exactly the estate's own
   * argument. Data in the store against a concept nobody has settled is
   * degree 6, not degree 7, and the answer has to agree with the coverage
   * table printed directly beneath it.
   */
  test('an attribute whose term did not exist yet is data without a concept', () => {
    expect(availabilityFor('pd-ifrs9-lifetime', '2024-06')).toBe('data-without-concept')
    expect(availabilityBasis('pd-ifrs9-lifetime', '2024-06').reason).toBe('term-not-yet-requested')
  })

  /**
   * This compared June 2026 with June 2022 and asserted only not.toEqual,
   * which the delivery ramp alone would satisfy — the two periods differ in
   * how much arrived, so the test could pass without any of the period-aware
   * approval or conflict logic existing at all. December 2024 against
   * January 2025 is a month apart, no entity onboards between them and
   * nothing ramps; what changes is the IFRS 9 model recalibration, which
   * re-cuts two definitions. The test names the cause rather than asserting
   * that something, somewhere, moved.
   */
  test('a definition change alone moves the answer, with no change in what was delivered', () => {
    expect(availabilityFor('pd-regulatory', '2024-12')).toBe('have-it-partially')
    expect(availabilityFor('pd-regulatory', '2025-01')).toBe('have-it-differently')
    expect(availabilityFor('lgd-downturn', '2024-12')).toBe('have-it-partially')
    expect(availabilityFor('lgd-downturn', '2025-01')).toBe('have-it-differently')

    const before = portfolioAvailability('ifrs9-ecl', '2024-12')
    const after = portfolioAvailability('ifrs9-ecl', '2025-01')
    expect(after['have-it-differently']).toBeGreaterThan(before['have-it-differently'])
  })

  /**
   * The other half of the same claim: an approval, with no deviation and no
   * delivery change involved. This was the SME indicator until the lexicon
   * stopped starting from zero — a term a bank has had settled for decades
   * cannot be the one demonstrating an approval landing mid-history. The
   * impairment allowance is a term this record really did approve: pending in
   * July 2024, in the lexicon from August. No entity onboards between the two
   * months and nothing ramps.
   */
  test('an approval alone moves the answer', () => {
    expect(availabilityBasis('impairment-allowance', '2024-07').reason).toBe('awaiting-approval')
    expect(availabilityBasis('impairment-allowance', '2024-08').reason).not.toBe('awaiting-approval')
  })
})
