import { conflicts, conflictForTerm, conflictCount } from './conflicts'
import { definitionVariants } from '../model/definitionVariants'
import { termById } from '../model/terms'
import { periodIndex } from '../model/periods'

describe('conflicts', () => {
  test('there are nine open definition conflicts at the current period', () => {
    expect(conflictCount('2026-06')).toBe(9)
  })

  test('every conflict names at least two consumers', () => {
    for (const conflict of conflicts('2026-06')) {
      expect(conflict.useCaseIds.length).toBeGreaterThanOrEqual(2)
    }
  })

  test('default status is one of them', () => {
    const conflict = conflictForTerm('default-status', '2026-06')
    expect(conflict).not.toBeNull()
    expect(conflict!.useCaseIds).toContain('finrep-f18')
  })

  /**
   * The drawer names a consumer as deviating on a term directly beneath a
   * list of the consumers asking for that term. Two of the nine named a
   * consumer in the first list that was absent from the second, which is a
   * screen disagreeing with itself: a consumer cannot apply its own reading
   * of a term it never asked for.
   */
  test('every deviating consumer also asks for the term it deviates on', () => {
    for (const conflict of conflicts('2026-06')) {
      for (const deviation of conflict.deviations) {
        expect(conflict.useCaseIds).toContain(deviation.useCaseId)
      }
    }
  })

  test('a term with no deviating variant is not a conflict', () => {
    expect(conflictForTerm('counterparty-sector', '2026-06')).toBeNull()
  })

  test('every conflict states since when it has existed', () => {
    for (const conflict of conflicts('2026-06')) {
      expect(conflict.since).toMatch(/^\d{4}-\d{2}$/)
    }
  })

  test('a conflict on a term with two deviating consumers reports both', () => {
    const conflict = conflictForTerm('default-status', '2026-06')
    expect(conflict!.deviations).toHaveLength(2)
  })

  /**
   * A deviation has a date, and before that date it had not happened. The
   * environment used to report all nine conflicts at every period back to
   * January 2022, which made the period switch a filter on percentages
   * rather than a recomputation — and let the drawer date a divergence to
   * March 2023 while the visitor was standing in June 2022.
   */
  test('no conflict exists before any consumer had deviated', () => {
    expect(conflictCount('2022-01')).toBe(0)
    expect(conflictForTerm('default-status', '2022-06')).toBeNull()
  })

  test('conflicts accumulate over the history rather than arriving at once', () => {
    const counts = ['2022-01', '2022-09', '2023-03', '2023-06', '2026-06'].map((period) => conflictCount(period))
    expect(counts).toEqual([...counts].sort((a, b) => a - b))
    expect(new Set(counts).size).toBeGreaterThan(3)
  })

  test('a conflict reports only the deviations in force at the period', () => {
    expect(conflictForTerm('default-status', '2023-06')!.deviations).toHaveLength(1)
    expect(conflictForTerm('default-status', '2026-06')!.deviations).toHaveLength(2)
  })

  /**
   * "Since March 2023" is a far stronger statement than "these two
   * disagree", but only if it is true. It used to be the term's newest
   * version date, which for seven of the nine conflicts was the term's own
   * creation date — the moment the definition first existed, not the moment
   * anyone departed from it.
   */
  test('since is the earliest deviation in force, not the term version date', () => {
    const conflict = conflictForTerm('default-status', '2026-06')!
    expect(conflict.since).toBe('2023-03')
    expect(conflict.since).not.toBe(termById('default-status').versions[0]!.from)
  })

  test('the unlikely-to-pay divergence dates to the March 2023 tightening', () => {
    expect(conflictForTerm('unlikely-to-pay', '2026-06')!.since).toBe('2023-03')
  })
})

describe('definitionVariants', () => {
  test('every variant is dated', () => {
    for (const variant of definitionVariants) {
      expect(variant.since).toMatch(/^\d{4}-\d{2}$/)
    }
  })

  test('no deviation predates the term it deviates from', () => {
    for (const variant of definitionVariants) {
      const term = termById(variant.termId)
      expect(periodIndex(variant.since)).toBeGreaterThanOrEqual(periodIndex(term.versions[0]!.from))
    }
  })
})
