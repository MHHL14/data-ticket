import { conflicts, conflictForTerm, conflictCount } from './conflicts'

describe('conflicts', () => {
  test('there are nine open definition conflicts', () => {
    expect(conflictCount()).toBe(9)
  })

  test('every conflict names at least two consumers', () => {
    for (const conflict of conflicts()) {
      expect(conflict.useCaseIds.length).toBeGreaterThanOrEqual(2)
    }
  })

  test('default status is one of them', () => {
    const conflict = conflictForTerm('default-status')
    expect(conflict).not.toBeNull()
    expect(conflict!.useCaseIds).toContain('finrep-f18')
  })

  test('a term with no deviating variant is not a conflict', () => {
    expect(conflictForTerm('counterparty-sector')).toBeNull()
  })

  test('every conflict states since when it has existed', () => {
    for (const conflict of conflicts()) {
      expect(conflict.since).toMatch(/^\d{4}-\d{2}$/)
    }
  })

  test('a conflict on a term with two deviating consumers reports both', () => {
    const conflict = conflictForTerm('default-status')
    expect(conflict!.deviations).toHaveLength(2)
  })
})
