import { termApprovalProposals } from '../model/proposals'
import type { Proposal } from '../model/proposals'
import { requirementProposals } from './intake'
import { deviationProposals } from './run'
import { openDeviations } from './quality'
import { findLineageNode } from './lineage'
import { CURRENT_PERIOD, periodIndex, periods, type Period } from '../model/periods'
import type { RaisedDemand } from '../model/demand'
import type { TermOverlay } from '../model/terms'

/**
 * WHAT WOULD HAVE CHANGED MY MIND.
 *
 * A proposal that says what it read and where it is unsure is two thirds of
 * trustworthy. The third — and the one almost nothing has — is the
 * counterfactual: not *I am seventy per cent sure*, which tells a reader
 * nothing they can act on, but **the one thing this answer turned on, and what
 * the answer would have been without it**. That is the difference between
 * knowing whether to believe a proposal and knowing where to go and look.
 *
 * **It is a property of how the proposal was reached**, so it is produced where
 * the proposal is produced and never written per screen. The three producers in
 * this environment — the lexicon queue, the intake, and the month's checks —
 * are all reached from here, and every one of them has to carry one.
 *
 * **The assertion that matters is the last kind in this file.** A counterfactual
 * nobody checked is a sentence: it can claim anything and be wrong every time
 * without a single test going red. So each of the three is flipped — the term
 * approved, the record read at a month where the demand behind it is different,
 * the break read after it has been failing for a year — and the proposal has to
 * come back different. Where it does not, the sentence was decoration.
 */

const AT = CURRENT_PERIOD

/** A demand raised the way the Change action raises one, so the intake has something to answer about. */
function steeringDemand(): RaisedDemand {
  return {
    id: 'user-1',
    name: 'Internal credit risk MI — concentration and early warning',
    kind: 'internal',
    cadence: 'Monthly',
    granularity: 'Portfolio',
    purpose: 'Steering the book against the concentration limits, monthly.',
    wording:
      'A monthly view of default status and collateral value across the book, with days past due behind it.',
    basis: [
      { kind: 'policy', id: 'credit-risk-definitions-policy', articleId: 'credit-risk-definitions-policy:cl-5-1' },
      { kind: 'regulation', id: 'statistical-credit-reporting', articleId: 'statistical-credit-reporting:art-14' },
    ],
    inheritsFrom: null,
    scope: { entityIds: ['mainbank', 'ics'], portfolioIds: ['commercial-real-estate'], fromPeriod: '2026-01' },
    imported: null,
    /*
      One row put on the list by hand, and it is the interesting one: its term
      is in the lexicon as a request that nobody has ever approved, so the
      intake has to come back with a meaning to agree rather than a reading to
      apply — which is exactly the branch whose counterfactual points somewhere
      a visitor can go and act.
    */
    added: ['protection-type'],
    raisedAt: AT,
  }
}

/** Every proposal this environment makes at a period, from all three producers. */
function everyProposal(period: Period, overlay?: TermOverlay): Proposal[] {
  return [
    ...termApprovalProposals(period, overlay),
    ...requirementProposals(steeringDemand(), period, overlay),
    ...deviationProposals(period),
  ]
}

describe('every proposal says what would have changed its mind', () => {
  test('there is one on each of them, and it says both halves', () => {
    const proposals = everyProposal(AT)
    expect(proposals.length).toBeGreaterThan(5)

    for (const proposal of proposals) {
      expect(proposal.wouldChange.hinges.trim()).not.toBe('')
      expect(proposal.wouldChange.otherwise.trim()).not.toBe('')
    }
  })

  /**
   * NOT A GENERALITY. A THING IN THE ESTATE, WHICH IS WHAT MAKES IT ACTIONABLE.
   *
   * "Had the data been better" is a sentence anybody could write under any
   * proposal about anything. What a reader needs is the object to go and look
   * at, so the counterfactual carries the node id of that object and it has to
   * resolve in the chain as at the period the proposal was made — the same
   * grammar the lineage view addresses everything else by.
   */
  test('what it turns on is a thing the estate holds, resolvable at that month', () => {
    for (const proposal of everyProposal(AT)) {
      expect(findLineageNode(proposal.wouldChange.turnsOn, AT), `${proposal.id} turns on ${proposal.wouldChange.turnsOn}`)
        .not.toBeNull()
    }
  })

  test('and it names that thing in the sentence rather than only in the id', () => {
    for (const proposal of everyProposal(AT)) {
      const node = findLineageNode(proposal.wouldChange.turnsOn, AT)!
      expect(`${proposal.wouldChange.hinges} ${proposal.wouldChange.otherwise}`).toContain(node.label)
    }
  })
})

