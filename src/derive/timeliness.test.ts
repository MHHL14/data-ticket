import {
  timelinessFor,
  timelinessHistory,
  latenessPatterns,
  estateLatenessPatterns,
  entitiesBelowStandard,
  modelHistory,
  entitiesShortOfModelHistory,
  MODEL_MINIMUM_MONTHS,
  MODEL_TARGET_MONTHS,
} from './timeliness'
import { deliveries, deliveryFor } from '../model/deliveries'
import { entities, historyDepth, entityById } from '../model/entities'
import { agreementFor, standardAsAt } from '../model/agreements'
import { periods } from '../model/periods'

describe('timeliness per entity per period', () => {
  test('nothing is reported before an entity onboarded', () => {
    expect(timelinessFor('clearing', '2025-12')).toBeNull()
    expect(timelinessFor('clearing', '2026-01')).not.toBeNull()
  })

  test('a row reports what arrived against what was agreed', () => {
    const row = timelinessFor('mainbank', '2026-06')!
    const agreed = standardAsAt(agreementFor('mainbank'), '2026-06')

    expect(row.completeness).toBe(deliveryFor('mainbank', '2026-06')!.completeness)
    expect(row.agreedCompleteness).toBe(agreed.completenessStandard)
    expect(row.deadlineDays).toBe(agreed.deadlineDays)
    expect(row.meetsStandard).toBe(true)
    expect(row.onTime).toBe(true)
  })

  test('an entity delivering below the standard it signed says so', () => {
    expect(timelinessFor('aahg', '2026-06')!.meetsStandard).toBe(false)
    expect(entitiesBelowStandard('2026-06')).toEqual(expect.arrayContaining(['aahg', 'clearing']))
    expect(entitiesBelowStandard('2026-06')).not.toContain('mainbank')
  })

  test('the history is one row per month the entity was live, and none before', () => {
    for (const entity of entities) {
      const history = timelinessHistory(entity.id, '2026-06')
      expect(history).toHaveLength(historyDepth(entity, '2026-06'))
      expect(history[0]!.period).toBe(entity.onboardedAt)
    }
  })

  test('the history as at an earlier period is shorter', () => {
    expect(timelinessHistory('mainbank', '2023-06')).toHaveLength(historyDepth(entityById('mainbank'), '2023-06'))
    expect(timelinessHistory('aahg', '2024-06')).toHaveLength(0)
  })
})

