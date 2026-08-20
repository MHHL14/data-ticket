import {
  deviationsIn,
  dqRuns,
  inRevaluationWindow,
  recordsInScope,
  runFor,
  runsForRule,
  runsIn,
} from './dqRuns'
import { dqRules, guardsNothingThatArrives, ruleById, rulesAsAt, rulesForAttribute } from './dqRules'
import { deliveries, deliveryFor, lateDeliveries } from './deliveries'
import { entities, deliversIn, entityById } from './entities'
import { agreementFor, standardAsAt } from './agreements'
import { CURRENT_PERIOD, periods, periodIndex, recordIndex } from './periods'
import { latenessPatterns } from '../derive/timeliness'

/**
 * Fifty-four months of checking. The scars here are the estate's own, seen
 * from the quality side: a feed that arrives late, a book that arrives half
 * delivered, a revaluation that moves every appraised value at once, and an
 * attribute nothing delivers at all. Every test below pins the cause rather
 * than the symptom — take the cause out of the model and the deviation goes
 * with it.
 */
describe('dqRuns', () => {
  test('a run exists for every rule in force against every entity that was delivering', () => {
    for (const period of ['2022-01', '2024-06', CURRENT_PERIOD]) {
      const expected = rulesAsAt(period).length * entities.filter((entity) => deliversIn(entity, period)).length
      expect(runsIn(period)).toHaveLength(expected)
    }
  })

  test('no run predates the rule it runs', () => {
    for (const run of dqRuns) {
      expect(periodIndex(run.period)).toBeGreaterThanOrEqual(recordIndex(ruleById(run.ruleId).inForceFrom))
    }
  })

  test('no run belongs to an entity that was not delivering that month', () => {
    for (const run of dqRuns) {
      expect(deliversIn(entityById(run.entityId), run.period)).toBe(true)
    }
  })

  /**
   * A check against a book that was not there did not pass. Reporting it as a
   * pass would be the environment claiming four years of clean data from an
   * entity that had not yet joined — the same edge-of-the-record mistake the
   * delivery ramp and the lexicon both had to be corrected for.
   */
  test('a run against a period an entity was not live reports not-run rather than pass', () => {
    const rule = rulesForAttribute('days-past-due')[0]!
    const early = runFor(rule.id, 'clearing', '2022-01')

    expect(early.outcome).toBe('not-run')
    expect(early.recordsChecked).toBe(0)
    expect(early.note.length).toBeGreaterThan(0)

    expect(runFor(rule.id, 'clearing', CURRENT_PERIOD).outcome).not.toBe('not-run')
  })

  test('a passing run reports nothing failing, and a deviating one reports whole records', () => {
    for (const run of dqRuns) {
      expect(Number.isInteger(run.recordsDeviating)).toBe(true)
      expect(Number.isInteger(run.recordsChecked)).toBe(true)
      expect(run.recordsDeviating).toBeLessThanOrEqual(run.recordsChecked)

      if (run.outcome === 'passed') expect(run.recordsDeviating).toBe(0)
      if (run.outcome === 'deviated') expect(run.recordsDeviating).toBeGreaterThan(0)
      if (run.outcome === 'not-run') expect(run.recordsChecked).toBe(0)
    }
  })

  test('most checks pass, because an estate where most of them failed would not be running', () => {
    const ran = dqRuns.filter((run) => run.outcome !== 'not-run')
    const passed = ran.filter((run) => run.outcome === 'passed')
    expect(passed.length / ran.length).toBeGreaterThan(0.7)
  })

  /**
   * THE RULE THAT HAS NEVER RUN.
   *
   * One rule guards an attribute no register was ever registered for. It has
   * been in force for years and has never had anything to read — and the
   * model derives that from the sourcing block rather than saying it twice:
   * register a source and the run starts happening.
   */
  test('the rule guarding an attribute nothing delivers has never run in fifty-four months', () => {
    const stranded = guardsNothingThatArrives()[0]!
    const runs = runsForRule(stranded.id)

    expect(runs.length).toBeGreaterThan(0)
    for (const run of runs) {
      expect(run.outcome).toBe('not-run')
      expect(run.note).toMatch(/register/i)
    }
  })

  /**
   * THE FOURTH-QUARTER DEVIATION ON THE COLLATERAL VALUE.
   *
   * The year-end revaluation moves appraised values across the whole book. The
   * estate already carries the other half of that event — the entity whose
   * feed slips every fourth quarter, in a different month each year, because
   * the revaluation holds it — and the test pins the two together rather than
   * letting the quarter be asserted twice.
   */
  test('the revaluation check deviates every fourth quarter and is quiet the rest of the year', () => {
    const rule = rulesForAttribute('collateral-value').find((candidate) => candidate.category === 'plausibility')!

    const fourthQuarters = periods.filter((period) => inRevaluationWindow(period))
    expect(fourthQuarters.length).toBeGreaterThan(8)

    for (const period of fourthQuarters) {
      const deviating = runsForRule(rule.id).filter((run) => run.period === period && run.outcome === 'deviated')
      expect(deviating.length).toBeGreaterThan(0)
    }

    for (const period of ['2023-05', '2024-06', '2025-07']) {
      const deviating = runsForRule(rule.id).filter((run) => run.period === period && run.outcome === 'deviated')
      expect(deviating).toHaveLength(0)
    }
  })

  test('the quarter the revaluation runs in is the quarter the estate already shows a feed slipping in', () => {
    const quarterly = latenessPatterns('new10', CURRENT_PERIOD).find((pattern) => pattern.kind === 'recurring-quarter')!

    expect(quarterly.occurrences.length).toBeGreaterThan(2)
    for (const period of quarterly.occurrences) expect(inRevaluationWindow(period)).toBe(true)
  })

  /**
   * THE ORDERING DEVIATION, AND THE ENTITY IT BELONGS TO.
   *
   * AAHG delivers well under what it agreed to, every month it has delivered,
   * and a book assembled during a migration does not carry its dates in
   * order. The deviation is derived from that shortfall: nothing here names
   * AAHG, and an entity meeting its agreement does not deviate.
   */
  test('the default date ordering check deviates at the entity delivering under its agreement', () => {
    const rule = rulesForAttribute('default-status').find((candidate) =>
      candidate.checks.includes('not earlier than'),
    )!

    for (const period of ['2025-10', '2026-01', CURRENT_PERIOD]) {
      const run = runFor(rule.id, 'aahg', period)
      expect(run.outcome).toBe('deviated')

      // And the cause is in the sourcing block, not in this file.
      const delivery = deliveryFor('aahg', period)!
      const standard = standardAsAt(agreementFor('aahg'), period)
      expect(delivery.completeness).toBeLessThan(standard.completenessStandard)
    }

    // An entity that delivers what it agreed to does not deviate on it.
    expect(runFor(rule.id, 'mainbank', CURRENT_PERIOD).outcome).toBe('passed')
  })

  /**
   * A DEVIATION IN THE MONTH A DELIVERY IS LATE.
   *
   * The estate holds ten late deliveries across four years — the January close
   * that runs into one entity every year, the fourth quarter that slips at
   * another, and the two days in June 2026. Each one puts stale values in
   * front of a check that asks whether the value is the one in force at the
   * close, and each one shows up here without being restated.
   */
  test('every late delivery deviates the checks that ask whether a value is current', () => {
    const late = deliveries.filter((delivery) => delivery.daysLate > 0)
    expect(late.length).toBeGreaterThan(5)

    for (const delivery of late) {
      const timeliness = runsIn(delivery.period).filter(
        (run) => run.entityId === delivery.entityId && ruleById(run.ruleId).category === 'timeliness',
      )

      expect(timeliness.length).toBeGreaterThan(0)
      expect(timeliness.every((run) => run.outcome === 'deviated')).toBe(true)
    }
  })

  test('the same checks are quiet in a month nothing arrived late', () => {
    expect(lateDeliveries('2026-05')).toHaveLength(0)

    const timeliness = runsIn('2026-05').filter(
      (run) => run.entityId === 'clearing' && ruleById(run.ruleId).category === 'timeliness',
    )

    expect(timeliness.length).toBeGreaterThan(0)
    expect(timeliness.filter((run) => run.outcome === 'deviated')).toHaveLength(0)
  })

  test('the volume a check reads is the book that arrived, and it grows with the record', () => {
    expect(recordsInScope('clearing', '2022-01')).toBe(0)
    expect(recordsInScope('mainbank', CURRENT_PERIOD)).toBeGreaterThan(recordsInScope('mainbank', '2022-01'))
    expect(recordsInScope('mainbank', CURRENT_PERIOD)).toBeGreaterThan(recordsInScope('clearing', CURRENT_PERIOD))
  })

  test('deviations are counted from the runs of the period rather than kept anywhere', () => {
    const counted = runsIn(CURRENT_PERIOD).filter((run) => run.outcome === 'deviated')
    expect(deviationsIn(CURRENT_PERIOD)).toHaveLength(counted.length)
    expect(deviationsIn(CURRENT_PERIOD).length).toBeGreaterThan(0)
  })

  test('every rule in the catalogue is accounted for in the current period', () => {
    const ruleIds = new Set(runsIn(CURRENT_PERIOD).map((run) => run.ruleId))
    expect(ruleIds.size).toBe(dqRules.length)
  })
})
