import { entities, entityById, historyDepth, deliversIn, stillOnboarding, STEADY_STATE_MONTHS } from './entities'

describe('entities', () => {
  test('there are six', () => {
    expect(entities).toHaveLength(6)
  })

  test('two of them onboarded within the last year', () => {
    const late = entities.filter((entity) => entity.onboardedAt >= '2025-07')
    expect(late.map((entity) => entity.id)).toEqual(['aahg', 'clearing'])
  })

  test('every entity has a target coverage between 0 and 1', () => {
    for (const entity of entities) {
      expect(entity.targetCoverage).toBeGreaterThan(0)
      expect(entity.targetCoverage).toBeLessThanOrEqual(1)
    }
  })
})

describe('historyDepth', () => {
  test('counts the months an entity has delivered as at a period', () => {
    expect(historyDepth(entityById('mainbank'), '2026-06')).toBe(54)
    expect(historyDepth(entityById('clearing'), '2026-06')).toBe(6)
  })

  test('is zero before an entity onboarded', () => {
    expect(historyDepth(entityById('clearing'), '2025-06')).toBe(0)
  })
})

describe('deliversIn', () => {
  test('is false before onboarding and true after', () => {
    expect(deliversIn(entityById('aahg'), '2025-09')).toBe(false)
    expect(deliversIn(entityById('aahg'), '2025-10')).toBe(true)
  })
})

/**
 * ONE FUNCTION, TWO READERS — and it lives here because it is a property of an
 * entity and a period, not of either screen that asks.
 *
 * The sourcing screen and the seven-degree answer both have to say who is
 * onboarding, and for the whole of 2022 they said different things: the screen
 * applied the edge-of-the-record clause and the availability basis did not, so
 * one said "2 in steady state, every figure below is a steady-state figure"
 * while the other named nobody as onboarding *and* judged nobody as settled.
 * Two readings of one word, on two screens a visitor can hold open at once.
 */
describe('stillOnboarding', () => {
  test('an entity inside its first twelve months is onboarding', () => {
    expect(stillOnboarding(entityById('new10'), '2022-07')).toBe(true)
    expect(stillOnboarding(entityById('new10'), '2023-05')).toBe(true)
  })

  test('it stops once a full year has been delivered', () => {
    expect(historyDepth(entityById('new10'), '2023-06')).toBe(STEADY_STATE_MONTHS)
    expect(stillOnboarding(entityById('new10'), '2023-06')).toBe(false)
  })

  /**
   * You cannot onboard before the record starts. Two entities were already
   * delivering in January 2022; the record opens there, it does not open with
   * them arriving, and calling their first year migration figures would put
   * "these are not steady-state figures" above deliveries of 96% and 93%.
   */
  test('an entity already delivering when the record opened never counts as onboarding', () => {
    expect(stillOnboarding(entityById('mainbank'), '2022-01')).toBe(false)
    expect(stillOnboarding(entityById('ics'), '2022-06')).toBe(false)
  })

  test('an entity that has not onboarded is absent rather than onboarding', () => {
    expect(stillOnboarding(entityById('clearing'), '2025-06')).toBe(false)
  })
})
