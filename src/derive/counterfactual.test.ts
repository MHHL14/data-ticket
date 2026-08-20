import { termApprovalProposals } from '../model/proposals'
import type { Proposal } from '../model/proposals'
import { requirementProposals } from './intake'
import { deviationProposals } from './run'
import { openDeviations } from './quality'
import { findLineageNode } from './lineage'
import { agreementAmendmentProposal, goldenSourceProposal } from './sourcing'
import { mappingProposal } from './build'
import { dqCheckProposals } from './dqRequirements'
import { attributes } from '../model/attributes'
import { entities } from '../model/entities'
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

/**
 * Every proposal this environment makes at a period, from every producer.
 *
 * It was three producers and it is more, and the ones that arrived are exactly
 * the ones this file exists for: three of the four Change actions used to come
 * back with rows that reported and nothing to settle, so a cell called
 * *Propose* proposed nothing. Every proposal they make now has to clear the
 * same bar as the lexicon queue's — what it read, where it is unsure, what
 * would have changed its mind, and a fact in the estate that a reader can go
 * and look at.
 *
 * Asked over the whole attribute list rather than a hand-picked few, because a
 * counterfactual that holds for the datum somebody chose as an example and
 * breaks on the two hundred others is a sentence that happens to be true once.
 */
function everyProposal(period: Period, overlay?: TermOverlay): Proposal[] {
  return [
    ...termApprovalProposals(period, overlay),
    ...requirementProposals(steeringDemand(), period, overlay),
    ...deviationProposals(period),
    ...attributes.flatMap((attribute) => {
      const proposal = goldenSourceProposal(attribute.id, period)
      return proposal === null ? [] : [proposal]
    }),
    ...attributes.flatMap((attribute) =>
      entities.flatMap((entity) => {
        const proposal = agreementAmendmentProposal(attribute.id, entity.id, period, period)
        return proposal === null ? [] : [proposal]
      }),
    ),
    ...attributes.flatMap((attribute) => {
      const proposal = mappingProposal(attribute.id, period)
      return proposal === null ? [] : [proposal]
    }),
    ...attributes.flatMap((attribute) => dqCheckProposals(attribute.id, period, overlay)),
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

  /**
   * The sourcing proposal's, flipped through the registration it names.
   *
   * A contested datum is proposed on precedence — one register has been the
   * record for it since before the other existed — and the counterfactual says
   * so and points at the later registration. So the same datum read at a month
   * before that registration arrived must not be proposed the same way: there
   * is one claimant, no contest, and nothing to settle. Where that is not true,
   * the sentence about precedence was decoration and the answer never turned on
   * the registration at all.
   */
  test('a contested datum read before the second claimant was registered is not proposed alike', () => {
    const contested = attributes
      .map((attribute) => goldenSourceProposal(attribute.id, AT))
      .filter((proposal): proposal is Proposal => proposal !== null)
      .filter((proposal) => proposal.effect.kind === 'settle-source' && proposal.effect.sourceId !== null)

    expect(contested.length, 'no datum in this record is contested as at the close').toBeGreaterThan(0)

    for (const proposal of contested) {
      const attributeId = proposal.effect.kind === 'settle-source' ? proposal.effect.attributeId : ''

      /* The record's own months, walked back until the challenger has not arrived. */
      const changed = periods.some((earlier) => {
        if (periodIndex(earlier) >= periodIndex(AT)) return false
        const then = goldenSourceProposal(attributeId, earlier)
        return then === null || then.wouldChange.otherwise !== proposal.wouldChange.otherwise
      })

      expect(changed, `${proposal.id} proposes the same thing in every month of the record`).toBe(true)
    }
  })

  /**
   * And the amendment's, flipped through the artefacts themselves. An agreement
   * that already names the datum in scope, whose feed carries it and whose
   * authorised source list names the register it comes from, has nothing to
   * amend — which is what the counterfactual claims would have happened, so it
   * has to be a state the record actually reaches.
   */
  test('an agreement that already provides for the datum proposes no amendment', () => {
    const provided = attributes.flatMap((attribute) =>
      entities.flatMap((entity) =>
        agreementAmendmentProposal(attribute.id, entity.id, AT, AT) === null ? [{ attribute, entity }] : [],
      ),
    )
    const amended = attributes.flatMap((attribute) =>
      entities.flatMap((entity) => {
        const proposal = agreementAmendmentProposal(attribute.id, entity.id, AT, AT)
        return proposal === null ? [] : [proposal]
      }),
    )

    expect(provided.length, 'every agreement in this record needs amending for every datum').toBeGreaterThan(0)
    expect(amended.length, 'no agreement in this record needs amending for anything').toBeGreaterThan(0)
  })

  /**
   * The mapping's, flipped through the chain it turns on.
   *
   * A datum nothing publishes is proposed into the product the register of
   * record for it already feeds, and the counterfactual says that had the
   * register fed nothing, a product would have had to be stood up instead. The
   * record reaches that state on its own: the lending register fed nothing that
   * ran in the first months of this record, so the same datum read there must
   * not come back proposed into a chain that did not exist yet.
   */
  test('a datum whose register fed nothing yet is not proposed into a chain that did not exist', () => {
    const landings = attributes
      .map((attribute) => mappingProposal(attribute.id, AT))
      .filter((proposal): proposal is Proposal => proposal !== null)
      .filter((proposal) => proposal.wouldChange.turnsOn.startsWith('source:'))

    expect(landings.length, 'no datum in this record is waiting to be mapped').toBeGreaterThan(0)

    const moved = landings.filter((proposal) => {
      const attributeId = proposal.effect.kind === 'settle-mapping' ? proposal.effect.attributeId : ''
      return periods.some((earlier) => {
        if (periodIndex(earlier) >= periodIndex(AT)) return false
        const then = mappingProposal(attributeId, earlier)
        return then === null || then.proposes !== proposal.proposes
      })
    })

    expect(moved.length, 'no mapping proposal turns on a chain that arrives inside the record').toBeGreaterThan(0)
  })

  /**
   * The drafted check's, flipped by the visitor themselves.
   *
   * A validity check written against a wording the bank has agreed is a
   * control; the same check against a wording still in the approval queue is a
   * placeholder that will have to be rewritten if the definition moves. The
   * counterfactual says exactly that and says approving it is two clicks away —
   * so approving it has to change the proposal, or the sentence was an
   * invitation to do something that makes no difference.
   */
  test('approving the wording a drafted check turns on changes what is proposed', () => {
    const onATerm = attributes
      .flatMap((attribute) => dqCheckProposals(attribute.id, AT))
      .filter((proposal) => proposal.wouldChange.turnsOn.startsWith('term:'))

    expect(onATerm.length, 'no drafted check turns on a lexicon term').toBeGreaterThan(0)

    const moved = onATerm.filter((proposal) => {
      const termId = proposal.wouldChange.turnsOn.slice('term:'.length)
      const overlay: TermOverlay = { approvedFrom: { [termId]: periods[0]! }, redefinedFrom: {} }
      const attributeId = proposal.effect.kind === 'settle-check' ? proposal.effect.attributeId : ''
      const after = dqCheckProposals(attributeId, AT, overlay).find((candidate) => candidate.id === proposal.id)

      return (
        after !== undefined &&
        after.confidence.level !== proposal.confidence.level &&
        after.wouldChange.otherwise !== proposal.wouldChange.otherwise
      )
    })

    expect(moved.length, 'no drafted check changes when the term it turns on is approved').toBeGreaterThan(0)
  })
})
