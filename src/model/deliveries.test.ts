import { deliveries, deliveriesIn, deliveryFor, lateDeliveries } from './deliveries'
import { entityById } from './entities'

describe('deliveries', () => {
  test('no entity delivers before it onboarded', () => {
    for (const delivery of deliveries) {
      if (delivery.entityId === 'clearing') {
        expect(delivery.period >= '2026-01').toBe(true)
      }
    }
  })

  test('all six entities deliver in the current period', () => {
    expect(deliveriesIn('2026-06')).toHaveLength(6)
  })

  test('only two entities delivered in January 2022', () => {
    expect(deliveriesIn('2022-01')).toHaveLength(2)
  })

  test('completeness stays between zero and one', () => {
    for (const delivery of deliveries) {
      expect(delivery.completeness).toBeGreaterThanOrEqual(0)
      expect(delivery.completeness).toBeLessThanOrEqual(1)
    }
  })

  test('an entity ramps up rather than arriving complete', () => {
    const first = deliveryFor('clearing', '2026-01')!
    const later = deliveryFor('clearing', '2026-06')!
    expect(later.completeness).toBeGreaterThan(first.completeness)
  })

  /**
   * The ramp models onboarding, and an entity that was already delivering
   * when the record opens never onboarded inside it. Ramping those two turned
   * the edge of the model into an assertion: at January 2022 every attribute
   * read 12–14% and answered "Have nothing", which is the screen saying the
   * bank held no data in January 2022. It did. The record simply starts there.
   */
  test('an entity delivering from the first period is at steady state from the first period', () => {
    for (const entityId of ['mainbank', 'ics']) {
      const entity = entityById(entityId)
      const first = deliveryFor(entityId, '2022-01')!
      expect(first.completeness).toBeGreaterThan(entity.targetCoverage - 0.03)
    }
  })

  test('an entity that joined inside the history is still below target in its first month', () => {
    for (const entityId of ['new10', 'neuflize', 'aahg', 'clearing']) {
      const entity = entityById(entityId)
      const first = deliveryFor(entityId, entity.onboardedAt)!
      expect(first.completeness).toBeLessThan(entity.targetCoverage * 0.5)
    }
  })
})

describe('deliveryFor', () => {
  test('the June 2026 Clearing delivery is two days late', () => {
    expect(deliveryFor('clearing', '2026-06')!.daysLate).toBe(2)
  })

  test('returns null before an entity onboarded', () => {
    expect(deliveryFor('clearing', '2025-06')).toBeNull()
  })
})

describe('lateDeliveries', () => {
  test('finds exactly one late delivery in the current period', () => {
    expect(lateDeliveries('2026-06')).toHaveLength(1)
  })
})
