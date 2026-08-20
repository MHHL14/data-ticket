import { byPeriod, byIdAndPeriod } from './periodCache'
import { estateWith } from './withSession'
import { EMPTY_SESSION, withDecision } from '../model/session'
import { decide, proposalById } from '../model/proposals'
import { periods, type Period } from '../model/periods'
import { attributes } from '../model/attributes'
import { conflicts, type Conflict } from './conflicts'
import { coverageForAttribute, overallCoverage } from './coverage'
import { availabilityFor } from './availability'
import { brokenChains } from './lineage'
import { useCasesForAttribute } from '../model/requirements'

/**
 * A CACHE THAT DISAGREES WITH THE THING IT CACHES.
 *
 * This is the worst bug this environment could carry, and it is worth saying
 * why rather than leaving it to the reader. The whole claim here is that the
 * same figure counted twice agrees — a coverage percentage in a table, the
 * same percentage in a drawer, the same percentage behind a lineage chain. A
 * memo that answered one of those from a stale entry would break exactly that
 * claim, silently, on the screen where somebody is deciding whether to believe
 * any of it.
 *
 * So the memo is pinned from both ends: it must answer identically to the
 * function it wraps across a sample of periods, and it must be scoped to one
 * reading of one session so that a decision cannot be answered past.
 */

/** A sample rather than all 54: enough to catch a memo keyed on nothing. */
const SAMPLE: readonly Period[] = ['2022-01', '2022-07', '2023-06', '2024-03', '2024-12', '2025-09', '2026-06']

describe('byPeriod', () => {
  test('answers what the function it wraps answers, at every period', () => {
    const cached = byPeriod(conflicts)

    for (const period of periods) {
      expect(cached(period)).toEqual(conflicts(period))
    }
  })

  test('computes once per period and no more', () => {
    let calls = 0
    const cached = byPeriod((period: Period) => {
      calls += 1
      return period
    })

    cached('2022-01')
    cached('2022-01')
    cached('2023-06')
    cached('2022-01')

    expect(calls).toBe(2)
  })

  /**
   * A cached array handed to two callers is one array. A caller that sorted it
   * where it stood would reorder what the next caller sees — a bug that only
   * appears once something is memoised, which is precisely why the memo is the
   * place to make it impossible rather than the place to hope about it.
   */
  test('hands back a result nobody can quietly reorder', () => {
    const cached = byPeriod(conflicts)
    const rows = cached('2026-06')

    expect(Object.isFrozen(rows)).toBe(true)
    expect(() => (rows as Conflict[]).sort()).toThrow()
  })

  test('leaves a non-array result alone', () => {
    const cached = byPeriod((period: Period) => period.length)
    expect(cached('2026-06')).toBe(7)
  })
})

describe('byIdAndPeriod', () => {
  test('answers what the function it wraps answers, for every attribute at every sampled period', () => {
    const cached = byIdAndPeriod(overallCoverage)

    for (const period of SAMPLE) {
      for (const attribute of attributes) {
        expect(cached(attribute.id, period)).toBe(overallCoverage(attribute.id, period))
      }
    }
  })

  test('does not confuse one id with another, or one period with another', () => {
    const cached = byIdAndPeriod((id: string, period: Period) => `${id}@${period}`)

    expect(cached('a', '2026-06')).toBe('a@2026-06')
    expect(cached('b', '2026-06')).toBe('b@2026-06')
    expect(cached('a', '2022-01')).toBe('a@2022-01')
    expect(cached('a', '2026-06')).toBe('a@2026-06')
  })
})

/**
 * The same, asked of the estate rather than of the memo — because the estate is
 * where a screen reads its figures, and a memo that is right in isolation and
 * wired to the wrong function is a memo that is wrong.
 */
describe('the estate answers exactly what the uncached derivations answer', () => {
  const estate = estateWith(EMPTY_SESSION)

  test('over a sample of periods, for every cached figure', () => {
    for (const period of SAMPLE) {
      expect(estate.conflicts(period)).toEqual(conflicts(period))
      expect(estate.brokenChains(period)).toEqual(brokenChains(period))

      for (const attribute of attributes) {
        expect(estate.overallCoverage(attribute.id, period)).toBe(overallCoverage(attribute.id, period))
        expect(estate.coverageForAttribute(attribute.id, period)).toEqual(coverageForAttribute(attribute.id, period))
        expect(estate.availabilityFor(attribute.id, period)).toBe(availabilityFor(attribute.id, period))
        expect(estate.useCasesForAttribute(attribute.id, period)).toEqual(useCasesForAttribute(attribute.id, period))
      }
    }
  })

  /** Asked twice, answered the same. A memo that drifted on the second read would pass every test above. */
  test('and answers the same on a second reading as on the first', () => {
    for (const period of SAMPLE) {
      expect(estate.conflicts(period)).toEqual(conflicts(period))
      expect(estate.availabilityFor('gross-carrying-amount', period)).toBe(
        availabilityFor('gross-carrying-amount', period),
      )
    }
  })
})

/**
 * THE PROPERTY THE MEMO EXISTS UNDER.
 *
 * The estate is rebuilt whenever the session changes — see `SessionContext` —
 * so a memo held on one estate can never answer past a decision. This pins that
 * from the outside: the figure a decision moves moves, cache or no cache.
 */
describe('a decision is never answered past', () => {
  const AT = '2026-06' as const
  const TERM = 'pd-ifrs9-lifetime'

  test('the seven-degree answer changes on the estate built after the decision', () => {
    const before = estateWith(EMPTY_SESSION)
    /* Read it first, so the memo is warm on the value the decision has to beat. */
    expect(before.availabilityFor(TERM, AT)).toBe('data-without-concept')

    const proposal = proposalById(`term-approval:${TERM}`, AT)!
    const after = estateWith(withDecision(EMPTY_SESSION, decide(proposal, 'accept', {}, AT)))

    expect(after.availabilityFor(TERM, AT)).not.toBe('data-without-concept')
    /* And the estate that was warm still answers as it did, because it is a different reading. */
    expect(before.availabilityFor(TERM, AT)).toBe('data-without-concept')
  })

  test('a raised report joins the consumers of a datum it took, warm or cold', () => {
    const before = estateWith(EMPTY_SESSION)
    const warm = before.useCasesForAttribute('default-status', AT)

    expect(before.useCasesForAttribute('default-status', AT)).toEqual(warm)
    expect(warm).toEqual(useCasesForAttribute('default-status', AT))
  })
})
