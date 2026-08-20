import {
  deviationsForAttribute,
  openDeviations,
  qualityAsAt,
  qualityForEntity,
  worstDeviations,
} from './quality'
import { consumersServed, productHolding } from './build'
import { runsIn, deviationsIn } from '../model/dqRuns'
import { ruleById } from '../model/dqRules'
import { useCasesForAttribute } from '../model/requirements'
import { CURRENT_PERIOD } from '../model/periods'

/**
 * What passed, what did not, and who is downstream of the difference. Nothing
 * here is stored: the pass rate is counted off the runs of the period every
 * time it is asked for, and the consumers behind a deviation are walked
 * through the data products the integration block already models rather than
 * through a second path invented here.
 */
describe('qualityAsAt', () => {
  test('the three outcomes account for every run of the period, and nothing else', () => {
    for (const period of ['2022-01', '2024-06', CURRENT_PERIOD]) {
      const summary = qualityAsAt(period)
      expect(summary.passed + summary.deviated + summary.notRun).toBe(runsIn(period).length)
      expect(summary.checked).toBe(summary.passed + summary.deviated)
      expect(summary.passRate).toBeCloseTo(summary.passed / summary.checked, 10)
    }
  })

  test('the pass rate at the start of the record is not the pass rate today', () => {
    expect(qualityAsAt('2022-06').passRate).not.toBeCloseTo(qualityAsAt(CURRENT_PERIOD).passRate, 3)
  })

  /**
   * The estate-wide pass rate is an average over six books of wildly different
   * health, and reading it without the split is how a management team ends up
   * reassured by a number that is true of nobody.
   */
  test('the entity a month behind on its migration fails more than the one that is not', () => {
    expect(qualityForEntity('aahg', CURRENT_PERIOD).passRate).toBeLessThan(
      qualityForEntity('mainbank', CURRENT_PERIOD).passRate,
    )

    // And the entity summaries add up to the estate summary, because there is
    // one population being counted two ways rather than two populations.
    const estate = qualityAsAt(CURRENT_PERIOD)
    const entities = ['mainbank', 'ics', 'new10', 'neuflize', 'aahg', 'clearing']
    const summed = entities.reduce((total, id) => total + qualityForEntity(id, CURRENT_PERIOD).checked, 0)
    expect(summed).toBe(estate.checked)
  })

  test('an entity that was not delivering has nothing counted for it', () => {
    expect(qualityForEntity('clearing', '2022-01').checked).toBe(0)
    expect(qualityForEntity('clearing', '2022-01').passRate).toBe(0)
  })
})

describe('openDeviations', () => {
  test('the open deviations of a period are its deviating runs, counted once', () => {
    const open = openDeviations(CURRENT_PERIOD)
    expect(open).toHaveLength(deviationsIn(CURRENT_PERIOD).length)
    for (const deviation of open) {
      expect(deviation.period).toBe(CURRENT_PERIOD)
      expect(deviation.recordsDeviating).toBeGreaterThan(0)
      expect(deviation.note.length).toBeGreaterThan(0)
    }
  })

  /**
   * WHO IS DOWNSTREAM IS WALKED, NOT ASSERTED.
   *
   * The chain from an attribute to a consumer already exists: the product that
   * publishes it, the consumer data sets drawn from that product, and the
   * consumers those sets were built for. This derivation asks that chain the
   * same question the integration block asks it, rather than reading the
   * requirement register and calling the answer the same thing.
   */
  test('a deviation names the consumers the products lead to', () => {
    const deviations = deviationsForAttribute('days-past-due', CURRENT_PERIOD)
    expect(deviations.length).toBeGreaterThan(0)

    const product = productHolding('days-past-due')!
    const expected = consumersServed(product.id, CURRENT_PERIOD)

    for (const deviation of deviations) {
      expect(deviation.consumers.slice().sort()).toEqual(expected.slice().sort())
    }
  })

  /**
   * And where the chain leads nowhere, the deviation says so rather than
   * reporting the ten consumers that asked for the datum as though a built
   * path existed. Those consumers take an extract — which is a different
   * sentence, a different risk, and it is kept in its own field.
   */
  test('a consumer with no data set behind it is reported as taking an extract, not as served', () => {
    const withExtractReaders = openDeviations(CURRENT_PERIOD).find(
      (deviation) => deviation.takingAnExtract.length > 0,
    )!

    expect(withExtractReaders).toBeDefined()
    for (const useCaseId of withExtractReaders.takingAnExtract) {
      expect(withExtractReaders.consumers).not.toContain(useCaseId)
      expect(useCasesForAttribute(withExtractReaders.attributeId, CURRENT_PERIOD)).toContain(useCaseId)
    }
  })

  /**
   * The two lists are disjoint and each is what it says it is. A consumer is
   * served by a data set or it is not, and the served list is emphatically not
   * a subset of the consumers that asked: a data set carries a whole product,
   * so it delivers this attribute to consumers that never requested it. That
   * is a real property of the estate and the reason the walked answer cannot
   * be replaced by reading the requirement register.
   */
  test('served and taking an extract are different lists, and neither is guessed', () => {
    for (const deviation of openDeviations(CURRENT_PERIOD).slice(0, 100)) {
      const asking = useCasesForAttribute(deviation.attributeId, CURRENT_PERIOD)
      const product = productHolding(deviation.attributeId)
      const served = product === null ? [] : consumersServed(product.id, CURRENT_PERIOD)

      expect(deviation.consumers.slice().sort()).toEqual(served.slice().sort())

      for (const useCaseId of deviation.takingAnExtract) {
        expect(asking).toContain(useCaseId)
        expect(deviation.consumers).not.toContain(useCaseId)
      }
    }
  })

  /**
   * A deviation that has been there for a year and one that started this month
   * are different problems, and only one of them is news. The month it started
   * is walked back through the runs rather than recorded on anything.
   */
  test('a deviation says which month it started in', () => {
    for (const deviation of openDeviations(CURRENT_PERIOD).slice(0, 60)) {
      expect(deviation.deviatingSince <= deviation.period).toBe(true)
    }

    const longRunning = openDeviations(CURRENT_PERIOD).filter(
      (deviation) => deviation.deviatingSince < '2026-01',
    )
    expect(longRunning.length).toBeGreaterThan(0)
  })

  test('the worst deviations are the ones most is downstream of', () => {
    const worst = worstDeviations(CURRENT_PERIOD, 5)
    expect(worst).toHaveLength(5)

    for (let index = 1; index < worst.length; index += 1) {
      expect(worst[index - 1]!.recordsDeviating).toBeGreaterThanOrEqual(worst[index]!.recordsDeviating)
    }
  })

  test('every deviation carries the rule it came from, and the rule guards its attribute', () => {
    for (const deviation of openDeviations(CURRENT_PERIOD).slice(0, 100)) {
      expect(ruleById(deviation.ruleId).attributeId).toBe(deviation.attributeId)
      expect(ruleById(deviation.ruleId).category).toBe(deviation.category)
    }
  })
})
