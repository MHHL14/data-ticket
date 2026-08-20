import { lookUp } from './lookup'
import { EMPTY_SESSION, withDecision } from '../model/session'
import { decide, proposalById } from '../model/proposals'
import { overlayOf } from './withSession'

/**
 * "Do we already have this?" answered over the whole estate, and never
 * answered with a bare no. That is the whole of it: the answer people wait six
 * weeks for today is one of seven degrees with the near-miss named, and an
 * environment that replied "no results" would have reproduced the problem it
 * was built to show.
 */

const AT_2026 = '2026-06'

describe('asking for something the estate holds', () => {
  test('finds it under its own name and answers with a degree', () => {
    const answer = lookUp('days past due', AT_2026)

    expect(answer.hits.some((hit) => hit.kind === 'attribute' && hit.id === 'days-past-due')).toBe(true)
    expect(answer.degree).not.toBe('have-nothing')
    expect(answer.says).not.toBe('')
  })

  test('finds it through the lexicon term behind it, and says that is what matched', () => {
    const answer = lookUp('forbearance', AT_2026)
    const hit = answer.hits.find((candidate) => candidate.id === 'forbearance-status')

    expect(hit).toBeDefined()
    expect(hit!.matchedOn).toMatch(/term|attribute/i)
  })

  test('finds a consumer and a delivering entity, not only attributes', () => {
    expect(lookUp('IFRS 9 ECL', AT_2026).hits.some((hit) => hit.kind === 'consumer')).toBe(true)
    expect(lookUp('Mainbank', AT_2026).hits.some((hit) => hit.kind === 'entity')).toBe(true)
  })

  /**
   * The answer to the whole question is the best thing the estate holds, not
   * the first row of a table: somebody asking whether the bank has default
   * status is not asking about the weakest attribute that happens to share a
   * word with it.
   */
  test('answers on the best of what matched', () => {
    const answer = lookUp('default', AT_2026)
    expect(answer.hits.length).toBeGreaterThan(1)
    expect(answer.degree).not.toBe('have-nothing')
  })
})

describe('asking for something the estate does not hold under that name', () => {
  const answer = lookUp('probability of default over the remaining life', AT_2026)

  test('does not pretend to have found it', () => {
    expect(answer.hits.some((hit) => hit.kind === 'attribute')).toBe(false)
  })

  /**
   * The near miss is the answer, not a consolation. "We have something very
   * like this under another name" is a decision to take in an afternoon;
   * "no results" is a project nobody costed.
   */
  test('states the nearest thing it does hold, and calls the answer a near miss', () => {
    expect(answer.near.length).toBeGreaterThan(0)
    expect(answer.near.some((miss) => miss.kind === 'another-name')).toBe(true)
    expect(answer.degree).toBe('have-it-differently')
    expect(answer.says).toMatch(/not under that name/i)
  })
})

describe('asking for something nothing in the estate resembles', () => {
  const answer = lookUp('zzzqqq', AT_2026)

  test('is degree seven, said in words rather than as an empty list', () => {
    expect(answer.hits).toEqual([])
    expect(answer.near).toEqual([])
    expect(answer.degree).toBe('have-nothing')
    expect(answer.says).not.toBe('')
  })
})

/**
 * The three ways an answer can be almost-yes, each counted rather than
 * asserted. These are the sentences the design asks for by name: we have
 * this, but for four of six entities · but only inside another report's data
 * set · but nobody has agreed what it means.
 */
describe('the near misses on something the estate does hold', () => {
  test('names the entities it is not there for, where it is not there for all of them', () => {
    const misses = lookUp('collateral value', AT_2026).near.filter((miss) => miss.kind === 'some-entities')

    for (const miss of misses) {
      expect(miss.says).toMatch(/\d+ of the \d+ entities/)
    }
  })

  test('says when the data arrives and nobody has agreed what it means', () => {
    const answer = lookUp('PD — IFRS 9 lifetime, point-in-time', AT_2026)
    const miss = answer.near.find((candidate) => candidate.kind === 'not-agreed')

    expect(miss).toBeDefined()
    expect(miss!.says).toMatch(/approval|agreed/i)
  })

  /**
   * And the near miss that disappears when the visitor settles it. This is the
   * whole argument for the session layer, asked of the one screen a visitor
   * asks a question on.
   */
  test('and stops saying it once the visitor has approved the term', () => {
    const proposal = proposalById('term-approval:pd-ifrs9-lifetime', AT_2026)!
    const overlay = overlayOf(withDecision(EMPTY_SESSION, decide(proposal, 'accept', {}, AT_2026)))

    const after = lookUp('PD — IFRS 9 lifetime, point-in-time', AT_2026, overlay)
    expect(after.near.some((miss) => miss.kind === 'not-agreed')).toBe(false)
    expect(after.degree).not.toBe('data-without-concept')
  })
})

describe('who asks for it — the lookup run backwards', () => {
  test('an attribute hit carries the consumers asking for it as at the period', () => {
    const hit = lookUp('days past due', AT_2026).hits.find((candidate) => candidate.id === 'days-past-due')!

    expect(hit.askedForBy.length).toBeGreaterThan(0)
    expect(lookUp('days past due', '2022-01').hits.find((candidate) => candidate.id === 'days-past-due')!.askedForBy
      .length).toBeLessThanOrEqual(hit.askedForBy.length)
  })
})
