import {
  EVIDENCE_LADDER,
  concludesDesign,
  concludesOperation,
  deviationsCounted,
  highestOf,
  sufficient,
} from './controlTesting'

/**
 * DESIGN AGAINST OPERATING EFFECTIVENESS, WHICH IS THE CORE OF CONTROL TESTING.
 *
 * Everything here is a claim §6.7 makes in as many words, checked as behaviour
 * rather than as copy. The two that matter most are the two a careful author
 * still gets wrong: a design may be settled by one walk-through and an
 * operation never may, and an item nobody could test is a **deviation** rather
 * than a gap in the population.
 */

const REPERFORMED = ['enquiry', 'observation', 'reperformance'] as const

describe('the evidence hierarchy', () => {
  test('it is ordered, and enquiry sits at the bottom of it', () => {
    expect([...EVIDENCE_LADDER]).toEqual(['enquiry', 'observation', 'inspection of documents', 'reperformance'])
  })

  test('the highest rung reached is the one named', () => {
    expect(highestOf(['enquiry', 'inspection of documents', 'observation'])).toBe('inspection of documents')
    expect(highestOf([])).toBeNull()
  })

  test('enquiry alone is never sufficient, and anything above it is', () => {
    expect(sufficient(['enquiry'])).toBe(false)
    expect(sufficient([])).toBe(false)
    expect(sufficient(['enquiry', 'observation'])).toBe(true)
  })
})

describe('what may be concluded from what', () => {
  test('a design is settled by one walk-through of the framework', () => {
    const sound = concludesDesign({ frameworks: 1, required: 3, missing: [] })
    expect(sound.reached).toBe(true)
    expect(sound.verdict).toMatch(/effective/i)
    expect(sound.verdict).not.toMatch(/not effective/i)
  })

  test('a framework asking for a check nobody wrote is a design that is not effective', () => {
    const deficient = concludesDesign({ frameworks: 1, required: 3, missing: ['plausibility'] })
    expect(deficient.reached).toBe(true)
    expect(deficient.verdict).toMatch(/not effective/i)
  })

  test('an element nothing stands over cannot be tested at all', () => {
    const nothing = concludesDesign({ frameworks: 0, required: 0, missing: [] })
    expect(nothing.reached).toBe(false)
  })

  test('an operation is never concluded from a single close', () => {
    const one = concludesOperation({ closes: 1, items: 400, deviated: 0, untestable: 0, evidence: REPERFORMED })
    expect(one.reached).toBe(false)
    expect(one.verdict).toMatch(/close/i)

    const several = concludesOperation({ closes: 3, items: 400, deviated: 0, untestable: 0, evidence: REPERFORMED })
    expect(several.reached).toBe(true)
  })

  test('an operation on somebody’s word alone is not concluded however long the range', () => {
    const said = concludesOperation({ closes: 12, items: 0, deviated: 0, untestable: 0, evidence: ['enquiry'] })
    expect(said.reached).toBe(false)
    expect(said.verdict).toMatch(/enquiry/i)
  })

  /**
   * THE ONE THIS FILE EXISTS FOR.
   *
   * Two shapes, and each of them is a way of reading one question's answer off
   * the other's evidence. A control whose checks all passed all year may still
   * be asking for a check nobody ever wrote — clean operation, deficient
   * design. And a control that asks for exactly the right things may not have
   * run — sound design, failed operation. An environment that derived either
   * verdict from the other's evidence gets one of these two backwards.
   */
  test('a clean operation does not make the design effective', () => {
    const seen = { frameworks: 1, required: 3, missing: ['plausibility'] }
    expect(concludesDesign(seen).verdict).toMatch(/not effective/i)
    expect(
      concludesOperation({ closes: 3, items: 120, deviated: 0, untestable: 0, evidence: REPERFORMED }).verdict,
    ).not.toMatch(/not effective/i)
  })

  test('a sound design does not make the operation effective', () => {
    expect(concludesDesign({ frameworks: 1, required: 3, missing: [] }).verdict).not.toMatch(/not effective/i)
    expect(
      concludesOperation({ closes: 3, items: 120, deviated: 4, untestable: 0, evidence: REPERFORMED }).verdict,
    ).toMatch(/not effective/i)
  })

  test('each conclusion says in its own words what the other’s evidence could not have settled', () => {
    expect(concludesDesign({ frameworks: 1, required: 3, missing: [] }).detail).toMatch(/operat/i)
    expect(
      concludesOperation({ closes: 3, items: 120, deviated: 0, untestable: 0, evidence: REPERFORMED }).detail,
    ).toMatch(/design/i)
  })
})

describe('an item nobody could test', () => {
  test('it counts as a deviation rather than as a gap in the population', () => {
    expect(deviationsCounted({ deviated: 2, untestable: 3 })).toBe(5)
  })

  test('and it is enough on its own to leave the operation not effective', () => {
    const only = concludesOperation({ closes: 3, items: 40, deviated: 0, untestable: 1, evidence: REPERFORMED })
    expect(only.reached).toBe(true)
    expect(only.verdict).toMatch(/not effective/i)
  })

  test('a month with nothing to test is not a month that passed', () => {
    const empty = concludesOperation({ closes: 3, items: 0, deviated: 0, untestable: 0, evidence: REPERFORMED })
    expect(empty.reached).toBe(false)
  })

  /**
   * AND NO EVIDENCE AT ALL IS NOT THE SAME NOTHING AS SOMEBODY'S WORD.
   *
   * *Enquiry only* is the trap the hierarchy exists to name: there is a person
   * who will tell you it runs. An empty ladder is an absence rather than a
   * trap, and calling it enquiry credits the pack with a conversation that
   * never happened.
   */
  test('no evidence at all is reported as that, not as enquiry', () => {
    expect(concludesOperation({ closes: 3, items: 0, deviated: 0, untestable: 0, evidence: [] }).verdict).toBe(
      'no evidence at all',
    )
    expect(
      concludesOperation({ closes: 3, items: 1, deviated: 0, untestable: 1, evidence: ['enquiry'] }).verdict,
    ).toBe('enquiry only')
  })
})
