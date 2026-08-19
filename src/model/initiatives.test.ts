import { initiatives, initiativeById } from './initiatives'

describe('initiatives', () => {
  test('there are four, each with an owner', () => {
    expect(initiatives).toHaveLength(4)
    for (const initiative of initiatives) {
      expect(initiative.owner.length).toBeGreaterThan(0)
    }
  })

  test('one initiative is shared between two owners', () => {
    expect(initiatives.filter((initiative) => initiative.owner.includes('/'))).toHaveLength(1)
  })

  test('every initiative states which block it mainly lands in', () => {
    for (const initiative of initiatives) {
      expect(initiative.primaryBlock.length).toBeGreaterThan(0)
    }
  })

  test('ids are unique', () => {
    expect(new Set(initiatives.map((initiative) => initiative.id)).size).toBe(4)
  })
})
