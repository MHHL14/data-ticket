import { blockCount, countsWhat, entranceCount, requirementCountsByStatus, requirementTotal, termCountsByStatus, termTotal, termTotalAsAt, underneathCount } from './counts'
import { CURRENT_PERIOD, periods } from '../model/periods'
import { requirementsAsAt } from '../model/requirements'
import { approvedAsAt, termById } from '../model/terms'
import { blocks } from '../model/blocks'
import { rulesAsAt } from '../model/dqRules'
import { conflicts } from './conflicts'
import { deliversIn, entities } from '../model/entities'
import { consumerDataSets, dataProductsAsAt, products } from '../model/dataProducts'
import { situations } from '../model/situations'
import { agents } from '../model/agents'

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

/**
 * THE NAV'S FIGURE IS A PROMISE ABOUT THE SCREEN BEHIND IT.
 *
 * Sourcing's count returned the six entities in the file at every one of the 54
 * periods, while the screen it leads to shows two rows in January 2022 and says
 * so in its own caption — "2 of the 6 entities were delivering". A nav count
 * that disagrees with its own screen is the same defect as two blocks counting
 * one population, one level up, and it is the first figure a visitor sees.
 */
describe('blockCount', () => {
  test('the sourcing count is the entities delivering at the period, not the six in the file', () => {
    expect(blockCount('sourcing', '2022-01')).toBe(2)
    expect(blockCount('sourcing', '2026-06')).toBe(entities.length)
  })

  test('every block count is exactly what its own screen lists at that period', () => {
    for (const period of ['2022-01', '2023-06', CURRENT_PERIOD] as const) {
      expect(blockCount('requirements', period)).toBe(requirementsAsAt(period).length)
      expect(blockCount('sourcing', period)).toBe(entities.filter((entity) => deliversIn(entity, period)).length)
      expect(blockCount('integration', period)).toBe(dataProductsAsAt(period).length)
      /*
        The quality count was the conflicts open at the period, which was the
        only population the model could count while that block had no screen.
        It has one now, it opens on its rule catalogue, and the rule this test
        exists to hold is that a nav figure is the population its own screen
        lists — so the assertion moves with the screen rather than being
        relaxed to let the old figure through.
      */
      expect(blockCount('quality', period)).toBe(rulesAsAt(period).length)
    }
  })

  test('no block count stands still across the history', () => {
    for (const block of blocks) {
      expect(blockCount(block.id, '2022-01')).not.toBe(blockCount(block.id, CURRENT_PERIOD))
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

/* ------------------------------------------ the noun over each nav figure */

/**
 * WHAT THE SIX BARE NUMBERS IN THE NAV ARE COUNTS OF.
 *
 * The point of the noun is that a reader can check it against the screen
 * behind the figure. So it is only worth having where there is a figure, and it
 * is worth nothing if it names a different population than the arithmetic does
 * — which is exactly what "data products" did over a fourteen that is eleven
 * products and three consumer data sets.
 */
describe('what each nav figure counts', () => {
  test('every counted entry has a noun, and every uncounted one has none', () => {
    for (const block of blocks) {
      const count = blockCount(block.id, CURRENT_PERIOD)
      expect(count === null).toBe(countsWhat(block.id) === null)
    }

    for (const id of ['to-be-built', 'architecture', 'initiatives'] as const) {
      expect(underneathCount(id) === null).toBe(countsWhat(id) === null)
    }

    for (const id of ['situations', 'agents'] as const) {
      expect(countsWhat(id)).not.toBeNull()
    }
  })

  /**
   * THE TWO FIGURES BESIDE THE TWO ENTRANCES ARE COUNTED, NOT TYPED.
   *
   * Eight and twelve are the two numbers this whole rebuild is described by,
   * and they are printed in the nav, in the spec, and on the two screens
   * behind them. A hand-written 8 in the nav would go on saying eight for as
   * long as it took somebody to add a ninth situation — and a nav figure the
   * screen behind it cannot account for is precisely what costs every other
   * counted figure here its credibility.
   */
  test('the entrance figures come from the model rather than from a literal', () => {
    expect(entranceCount('situations')).toBe(situations.length)
    expect(entranceCount('agents')).toBe(agents().length)
  })

  test('the integration noun covers both kinds, because the figure does', () => {
    const counted = blockCount('integration', CURRENT_PERIOD)

    expect(counted).toBe(products().length + consumerDataSets().length)
    expect(countsWhat('integration')).toContain('data products')
    expect(countsWhat('integration')).toContain('consumer data sets')
  })
})
