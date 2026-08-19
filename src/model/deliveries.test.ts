import { deliveries, deliveriesIn, deliveryFor, lateDeliveries } from './deliveries'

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
