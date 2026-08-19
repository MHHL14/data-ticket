import type { Delivery } from './types'
import { entities, deliversIn } from './entities'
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

const SCARS: { entityId: string; period: Period; daysLate: number }[] = [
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
function rampAt(entity: DeliveringEntity, period: Period): number {
  if (periodIndex(entity.onboardedAt) <= 0) return 1

  const monthsLive = periodIndex(period) - periodIndex(entity.onboardedAt)
  return Math.min(1, (monthsLive + 1) / 6)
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
