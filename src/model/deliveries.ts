import type { Delivery } from './types'
import { entities, deliversIn, joinedDuringTheRecord } from './entities'
import { periods, periodIndex, type Period } from './periods'
import type { DeliveringEntity } from './types'
import { createRng } from './rng'

/**
 * One delivery per entity per period, from the month that entity joined —
 * nothing before it, because an entity that has not onboarded has not
 * delivered anything to be incomplete about.
 *
 * A flat series is as unbelievable as a perfect one, so the generator carries
 * scars. An entity that joins inside the modelled history ramps up over its
 * first half-year rather than arriving whole, and the newest entity is late in
 * the current period. Neither is announced anywhere: both are found by
 * clicking through to the entity and reading the series, which is the only way
 * a synthetic estate earns the benefit of the doubt.
 */

/**
 * LATENESS HAS A SHAPE, AND THE SHAPE IS THE FINDING.
 *
 * The estate's stand at June 2026 says one delivery is late, and it still
 * does: Clearing, two days, and nothing else in that month. What that single
 * figure could never show is the thing anybody running a reporting calendar
 * actually knows — that lateness is not random. It clusters, on the same close
 * every year, for reasons nobody has written down.
 *
 * So the record carries two of those, hand-authored here and reported nowhere.
 *
 * ICS is late on every January delivery it has ever made. The year-end close
 * runs into it, every year, and the delivery goes out behind the deadline. Five
 * occurrences, same month, no explanation attached to any of them.
 *
 * New10 slips in the fourth quarter, in a different month each year — October,
 * then December, then November, then December. Nothing at month level would
 * ever see it. What recurs is the quarter, because what causes it is the
 * collateral revaluation that runs at each year end and holds the feed until
 * it clears.
 *
 * Neither is labelled. `derive/timeliness` finds them by reading the runs, and
 * that is the only honest way to have them: a pattern written down beside the
 * data is an assertion, and an assertion is exactly what a management team has
 * no reason to believe.
 */
const SCARS: { entityId: string; period: Period; daysLate: number }[] = [
  { entityId: 'ics', period: '2022-01', daysLate: 1 },
  { entityId: 'ics', period: '2023-01', daysLate: 2 },
  { entityId: 'ics', period: '2024-01', daysLate: 1 },
  { entityId: 'ics', period: '2025-01', daysLate: 3 },
  { entityId: 'ics', period: '2026-01', daysLate: 1 },

  { entityId: 'new10', period: '2022-10', daysLate: 1 },
  { entityId: 'new10', period: '2023-12', daysLate: 2 },
  { entityId: 'new10', period: '2024-11', daysLate: 1 },
  { entityId: 'new10', period: '2025-12', daysLate: 3 },

  { entityId: 'clearing', period: '2026-06', daysLate: 2 },
]

/**
 * THE RAMP MODELS ONBOARDING, AND YOU CANNOT ONBOARD BEFORE THE RECORD STARTS.
 *
 * Two of the six entities were already delivering when the history opens: the
 * record simply begins in January 2022, it does not begin with them arriving.
 * Applying the six-month ramp to them turned the edge of the model into a
 * claim about the bank — every attribute read 12–14% coverage at January 2022
 * and answered "Have nothing", which is the screen stating that the bank held
 * no data that month. It did; what it did not have is a record going further
 * back. An entity delivering from the first period is therefore at steady
 * state from the first period, and the ramp applies only to the four that
 * genuinely joined during the modelled history.
 */
/**
 * How long an entity takes to come up to what it signed for. The drawer names
 * this to a reader — "the ramp is the first N cells of the strip below" — so it
 * is a constant rather than a 6 written here and a "six" written there.
 */
export const ONBOARDING_RAMP_MONTHS = 6

function rampAt(entity: DeliveringEntity, period: Period): number {
  if (!joinedDuringTheRecord(entity)) return 1

  const monthsLive = periodIndex(period) - periodIndex(entity.onboardedAt)
  return Math.min(1, (monthsLive + 1) / ONBOARDING_RAMP_MONTHS)
}

function build(): Delivery[] {
  const rng = createRng('deliveries')
  const result: Delivery[] = []

  for (const entity of entities) {
    for (const period of periods) {
      if (!deliversIn(entity, period)) continue

      const ramp = rampAt(entity, period)
      // A deliberate raw draw, not one of the int/chance shapes: this is
      // symmetric noise around the target, so it needs the full [0, 1) value
      // recentred on zero rather than a whole number or a coin flip.
      const noise = (rng() - 0.5) * 0.04
      const completeness = Math.max(0, Math.min(1, entity.targetCoverage * ramp + noise))

      const scar = SCARS.find((candidate) => candidate.entityId === entity.id && candidate.period === period)

      result.push({
        entityId: entity.id,
        period,
        completeness,
        daysLate: scar ? scar.daysLate : 0,
      })
    }
  }

  return result
}

export const deliveries: readonly Delivery[] = build()

export function deliveriesIn(period: Period): Delivery[] {
  return deliveries.filter((delivery) => delivery.period === period)
}

export function deliveryFor(entityId: string, period: Period): Delivery | null {
  return deliveries.find((delivery) => delivery.entityId === entityId && delivery.period === period) ?? null
}

export function lateDeliveries(period: Period): Delivery[] {
  return deliveries.filter((delivery) => delivery.period === period).filter((delivery) => delivery.daysLate > 0)
}
