import {
  deviationId,
  deviationProposalById,
  deviationProposals,
  entityRun,
  parseDeviationId,
  periodRun,
  reportRun,
} from './run'
import { openDeviations, qualityAsAt, qualityForEntity, standingDeviations } from './quality'
import { leadTimeFor } from './leadTime'
import { requirementsForUseCase } from '../model/requirements'
import { useCaseById } from '../model/useCases'
import { BOOKS_CLOSE_DAY } from '../model/rebuilds'
import { entities } from '../model/entities'
import { CURRENT_PERIOD } from '../model/periods'

/**
 * HOW A PERIOD WENT, AND THE ONE THING SOMEBODY CAN DO ABOUT IT.
 *
 * Four ways in — the period, a report, an entity, a deviation — and every one
 * of them has to end in the same place, because without the decision Run is a
 * dashboard and a dashboard proves nothing. These tests pin the four answers
 * and the proposal the fourth one ends in.
 *
 * Nothing here asserts a hand-written figure where the estate already counts
 * one. A test that said "256 deviations" would be a second copy of the
 * derivation, and it would go stale the first time anybody touched a rule —
 * which is the failure this whole environment argues against.
 */

const AT = CURRENT_PERIOD

describe('from the period', () => {
  const run = periodRun(AT)

  test('says what arrived, what was rebuilt, what ran and what went wrong', () => {
    expect(run.arrivals).toHaveLength(entities.filter((entity) => entity.onboardedAt <= AT).length)
    expect(run.products.length).toBeGreaterThan(0)
    expect(run.quality).toEqual(qualityAsAt(AT))
    expect(run.deviations).toEqual(openDeviations(AT))
    expect(run.standing).toEqual(standingDeviations(AT))
    expect(run.leadTime).toEqual(leadTimeFor(AT))
  })

  /**
   * The late delivery is the thread journey three is walked along: an entity
   * slipped, the close ran past the day the books shut, and two consumer data
   * sets missed the month because of it.
   */
  test('names the delivery that arrived late and the products that missed the close', () => {
    expect(run.late.length).toBeGreaterThan(0)
    expect(run.late.every((arrival) => arrival.daysLate > 0 && !arrival.onTime)).toBe(true)

    expect(run.missedTheClose.length).toBeGreaterThan(0)
    for (const product of run.missedTheClose) {
      expect(product.withinClose).toBe(false)
      expect(product.because).not.toBe('')
    }
  })

  test('every arrival carries the working day it landed on', () => {
    for (const arrival of run.arrivals) {
      expect(arrival.landedOnDay).toBeGreaterThan(0)
      expect(arrival.onTime).toBe(arrival.daysLate === 0)
    }
  })

  /** An entity that had not onboarded delivered nothing, rather than delivering nothing on time. */
  test('leaves an entity that had not onboarded out of the arrivals', () => {
    const early = periodRun('2022-01')
    expect(early.arrivals.length).toBeLessThan(run.arrivals.length)
  })
})

describe('from a report', () => {
  const anacredit = requirementsForUseCase('anacredit', AT).map((requirement) => requirement.attributeId)
  const run = reportRun('anacredit', useCaseById('anacredit').name, anacredit, AT)

  test('says what it rests on and what stands under it', () => {
    expect(run.restsOn.length).toBeGreaterThan(0)
    expect(run.products.length).toBeGreaterThan(0)
    expect(run.checks).toBeGreaterThan(0)
  })

  /**
   * The question the path is asked. It is answered from the products behind
   * the report rather than asserted, so a month in which its data set failed
   * says it could not be delivered and names the run that stopped it.
   */
  test('says whether it could be delivered, and on what that depended', () => {
    expect(typeof run.delivered).toBe('boolean')
    expect(run.because.length).toBeGreaterThan(0)
  })

  test('a report whose consumer data set missed the close could not be delivered', () => {
    const ecl = requirementsForUseCase('ifrs9-ecl', AT).map((requirement) => requirement.attributeId)
    const missed = reportRun('ifrs9-ecl', useCaseById('ifrs9-ecl').name, ecl, AT)

    expect(missed.delivered).toBe(false)
    expect(missed.products.some((product) => !product.withinClose)).toBe(true)
  })

  /** A report the visitor raised has no data set built for it, and the answer says so rather than inventing one. */
  test('answers for a report the record has never heard of', () => {
    const mine = reportRun('user-1', 'A report I raised', ['default-status'], AT)
    expect(mine.products.every((product) => product.kind === 'product')).toBe(true)
    expect(mine.because.length).toBeGreaterThan(0)
  })
})

