import { requirementCountsByStatus, requirementTotal, termCountsByStatus, termTotal } from './counts'
import { CURRENT_PERIOD } from '../model/periods'
import { requirementsAsAt } from '../model/requirements'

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
