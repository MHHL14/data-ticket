import { requirementCountsByStatus, requirementTotal, termCountsByStatus, termTotal, termTotalAsAt } from './counts'
import { CURRENT_PERIOD, periods } from '../model/periods'
import { requirementsAsAt } from '../model/requirements'
import { conflicts } from './conflicts'
import { approvedAsAt, termById } from '../model/terms'

describe('requirementCountsByStatus', () => {
  test('the three buckets add up to the total', () => {
    const counts = requirementCountsByStatus(CURRENT_PERIOD)
    expect(counts['in-lexicon'] + counts['needs-derivation'] + counts['new-term']).toBe(requirementTotal(CURRENT_PERIOD))
  })
})

describe('termCountsByStatus', () => {
  test('the three buckets add up to the total', () => {
    const counts = termCountsByStatus()
    expect(counts['in-lexicon'] + counts['needs-derivation'] + counts['new-term']).toBe(termTotal())
  })

  test('the lexicon split is close to fifty, thirty and twenty per cent', () => {
    const counts = termCountsByStatus()
    const total = termTotal()
    expect(counts['in-lexicon'] / total).toBeGreaterThan(0.4)
    expect(counts['in-lexicon'] / total).toBeLessThan(0.6)
    expect(counts['needs-derivation'] / total).toBeGreaterThan(0.2)
    expect(counts['needs-derivation'] / total).toBeLessThan(0.4)
    expect(counts['new-term'] / total).toBeGreaterThan(0.1)
    expect(counts['new-term'] / total).toBeLessThan(0.3)
  })
})

describe('the request split against the lexicon split', () => {
  // The most-requested attributes are the shared, derived spine terms —
  // default status, PD, LGD, collateral value, exposure at default, the
  // SME indicator — so weighting the split by request count pulls it away
  // from the lexicon's per-term shape. This is not an error to smooth
  // over: it is the finding that the expensive category (needs-derivation)
  // gets asked for more than its share of the lexicon would suggest.
  // Pinning it here means a future change to the demand map cannot
  // quietly erase it.
  test('the request split leans harder on derivation than the lexicon split does', () => {
    const requestShare = requirementCountsByStatus(CURRENT_PERIOD)['needs-derivation'] / requirementTotal(CURRENT_PERIOD)
    const termShare = termCountsByStatus()['needs-derivation'] / termTotal()
    expect(requestShare).toBeGreaterThan(termShare)
  })
})

/**
 * The lexicon has a size at a period, and it is not the size of the file. The
 * screen prints "N of the M terms in force as at Jun 2026" beside a conflict
 * count, and M has to belong to the same month as N or the ratio is two
 * different claims wearing one fraction.
 */
describe('termTotalAsAt', () => {
  test('the lexicon is smaller in the first month than in the last', () => {
    expect(termTotalAsAt('2022-01')).toBeLessThan(termTotalAsAt(CURRENT_PERIOD))
  })

  test('it never exceeds the terms there are, and never shrinks', () => {
    let previous = 0
    for (const period of periods) {
      const total = termTotalAsAt(period)
      expect(total).toBeGreaterThanOrEqual(previous)
      expect(total).toBeLessThanOrEqual(termTotal())
      previous = total
    }
  })

  /**
   * The denominator only means something if the numerator sits inside it. A
   * consumer departing from "the agreed definition" presupposes an agreed
   * definition, so a conflict on a term nobody has approved yet would be a
   * count of departures from nothing — and would put a numerator outside its
   * own denominator on screen.
   */
  test('every conflict it is printed beside is on a term in force at that period', () => {
    for (const period of periods) {
      for (const conflict of conflicts(period)) {
        expect(approvedAsAt(termById(conflict.termId), period)).toBe(true)
      }
    }
  })
})

describe('requirementTotal', () => {
  test('is 558 once every requirement has been raised', () => {
    expect(requirementTotal(CURRENT_PERIOD)).toBe(558)
  })

  /**
   * The design says requirements accumulate over the history. They did not:
   * raisedAt was generated and never read, so this returned the register's
   * final size in all 54 periods — 558 in January 2022, beside a coverage
   * column and a conflict count that both moved. One figure that refuses to
   * move in an environment whose claim is that everything recomputes is worth
   * more suspicion than it saves.
   */
  test('climbs across the history rather than standing still', () => {
    const totals = ['2022-01', '2022-06', '2023-06', '2024-06', '2025-06', '2026-06'].map((period) =>
      requirementTotal(period),
    )

    expect(totals).toEqual([...totals].sort((a, b) => a - b))
    expect(new Set(totals).size).toBe(totals.length)
    expect(totals[0]!).toBeLessThan(totals[totals.length - 1]!)
  })

  test('the requirements raised by a period are a subset of those raised later', () => {
    const early = new Set(requirementsAsAt('2023-06').map((requirement) => requirement.id))
    for (const id of early) {
      expect(requirementsAsAt('2026-06').some((requirement) => requirement.id === id)).toBe(true)
    }
  })
})
