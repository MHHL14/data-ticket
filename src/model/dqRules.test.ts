import {
  criticalElementsWithoutRule,
  dqRules,
  guardsNothingThatArrives,
  ruleById,
  ruleCountByCategory,
  rulesAsAt,
  rulesForAttribute,
} from './dqRules'
import { attributes, attributeById, findAttribute } from './attributes'
import { requirements, useCasesForAttribute } from './requirements'
import { isSourced } from './sources'
import { approvedAsAt, termById } from './terms'
import { CURRENT_PERIOD, periodIndex, recordIndex, IN_FORCE_AT_OPEN } from './periods'

/**
 * The rule catalogue. Two properties carry this whole block and neither may be
 * a number somebody wrote down: rules cluster on the attributes the estate is
 * pressed hardest for, and the attributes carrying none include critical data
 * elements. Both fall out of demand, sourcing and the lexicon — so the tests
 * pin the mechanism rather than the totals.
 */
describe('dqRules', () => {
  test('every rule guards an attribute that exists, and none guards shadow data', () => {
    for (const rule of dqRules) {
      const attribute = findAttribute(rule.attributeId)
      expect(attribute).not.toBeNull()
      expect(attribute!.orphan).toBe(false)
      expect(rule.checks.length).toBeGreaterThan(0)
    }
  })

  test('the catalogue is around the size the estate says it is', () => {
    expect(dqRules.length).toBeGreaterThan(160)
    expect(dqRules.length).toBeLessThan(200)
  })

  test('every rule id is its own', () => {
    expect(new Set(dqRules.map((rule) => rule.id)).size).toBe(dqRules.length)
  })

  test('all five categories are in use', () => {
    const counts = ruleCountByCategory()
    for (const category of ['completeness', 'validity', 'consistency', 'timeliness', 'plausibility'] as const) {
      expect(counts[category]).toBeGreaterThan(0)
    }
    // And the split is counted rather than stored: the five add up to the whole.
    expect(Object.values(counts).reduce((total, count) => total + count, 0)).toBe(dqRules.length)
  })

  /**
   * A rule cannot be in force before the lexicon agreed what the datum means,
   * nor before anybody asked for it. Both dates come from elsewhere in the
   * estate, so the catalogue cannot quietly contradict either.
   */
  test('no rule predates the term it rests on or the first consumer that asked', () => {
    for (const rule of dqRules) {
      const attribute = attributeById(rule.attributeId)
      const term = termById(attribute.termId)
      const raised = requirements
        .filter((requirement) => requirement.attributeId === rule.attributeId)
        .map((requirement) => periodIndex(requirement.raisedAt))

      expect(recordIndex(rule.inForceFrom)).toBeGreaterThanOrEqual(recordIndex(term.approvedAt!))
      if (raised.length > 0) expect(recordIndex(rule.inForceFrom)).toBeGreaterThanOrEqual(Math.min(...raised))
    }
  })

  /**
   * The edge of the record is not an assertion. A check on the gross carrying
   * amount was not invented in January 2022; it was running long before this
   * record opened, and the model has a marker that says so.
   */
  test('a rule already running when the record opened says so rather than claiming a January 2022 birthday', () => {
    expect(rulesForAttribute('gross-carrying-amount').some((rule) => rule.inForceFrom === IN_FORCE_AT_OPEN)).toBe(true)
    expect(dqRules.some((rule) => rule.inForceFrom === '2022-01')).toBe(false)
  })

  test('fewer rules are in force at the start of the record than at the end', () => {
    expect(rulesAsAt('2022-01').length).toBeLessThan(rulesAsAt(CURRENT_PERIOD).length)
    expect(rulesAsAt(CURRENT_PERIOD).length).toBe(dqRules.length)
  })

  test('some attributes carry several rules and most carry at most one', () => {
    const several = attributes.filter((attribute) => rulesForAttribute(attribute.id).length > 1)
    expect(several.length).toBeGreaterThan(5)
    expect(rulesForAttribute('days-past-due').length).toBeGreaterThan(2)
  })

  /**
   * THE COVERAGE FINDING, AND WHY IT IS NOT A NUMBER.
   *
   * Rules get written where consumers press, where a register actually
   * delivers something, and where the lexicon has agreed what the datum
   * means. Criticality is on none of those three lists — which is exactly the
   * finding, and the reason the population below is counted from the estate
   * rather than authored beside it.
   */
  test('a dozen and more critical data elements carry no rule at all', () => {
    const unguarded = criticalElementsWithoutRule()
    expect(unguarded.length).toBeGreaterThanOrEqual(12)
    for (const attribute of unguarded) {
      expect(attribute.cde).toBe(true)
      expect(rulesForAttribute(attribute.id)).toHaveLength(0)
    }
  })

  test('every unguarded critical element is unguarded for a reason the estate already holds', () => {
    for (const attribute of criticalElementsWithoutRule()) {
      const asked = useCasesForAttribute(attribute.id, CURRENT_PERIOD).length
      const sourced = isSourced(attribute.id)
      const approved = approvedAsAt(termById(attribute.termId), CURRENT_PERIOD)
      const handPlaced = attribute.id === 'sme-indicator'

      expect(asked === 0 || !sourced || !approved || handPlaced).toBe(true)
    }
  })

  /**
   * The SME indicator is the one that hurts: eight consumers ask for it, it
   * arrives every month, the lexicon has agreed what it means — and nothing
   * checks it. Every other gap has an excuse; this one has none.
   */
  test('the most-asked-for unguarded critical element is one nothing excuses', () => {
    expect(rulesForAttribute('sme-indicator')).toHaveLength(0)
    expect(useCasesForAttribute('sme-indicator', CURRENT_PERIOD).length).toBeGreaterThan(5)
    expect(isSourced('sme-indicator')).toBe(true)
  })

  test('nothing nobody has ever asked for carries a rule', () => {
    for (const rule of dqRules) {
      expect(useCasesForAttribute(rule.attributeId, CURRENT_PERIOD).length).toBeGreaterThan(0)
    }
  })

  /**
   * One rule guards an attribute no register was ever registered for. It was
   * written, it was agreed, and it has never had anything to read — which is
   * the run that never happened, one block downstream.
   */
  test('exactly one rule guards an attribute that nothing delivers', () => {
    const stranded = guardsNothingThatArrives()
    expect(stranded).toHaveLength(1)
    expect(isSourced(stranded[0]!.attributeId)).toBe(false)
    expect(attributeById(stranded[0]!.attributeId).cde).toBe(true)
  })

  test('ruleById refuses an id the catalogue does not hold', () => {
    expect(() => ruleById('no-such-rule')).toThrow()
    expect(ruleById(dqRules[0]!.id)).toBe(dqRules[0])
  })
})