describe('from an entity', () => {
  const run = entityRun('clearing', AT)

  test('shows the pattern over the history rather than describing it', () => {
    expect(run.history.length).toBeGreaterThan(1)
    expect(run.history.every((row) => row.entityId === 'clearing')).toBe(true)
    /* The quality figure is this entity's own, not the estate average it sits inside. */
    expect(run.quality).toEqual(qualityForEntity('clearing', AT))
    expect(run.quality.checked).toBeLessThan(qualityAsAt(AT).checked)
    expect(run.deviations.every((deviation) => deviation.entityId === 'clearing')).toBe(true)
    expect(run.says).not.toBe('')
  })

  test('an entity that was not delivering has no history at the period', () => {
    const early = entityRun('clearing', '2022-01')
    expect(early.history).toEqual([])
  })
})

describe('from a deviation', () => {
  const proposals = deviationProposals(AT)

  test('offers one proposal per open deviation', () => {
    expect(proposals).toHaveLength(openDeviations(AT).length)
  })

  test('an id round-trips through a rule that has a colon in its own name', () => {
    const deviation = openDeviations(AT)[0]!
    const id = deviationId(deviation)

    expect(parseDeviationId(id)).toEqual({
      ruleId: deviation.ruleId,
      entityId: deviation.entityId,
      period: deviation.period,
    })
    expect(deviation.ruleId).toContain(':')
  })

  test('resolves one by id, and answers null for an id the estate does not make', () => {
    const first = proposals[0]!
    expect(deviationProposalById(first.id, AT)?.proposes).toBe(first.proposes)
    expect(deviationProposalById('deviation:nothing:nowhere:2026-06', AT)).toBeNull()
    expect(deviationProposalById('term-approval:default-status', AT)).toBeNull()
  })

  /**
   * The three verbs are the deviation's own — correct, re-request, accept with
   * a reason — carried on the proposal rather than written into the card, so
   * there is still exactly one card in the environment.
   */
  test('carries the three things a person can actually do with a deviation', () => {
    const proposal = proposals[0]!

    expect(proposal.wording?.accept).toBe('Correct it')
    expect(proposal.wording?.adjust).toBe('Re-request the delivery')
    expect(proposal.wording?.reject).toBe('Accept it, with a reason')
    expect(proposal.effect.kind).toBe('decide-deviation')
  })

  test('states what it rests on, how sure it is, and what it cannot know', () => {
    const proposal = proposals[0]!

    expect(proposal.basis.length).toBeGreaterThan(2)
    expect(proposal.confidence.because).not.toBe('')
    expect(proposal.openQuestion).not.toBeNull()
  })

  /**
   * A check that has failed every month for a year is not an incident to
   * correct. Saying so is the difference between an agent that is uncertain
   * and one that is confidently wrong.
   */
  test('is less sure of a correction the longer the deviation has stood', () => {
    const standing = standingDeviations(AT)
    expect(standing.length).toBeGreaterThan(0)

    const long = standing.find((deviation) => deviation.deviatingSince <= '2025-06')
    expect(long).toBeDefined()
    expect(deviationProposalById(deviationId(long!), AT)?.confidence.level).toBe('low')
  })

  test('the effect names the deviation it settles, and not the period it was decided in', () => {
    const deviation = openDeviations(AT)[0]!
    const effect = deviationProposalById(deviationId(deviation), AT)!.effect

    expect(effect).toEqual({
      kind: 'decide-deviation',
      ruleId: deviation.ruleId,
      entityId: deviation.entityId,
      period: deviation.period,
    })
  })
})

describe('the close', () => {
  test('a product that published on the close day has not missed it', () => {
    for (const product of periodRun(AT).products) {
      if (product.ranOnDay === null) expect(product.withinClose).toBe(false)
      else expect(product.withinClose).toBe(product.ranOnDay <= BOOKS_CLOSE_DAY)
    }
  })
})
