import { entities, entityById, historyDepth, deliversIn } from './entities'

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