/* ================================================== changing it changes the answer */

describe('changing what a proposal turns on changes the proposal', () => {
  /**
   * The intake's own counterfactual, flipped. A row whose term nobody has
   * agreed comes back as a new term to settle; approve that term — which is a
   * thing a visitor can do two clicks away, in another action — and the same
   * row comes back as a reading to apply, on a different desk, with a different
   * counterfactual under it. That is the property the sentence claims, checked
   * rather than asserted.
   */
  test('approving the term a requirement row turns on changes what is proposed', () => {
    const demand = steeringDemand()
    const before = requirementProposals(demand, AT)

    const onATerm = before.filter((proposal) => proposal.wouldChange.turnsOn.startsWith('term:'))
    expect(onATerm.length).toBeGreaterThan(0)

    const moved = onATerm.filter((proposal) => {
      /* The overlay is how a visitor's own approval reaches every derivation. */
      const overlay: TermOverlay = {
        approvedFrom: { [proposal.wouldChange.turnsOn.slice('term:'.length)]: periods[0]! },
        redefinedFrom: {},
      }
      const after = requirementProposals(demand, AT, overlay).find((candidate) => candidate.id === proposal.id)

      return (
        after !== undefined &&
        after.proposes !== proposal.proposes &&
        after.wouldChange.otherwise !== proposal.wouldChange.otherwise
      )
    })

    expect(moved.length, 'no requirement row changes when the term it turns on is approved').toBeGreaterThan(0)
  })

  /**
   * The lexicon queue's, flipped through the record's own history rather than
   * through an overlay: a term three consumers already read is a wording in use
   * whatever anybody decides, and the same term at a month before any of them
   * asked for it is a wording nothing reads. The proposal is not the same
   * proposal, and the counterfactual is what says why.
   */
  test('a term the estate leans on and the same term before anybody asked are not proposed alike', () => {
    const now = termApprovalProposals(AT)

    /* The record's own months, walked back until one of these proposals reads differently. */
    const moved = now.find((proposal) =>
      periods.some((earlier) => {
        if (periodIndex(earlier) >= periodIndex(AT)) return false
        const then = termApprovalProposals(earlier).find((candidate) => candidate.id === proposal.id)
        return then !== undefined && then.wouldChange.otherwise !== proposal.wouldChange.otherwise
      }),
    )

    expect(moved, 'no term approval proposal turns on anything that moves across the record').toBeDefined()
  })

  /**
   * The month's checks, flipped by letting the same break go on failing. Under
   * a year it is an incident to correct; past a year, correcting it proposes
   * what has already not happened a dozen times — and the honest proposal is to
   * record the decision to live with it. Same rule, same book, different answer.
   */
  test('a break that has failed for a year is not proposed the same way as a new one', () => {
    const pairs = periods.flatMap((period) =>
      openDeviations(period).map((deviation) => ({
        period,
        key: `${deviation.ruleId}:${deviation.entityId}`,
        months: periodIndex(period) - periodIndex(deviation.deviatingSince),
      })),
    )

    const fresh = pairs.find(
      (entry) => entry.months < 12 && pairs.some((other) => other.key === entry.key && other.months >= 12),
    )
    expect(fresh, 'no break in this record is ever read both as an incident and as a state').toBeDefined()

    const aged = pairs.find((entry) => entry.key === fresh!.key && entry.months >= 12)!

    const early = deviationProposals(fresh!.period).find((proposal) => proposal.id.includes(fresh!.key))!
    const late = deviationProposals(aged.period).find((proposal) => proposal.id.includes(aged.key))!

    expect(early.wouldChange.otherwise).not.toBe(late.wouldChange.otherwise)
    expect(early.confidence.level).not.toBe(late.confidence.level)
  })
})
