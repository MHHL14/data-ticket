import { leadTimeFor } from './leadTime'
import { periods } from '../model/periods'
import { BOOKS_CLOSE_DAY, rebuildsIn } from '../model/rebuilds'
import { lateDeliveries } from '../model/deliveries'

/**
 * How long a period's build takes end to end, and where the time actually
 * goes. The split is the whole point: waiting on a delivery and computing are
 * two different costs, addressed by two different things, and a single
 * lead-time figure hides which of the two anybody is being asked to fund.
 */
describe('lead time', () => {
  test('waiting and computing account for the whole of it, in every period', () => {
    for (const period of periods) {
      const lead = leadTimeFor(period)
      if (lead === null) continue

      expect(lead.waitingDays + lead.computingDays).toBe(lead.totalDays)
      expect(lead.totalDays).toBe(lead.lastPublishedDay - lead.firstDeliveryDay)
      expect(lead.waitingDays).toBeGreaterThanOrEqual(0)
      expect(lead.computingDays).toBeGreaterThan(0)
    }
  })

  /**
   * The one figure that would make the period switch decorative if it did not
   * move. Four more entities onboarded and the book roughly doubled, so a
   * close at the end of the record costs markedly more than one at the start —
   * and both halves of it grew, for entirely different reasons.
   */
  test('the lead time as at an early period is not the lead time today', () => {
    const early = leadTimeFor('2022-06')!
    const now = leadTimeFor('2026-06')!

    expect(now.totalDays).toBeGreaterThan(early.totalDays)
    expect(now.waitingDays).toBeGreaterThan(early.waitingDays)
    expect(now.computingDays).toBeGreaterThan(early.computingDays)
  })

  test('the waiting is the gap between the first delivery and the last', () => {
    const now = leadTimeFor('2026-06')!

    expect(now.firstEntityId).toBe('mainbank')
    expect(now.lastEntityId).toBe('clearing')
    expect(now.waitingDays).toBe(now.lastDeliveryDay - now.firstDeliveryDay)
  })

  /**
   * The lateness lands in the waiting half and nowhere else. Two days late on
   * one delivery is two days of waiting, and nothing about the computing
   * changed — which is the distinction a room needs in order to know which of
   * the two conversations it is having.
   */
  test('a late delivery lengthens the waiting and leaves the computing alone', () => {
    const late = leadTimeFor('2026-06')!
    const quiet = leadTimeFor('2026-05')!

    expect(lateDeliveries('2026-06')).toHaveLength(1)
    expect(lateDeliveries('2026-05')).toHaveLength(0)
    expect(late.waitingDays).toBe(quiet.waitingDays + 2)
    expect(late.computingDays).toBe(quiet.computingDays)
  })

  test('the last published day is the day the last rebuild of the period ran', () => {
    for (const period of ['2022-01', '2024-06', '2026-06']) {
      const lead = leadTimeFor(period)!
      const days = rebuildsIn(period)
        .map((rebuild) => rebuild.ranOnDay)
        .filter((day): day is number => day !== null)

      expect(lead.lastPublishedDay).toBe(Math.max(...days))
    }
  })

  test('a period that published after the books closed says so', () => {
    expect(leadTimeFor('2026-06')!.withinClose).toBe(false)
    expect(leadTimeFor('2026-05')!.withinClose).toBe(true)
    expect(leadTimeFor('2026-05')!.lastPublishedDay).toBeLessThanOrEqual(BOOKS_CLOSE_DAY)
  })
})
