import {
  controlPriority,
  duplicatedControls,
  uncoveredCriticalElements,
  uncoveredAsAt,
  coverageOfControlsSummary,
} from './coverageOfControls'
import {
  controls,
  controlsForAttribute,
  criticalElementsWithoutControl,
  elementsWithStackedControls,
} from '../model/controls'
import { criticalElementsWithoutRule } from '../model/dqRules'
import { attributes } from '../model/attributes'
import { useCasesForAttribute } from '../model/requirements'
import { CURRENT_PERIOD } from '../model/periods'

/**
 * What nothing is watching, what two people are watching at once, and what to
 * do about it in which order. Every population here is the model's own,
 * composed rather than recounted: a second count of the uncovered critical
 * elements is exactly the failure this project has already paid for five
 * times.
 */
describe('uncoveredCriticalElements', () => {
  test('the count is the model’s own, not a second one', () => {
    expect(uncoveredCriticalElements().map((row) => row.attributeId).sort()).toEqual(
      criticalElementsWithoutControl().map((attribute) => attribute.id).sort(),
    )
  })

  test('every critical element with no rule is in it, because nothing can stand over nothing', () => {
    const uncovered = uncoveredCriticalElements().map((row) => row.attributeId)
    for (const attribute of criticalElementsWithoutRule()) {
      expect(uncovered).toContain(attribute.id)
    }
  })

  test('each one says why, and what it would take', () => {
    for (const row of uncoveredCriticalElements()) {
      expect(row.reason.length).toBeGreaterThan(0)
      expect(row.whatItWouldTake.length).toBeGreaterThan(0)
      expect(controlsForAttribute(row.attributeId)).toHaveLength(0)
    }
  })

  test('the consumers exposed are the consumers that asked for it', () => {
    for (const row of uncoveredCriticalElements()) {
      expect(row.consumers.slice().sort()).toEqual(
        useCasesForAttribute(row.attributeId, CURRENT_PERIOD).slice().sort(),
      )
    }
  })

  /**
   * Read as at an earlier period the answer is worse, because controls stood
   * up over the record as the checks behind them came into force. A screen
   * that showed today's coverage above a period switch would be the one figure
   * in the block that does not move.
   */
  test('coverage as at the start of the record is thinner than coverage today', () => {
    expect(uncoveredAsAt('2022-01').length).toBeGreaterThan(uncoveredAsAt(CURRENT_PERIOD).length)
    expect(uncoveredAsAt(CURRENT_PERIOD)).toHaveLength(uncoveredCriticalElements().length)
  })
})

describe('duplicatedControls', () => {
  test('the stacked elements are the model’s own, each with more than one signatory', () => {
    expect(duplicatedControls().map((row) => row.attributeId).sort()).toEqual(
      elementsWithStackedControls().map((attribute) => attribute.id).sort(),
    )

    for (const row of duplicatedControls()) {
      expect(row.signatories.length).toBeGreaterThan(1)
      expect(new Set(row.signatories).size).toBe(row.signatories.length)
      expect(row.regimes.length).toBe(row.signatories.length)
    }
  })

  /**
   * What the duplication costs is the evidence assembled twice over the same
   * runs — which is countable, and is the only honest argument for
   * rationalising anything.
   */
  test('each stacked element says how many checks two frameworks are both asking about', () => {
    for (const row of duplicatedControls()) {
      expect(row.checksAskedForTwice).toBeGreaterThanOrEqual(0)
    }

    expect(duplicatedControls().some((row) => row.checksAskedForTwice > 0)).toBe(true)
  })
})

describe('controlPriority', () => {
  test('it ranks both kinds of finding and states which kind each is', () => {
    const priority = controlPriority()
    expect(priority.length).toBe(uncoveredCriticalElements().length + duplicatedControls().length)

    const kinds = new Set(priority.map((row) => row.kind))
    expect(kinds.has('no-control')).toBe(true)
    expect(kinds.has('duplicated-control')).toBe(true)
  })

  /**
   * Risk before cost, and inside each the count of consumers exposed. The one
   * judgement in the list is the first half of that sentence, and it is stated
   * rather than buried in a score.
   */
  test('every element nothing watches comes before every element two people watch', () => {
    const priority = controlPriority()
    const lastUncovered = priority.map((row) => row.kind).lastIndexOf('no-control')
    const firstDuplicated = priority.map((row) => row.kind).indexOf('duplicated-control')

    expect(firstDuplicated).toBeGreaterThan(lastUncovered)
  })

  test('inside a kind the order is the number of consumers exposed, counted', () => {
    for (const kind of ['no-control', 'duplicated-control'] as const) {
      const rows = controlPriority().filter((row) => row.kind === kind)
      expect(rows.length).toBeGreaterThan(0)

      for (let index = 1; index < rows.length; index += 1) {
        expect(rows[index - 1]!.exposure).toBeGreaterThanOrEqual(rows[index]!.exposure)
        expect(rows[index]!.exposure).toBe(rows[index]!.consumers.length)
      }
    }
  })

  test('nothing sound is on the list', () => {
    const listed = new Set(controlPriority().map((row) => row.attributeId))

    for (const attribute of attributes) {
      const over = controlsForAttribute(attribute.id)
      if (attribute.cde && over.length === 1) expect(listed.has(attribute.id)).toBe(false)
      if (!attribute.cde) expect(listed.has(attribute.id)).toBe(false)
    }
  })
})

describe('coverageOfControlsSummary', () => {
  test('the critical population divides exactly into covered, uncovered and stacked', () => {
    const summary = coverageOfControlsSummary()
    const criticalCount = attributes.filter((attribute) => attribute.cde).length

    expect(summary.criticalElements).toBe(criticalCount)
    expect(summary.uncovered + summary.singlyCovered + summary.stacked).toBe(criticalCount)
    expect(summary.controls).toBe(controls.length)
  })
})
