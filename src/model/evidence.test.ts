import {
  SIGN_OFF_DAYS,
  evidencePacks,
  medianDaysToEvidence,
  packFor,
  packsForControl,
  periodsWithoutEvidence,
  runsInPack,
} from './evidence'
import { controlById, controls, controlsAsAt, rulesRequiredBy } from './controls'
import { ruleById } from './dqRules'
import { deviationsIn } from './dqRuns'
import { BOOKS_CLOSE_DAY } from './rebuilds'
import { CURRENT_PERIOD, periods, periodIndex, recordIndex } from './periods'

/**
 * The evidence packs. The finding is not what a pack contains but how few of
 * them exist: assembling one is manual work, so it happens where the calendar
 * forces it and where somebody had to answer for a deviation, and nowhere
 * else. What it costs when it does happen is derived from the work — the runs
 * that have to be gathered one at a time — rather than stated as a number of
 * weeks.
 */
describe('evidence', () => {
  test('every pack belongs to a control that stood in that period', () => {
    for (const pack of evidencePacks) {
      const control = controlById(pack.controlId)
      expect(periodIndex(pack.period)).toBeGreaterThanOrEqual(recordIndex(control.since))
      expect(pack.assembledBy.length).toBeGreaterThan(0)
      expect(pack.signedOffBy).toBe(control.signedBy)
    }
  })

  test('a pack holds only the runs of its own control in its own period', () => {
    for (const pack of evidencePacks.slice(0, 200)) {
      const control = controlById(pack.controlId)
      const required = new Set(rulesRequiredBy(control).map((rule) => rule.id))

      const runs = runsInPack(pack)
      expect(runs.length).toBeGreaterThan(0)
      for (const run of runs) {
        expect(run.period).toBe(pack.period)
        expect(required.has(run.ruleId)).toBe(true)
        expect(ruleById(run.ruleId).attributeId).toBe(control.attributeId)
      }
    }
  })

  /**
   * MOST PERIODS HAVE NO PACK, AND THAT IS THE FINDING.
   *
   * Fifty-four closes, a control framework that asks for proof at every one of
   * them, and evidence that exists for a handful — because somebody has to sit
   * down and make it.
   */
  test('most periods carry no evidence at all', () => {
    const standing = controls.length * periods.length
    expect(evidencePacks.length / standing).toBeLessThan(0.2)

    for (const control of controls) {
      expect(periodsWithoutEvidence(control.id).length).toBeGreaterThan(periods.length / 2)
    }
  })

  test('the periods with no pack and the periods with one account for the record exactly', () => {
    const control = controls[0]!
    const covered = packsForControl(control.id).map((pack) => pack.period)
    const bare = periodsWithoutEvidence(control.id)

    expect(covered.length + bare.length).toBe(periods.length)
    for (const period of bare) expect(packFor(control.id, period)).toBeNull()
  })

  /**
   * ASSEMBLY CANNOT START BEFORE THE DATA IS PUBLISHED, AND IT TAKES AS LONG AS
   * THERE IS WORK IN IT.
   *
   * Both halves are derived. The first is the rebuild of the product the
   * element is published in — the same day the integration block reports — and
   * the second is the number of runs somebody has to gather by hand.
   */
  test('nothing is assembled before the month it evidences has been published', () => {
    for (const pack of evidencePacks) {
      expect(pack.dataReadyOnDay).toBeGreaterThanOrEqual(BOOKS_CLOSE_DAY - 10)
      expect(pack.assembledOnDay).toBeGreaterThan(pack.dataReadyOnDay)
      expect(pack.signedOffOnDay).toBe(pack.assembledOnDay + SIGN_OFF_DAYS)
    }
  })

  test('a pack with more to gather takes longer to assemble', () => {
    const inPeriod = evidencePacks.filter((pack) => pack.period === '2025-12')
    expect(inPeriod.length).toBeGreaterThan(2)

    const sorted = inPeriod.slice().sort((left, right) => runsInPack(left).length - runsInPack(right).length)
    const smallest = sorted[0]!
    const largest = sorted[sorted.length - 1]!

    expect(runsInPack(largest).length).toBeGreaterThan(runsInPack(smallest).length)
    expect(largest.assembledOnDay - largest.dataReadyOnDay).toBeGreaterThan(
      smallest.assembledOnDay - smallest.dataReadyOnDay,
    )
  })

  test('what a pack costs is weeks rather than days', () => {
    expect(medianDaysToEvidence()).toBeGreaterThan(15)
  })

  /**
   * WHY A PACK EXISTS AT ALL. Two occasions and no third: the year end, which
   * the calendar forces, and a quarter in which the control's own checks
   * deviated at more than one entity, which is somebody being asked to explain
   * themselves. Neither is drawn — take the deviations out of the quarter and
   * the pack goes with them.
   */
  test('every standing control is evidenced at the year end', () => {
    for (const period of ['2022-12', '2023-12', '2024-12', '2025-12']) {
      for (const control of controlsAsAt(period)) {
        expect(packFor(control.id, period)).not.toBeNull()
      }
    }
  })

  test('a pack outside the year end has a deviation behind it', () => {
    const offCycle = evidencePacks.filter((pack) => !pack.period.endsWith('-12'))
    expect(offCycle.length).toBeGreaterThan(0)

    for (const pack of offCycle.slice(0, 50)) {
      expect(pack.occasion).toMatch(/deviat/i)

      // The quarter it closes really does hold deviations under this control.
      const control = controlById(pack.controlId)
      const required = new Set(rulesRequiredBy(control).map((rule) => rule.id))
      const quarter = periods.filter(
        (period) => periodIndex(period) <= periodIndex(pack.period) && periodIndex(period) > periodIndex(pack.period) - 3,
      )

      const deviating = quarter.flatMap((period) => deviationsIn(period)).filter((run) => required.has(run.ruleId))
      expect(deviating.length).toBeGreaterThan(0)
    }
  })

  test('an ordinary month in a quiet year has nothing assembled for it', () => {
    const control = controls.find((candidate) => packsForControl(candidate.id).length < 10)!
    expect(packFor(control.id, '2024-05')).toBeNull()
  })

  test('the current period is not evidenced for most controls', () => {
    const evidenced = controls.filter((control) => packFor(control.id, CURRENT_PERIOD) !== null)
    expect(evidenced.length).toBeLessThan(controls.length / 2)
  })
})