describe('the pattern in what arrives late', () => {
  /**
   * A pattern is derived from the runs. Nothing beside a delivery says "this
   * is the January problem" — the detector finds it by reading 54 months and
   * noticing that every January delivery this entity has ever made was late.
   */
  test('a month that is late every year is found as a recurring month', () => {
    const pattern = latenessPatterns('ics', '2026-06').find((candidate) => candidate.kind === 'recurring-month')

    expect(pattern).toBeDefined()
    expect(pattern!.occurrences.length).toBeGreaterThanOrEqual(3)
    expect(new Set(pattern!.occurrences.map((period) => period.slice(-2)))).toEqual(new Set(['01']))
  })

  /**
   * The other shape, and the reason the two detectors are not one: New10 is
   * late in a different month each year, so nothing at month level fires. What
   * recurs is the quarter.
   */
  test('a quarter that always slips is found even where no single month explains it', () => {
    const found = latenessPatterns('new10', '2026-06')
    const quarter = found.find((candidate) => candidate.kind === 'recurring-quarter')

    expect(quarter).toBeDefined()
    expect(quarter!.occurrences.length).toBeGreaterThanOrEqual(3)
    expect(new Set(quarter!.occurrences.map((period) => period.slice(-2))).size).toBeGreaterThan(1)
    expect(found.some((candidate) => candidate.kind === 'recurring-month')).toBe(false)
  })

  /**
   * A quarter that slips because one month in it always slips is the same
   * finding stated more weakly, and reporting both would double-count one
   * problem.
   */
  test('a quarter a single month already explains is not reported twice', () => {
    expect(latenessPatterns('ics', '2026-06').filter((candidate) => candidate.kind === 'recurring-quarter')).toHaveLength(0)
  })

  test('an entity that has never been late has no pattern at all', () => {
    expect(latenessPatterns('mainbank', '2026-06')).toHaveLength(0)
    expect(latenessPatterns('neuflize', '2026-06')).toHaveLength(0)
  })

  /**
   * One late delivery is not a pattern, and calling it one would be the
   * detector telling the estate what to contain rather than reading it.
   */
  test('the one late delivery in the current period is reported as isolated', () => {
    const found = latenessPatterns('clearing', '2026-06')

    expect(found).toHaveLength(1)
    expect(found[0]!.kind).toBe('isolated')
    expect(found[0]!.occurrences).toEqual(['2026-06'])
  })

  test('a pattern that has not yet recurred enough is not yet a pattern', () => {
    const early = latenessPatterns('ics', '2023-06')

    expect(early.every((candidate) => candidate.kind === 'isolated')).toBe(true)
  })

  /**
   * THE DETECTOR MAY NOT INVENT A SINGLE LATE MONTH.
   *
   * Both directions are checked, because a pattern detector that is allowed to
   * round up is worse than none: every occurrence it reports is a delivery the
   * record actually holds as late, and every late delivery the record holds is
   * accounted for by exactly one finding.
   */
  test('every occurrence reported is a delivery the record holds as late', () => {
    for (const pattern of estateLatenessPatterns('2026-06')) {
      for (const period of pattern.occurrences) {
        expect(deliveryFor(pattern.entityId, period)!.daysLate).toBeGreaterThan(0)
      }
    }
  })

  test('every late delivery in the record is accounted for exactly once', () => {
    const reported = estateLatenessPatterns('2026-06').flatMap((pattern) =>
      pattern.occurrences.map((period) => `${pattern.entityId}:${period}`),
    )
    const late = deliveries.filter((delivery) => delivery.daysLate > 0).map((delivery) => `${delivery.entityId}:${delivery.period}`)

    expect(new Set(reported).size).toBe(reported.length)
    expect(reported.sort()).toEqual(late.sort())
  })

  /**
   * The estate's own stand at June 2026 says one delivery is late. The history
   * behind it is not flat — a flat series is as unbelievable as a perfect one —
   * but the current period is what the estate states, and it still states it.
   */
  test('exactly one entity is late in the current period', () => {
    const lateNow = entities.filter((entity) => timelinessFor(entity.id, '2026-06')?.onTime === false)

    expect(lateNow.map((entity) => entity.id)).toEqual(['clearing'])
  })

  test('every pattern says in a sentence what it found', () => {
    for (const pattern of estateLatenessPatterns('2026-06')) {
      expect(pattern.what.length).toBeGreaterThan(20)
      expect(periods).toContain(pattern.occurrences[0])
    }
  })
})

/**
 * The finding two model teams in this bank would recognise: it is not that the
 * data is bad, it is that the series is not long enough to develop on, and
 * nothing today says which entities that applies to without somebody going
 * back through four years of onboarding dates.
 */
describe('history deep enough to model on', () => {
  test('two of the six cannot be in a development sample as at the current period', () => {
    const short = entitiesShortOfModelHistory('2026-06')

    expect(short.map((verdict) => verdict.entityId)).toEqual(['aahg', 'clearing'])
    for (const verdict of short) {
      expect(verdict.months).toBeLessThan(MODEL_MINIMUM_MONTHS)
      expect(verdict.shortOfMinimum).toBe(MODEL_MINIMUM_MONTHS - verdict.months)
    }
  })

  test('the four that clear the floor are still short of the five years the models work to', () => {
    const mainbank = modelHistory('mainbank', '2026-06')

    expect(mainbank.supportsSample).toBe(true)
    expect(mainbank.shortOfMinimum).toBe(0)
    expect(mainbank.months).toBe(historyDepth(entityById('mainbank'), '2026-06'))
    expect(mainbank.shortOfTarget).toBe(MODEL_TARGET_MONTHS - mainbank.months)
    expect(mainbank.shortOfTarget).toBeGreaterThan(0)
  })

  /** Derived from the onboarding dates, so it moves with the period like everything else. */
  test('at an early period nobody has a deep enough series, and nobody who had not onboarded is reported', () => {
    const short = entitiesShortOfModelHistory('2022-06')

    expect(short.map((verdict) => verdict.entityId)).toEqual(['mainbank', 'ics'])
    expect(modelHistory('clearing', '2022-06').months).toBe(0)
  })
})
