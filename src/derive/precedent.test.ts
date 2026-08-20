import { estateWith } from './withSession'
import { EMPTY_SESSION, readSession, serialiseSession, withDecision, withDemand, type Session } from '../model/session'
import { decide, termApprovalProposals } from '../model/proposals'
import { CURRENT_PERIOD, periodIndex, periods } from '../model/periods'
import type { RaisedDemand } from '../model/demand'

/**
 * THE DECISION RECORD AS THE THING THAT COMPOUNDS.
 *
 * Today a decision is applied and forgotten, and the cost of that is not
 * bookkeeping — it is that every approval starts from nothing. Somebody has to
 * work out afresh what the bank has done before with a question of this shape,
 * and *that* is the part which takes weeks. A proposal that can cite comparable
 * earlier decisions turns approving from an investigation into a decision, and
 * the return is cumulative rather than linear: each decision makes the next one
 * cheaper. It is a stronger argument than saved headcount and it can be made
 * without naming a euro.
 *
 * Three things are pinned here, and the second is the one that keeps this
 * honest. A decision taken in one action has to be citable in another, or the
 * record is fifteen private notebooks. A first-ever decision has to say plainly
 * that there is no precedent rather than reach for the nearest thing that looks
 * like one — an environment that invents precedent is worse than one that has
 * none, because the invented one gets cited. And it has to survive the file: a
 * precedent that lives only in this tab is not a record, it is a session.
 */

const AT = CURRENT_PERIOD

function demand(): RaisedDemand {
  return {
    id: 'user-1',
    name: 'Internal credit risk MI — concentration and early warning',
    kind: 'internal',
    cadence: 'Monthly',
    granularity: 'Portfolio',
    purpose: 'Steering the book against the concentration limits, monthly.',
    wording: 'A monthly view of default status and collateral value across the book, with days past due behind it.',
    basis: [
      { kind: 'policy', id: 'credit-risk-definitions-policy', articleId: 'credit-risk-definitions-policy:cl-5-1' },
    ],
    inheritsFrom: null,
    scope: { entityIds: ['mainbank'], portfolioIds: ['commercial-real-estate'], fromPeriod: '2026-01' },
    imported: null,
    added: ['protection-type'],
    raisedAt: AT,
  }
}

/**
 * A term settled in the approval queue — the Run action of the requirements
 * block — and nothing else in the session.
 */
function afterApprovingATerm(): Session {
  const proposal = termApprovalProposals(AT)[0]!
  return withDecision(EMPTY_SESSION, decide(proposal, 'accept', {}, AT))
}

describe('a decision becomes the precedent for the next one', () => {
  test('with nothing decided, a proposal says plainly that it has no precedent', () => {
    const estate = estateWith(EMPTY_SESSION)
    const proposal = estate.termApprovalProposals(AT)[0]!

    expect(estate.precedentsFor(proposal, AT)).toEqual([])
  })

  /**
   * THE CROSS-ACTION CITATION, WHICH IS THE WHOLE CLAIM.
   *
   * Settle a term in the approval queue, then state a reporting demand in the
   * Change action of the same block. The row whose term nobody has agreed asks
   * the same question the approval answered — *what does this datum mean* — so
   * the earlier decision is on the table when the later one is taken. Two
   * different actions, one record.
   */
  test('a decision taken in one action is cited in a later one, in another action', () => {
    const session = withDemand(afterApprovingATerm(), demand())
    const estate = estateWith(session)

    const rows = estate.requirementProposals('user-1', AT)
    const aboutAMeaning = rows.filter((proposal) => estate.precedentsFor(proposal, AT).length > 0)

    expect(aboutAMeaning.length).toBeGreaterThan(0)

    const cited = estate.precedentsFor(aboutAMeaning[0]!, AT)[0]!
    const settled = session.decisions[0]!

    expect(cited.proposalId).toBe(settled.proposalId)
    expect(cited.action).toBe('accept')
    expect(cited.proposed.trim()).not.toBe('')
    expect(cited.desk.trim()).not.toBe('')
    expect(cited.period).toBe(AT)
  })

  /** A proposal never cites the decision taken on itself. That is a mirror, not a precedent. */
  test('it does not cite the decision taken on itself', () => {
    const estate = estateWith(afterApprovingATerm())

    /*
      Resolved the way the screen showing a decision resolves it — as it stood
      when it was settled, rather than as the queue stands now, which is one
      shorter.
    */
    const settled = estate.decidedProposals(AT)[0]!
    expect(estate.precedentsFor(settled.proposal, AT)).toEqual([])
  })

  /**
   * As at the period, like everything else here. A decision taken in June 2026
   * was not standing behind anything in March 2023, and a record that cited it
   * there would be dating the bank's own reasoning wrongly.
   */
  test('a decision does not stand behind a proposal read at a month before it was taken', () => {
    const estate = estateWith(afterApprovingATerm())
    const earlier = periods.find((period) => periodIndex(period) < periodIndex(AT))!

    for (const proposal of estate.termApprovalProposals(earlier)) {
      expect(estate.precedentsFor(proposal, earlier)).toEqual([])
    }
  })

  /**
   * The file is what makes it a record rather than a tab. A precedent that did
   * not survive an export and an import would be one nobody could hand to a
   * colleague — which is the only way any of this compounds beyond one
   * afternoon.
   */
  test('precedent survives an export and an import', () => {
    const session = withDemand(afterApprovingATerm(), demand())
    const before = estateWith(session)

    const read = readSession(serialiseSession(session))
    expect(read.ok).toBe(true)

    const after = estateWith(read.ok ? read.session : EMPTY_SESSION)

    const proposal = before.requirementProposals('user-1', AT).find(
      (candidate) => before.precedentsFor(candidate, AT).length > 0,
    )!

    expect(after.precedentsFor(proposal, AT)).toEqual(before.precedentsFor(proposal, AT))
    expect(after.precedentsFor(proposal, AT).length).toBeGreaterThan(0)
  })

  /**
   * WHAT WAS DECIDED, BY WHOM, ON WHAT GROUNDS — AND WHERE THE GROUNDS ARE
   * MISSING, THAT.
   *
   * An acceptance with nothing typed against it has no stated grounds, and the
   * citation says so rather than filling the gap with the proposal's own
   * reasoning. A record that dresses "somebody clicked accept" as "decided on
   * these grounds" is a record that will be cited for something it never said.
   */
  test('a rejection carries the reason it was given, and a bare acceptance says there was none', () => {
    const queue = termApprovalProposals(AT)
    const session = withDecision(
      withDecision(EMPTY_SESSION, decide(queue[0]!, 'accept', {}, AT)),
      decide(queue[1]!, 'reject', { reason: 'Credits may already hold this concept under another name.' }, AT),
    )

    const estate = estateWith(session)
    const precedents = estate.precedentsFor(queue[2]!, AT)

    expect(precedents).toHaveLength(2)
    expect(precedents.map((entry) => entry.grounds)).toContain(
      'Credits may already hold this concept under another name.',
    )
    expect(precedents.some((entry) => entry.action === 'accept' && entry.grounds.includes('nothing recorded'))).toBe(
      true,
    )
  })
})
