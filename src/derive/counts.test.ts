import { requirementCountsByStatus, requirementTotal, termCountsByStatus, termTotal } from './counts'

describe('requirementCountsByStatus', () => {
  test('the three buckets add up to the total', () => {
    const counts = requirementCountsByStatus()
    expect(counts['in-lexicon'] + counts['needs-derivation'] + counts['new-term']).toBe(requirementTotal())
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
    const requestShare = requirementCountsByStatus()['needs-derivation'] / requirementTotal()
    const termShare = termCountsByStatus()['needs-derivation'] / termTotal()
    expect(requestShare).toBeGreaterThan(termShare)
  })
})

describe('requirementTotal', () => {
  test('is 558', () => {
    expect(requirementTotal()).toBe(558)
  })
})
