import {
  decide,
  proposalById,
  termApprovalProposals,
  termsAwaitingApproval,
  type Proposal,
} from './proposals'
import { termById, approvedAsAt, existsAsAt, terms } from './terms'
import { attributes } from './attributes'
import { useCasesForAttribute } from './requirements'

/**
 * One shape for every proposal the environment makes, and three things a
 * person can do with one. These tests pin the parts that would quietly stop
 * being true: that a proposal carries a basis somebody can check rather than
 * an assertion, that its confidence is counted from the estate rather than
 * written down, and that the three actions each record what they have to
 * record — an adjustment that says what changed, a rejection that says why.
 */

const AT_2026 = '2026-06'

function anyProposal(): Proposal {
  const proposal = termApprovalProposals(AT_2026)[0]
  if (proposal === undefined) throw new Error('the estate has no pending term to propose on')
  return proposal
}

describe('the terms awaiting approval', () => {
  test('are the terms requested by the period and not yet approved at it', () => {
    const waiting = termsAwaitingApproval(AT_2026)

    expect(waiting.length).toBeGreaterThan(0)
    expect(waiting).toEqual(
      terms.filter((term) => existsAsAt(term, AT_2026) && !approvedAsAt(term, AT_2026)),
    )
  })

  /**
   * A term first requested in 2025 was not sitting in anybody's queue in 2022;
   * it had not been thought of. The queue is counted as at the period like
   * everything else, or it is a list of today's pending terms wearing a date.
   */
  test('do not include a term nobody had requested yet', () => {
    const early = termsAwaitingApproval('2022-01')

    expect(early.every((term) => existsAsAt(term, '2022-01'))).toBe(true)
    expect(early.some((term) => term.id === 'pd-ifrs9-lifetime')).toBe(false)
    expect(termsAwaitingApproval(AT_2026).some((term) => term.id === 'pd-ifrs9-lifetime')).toBe(true)
  })
})

describe('a term approval proposal', () => {
  test('is one proposal per waiting term, addressable by a stable id', () => {
    const proposals = termApprovalProposals(AT_2026)

    expect(proposals).toHaveLength(termsAwaitingApproval(AT_2026).length)
    expect(proposalById(proposals[0]!.id, AT_2026)).toEqual(proposals[0])
  })

  test('rests on a basis a reader can check against the term itself', () => {
    const term = termById('pd-ifrs9-lifetime')
    const proposal = proposalById('term-approval:pd-ifrs9-lifetime', AT_2026)

    expect(proposal).not.toBeNull()
    expect(proposal!.proposes).toContain(term.name)
    expect(proposal!.basis.map((line) => line.detail).join(' ')).toContain(term.basis)
  })

  /**
   * Confidence is counted, like everything else on a screen here. A term four
   * consumers are already asking for is a different proposition from one
   * nobody has asked for, and the difference has to come out of the estate
   * rather than out of a constant.
   */
  test('is more certain the more of the estate already leans on the term', () => {
    const proposal = proposalById('term-approval:pd-ifrs9-lifetime', AT_2026)!
    const consumers = new Set(
      attributes
        .filter((attribute) => attribute.termId === 'pd-ifrs9-lifetime')
        .flatMap((attribute) => useCasesForAttribute(attribute.id, AT_2026)),
    )

    expect(consumers.size).toBeGreaterThan(0)
    expect(proposal.confidence.level).toBe('high')
    expect(proposal.confidence.because).toContain(String(consumers.size))
  })

  test('says where it is unsure rather than implying it is sure everywhere', () => {
    const proposals = termApprovalProposals(AT_2026)

    expect(proposals.some((proposal) => proposal.openQuestion !== null)).toBe(true)
    expect(proposals.every((proposal) => proposal.openQuestion !== '')).toBe(true)
  })

  test('carries what accepting it would do to the estate', () => {
    expect(proposalById('term-approval:pd-ifrs9-lifetime', AT_2026)!.effect).toEqual({
      kind: 'approve-term',
      termId: 'pd-ifrs9-lifetime',
    })
  })

  test('is not offered for a term that is already approved at the period', () => {
    expect(proposalById('term-approval:days-past-due', AT_2026)).toBeNull()
  })
})

describe('deciding on one', () => {
  test('accepting records the action, the period it was taken in, and the effect', () => {
    const proposal = anyProposal()
    const decision = decide(proposal, 'accept', {}, AT_2026)

    expect(decision).toMatchObject({
      proposalId: proposal.id,
      action: 'accept',
      period: AT_2026,
      effect: proposal.effect,
    })
  })

  test('adjusting captures what was changed', () => {
    const proposal = anyProposal()
    const decision = decide(proposal, 'adjust', { adjustment: 'Measured over the remaining life, not twelve months.' }, AT_2026)

    expect(decision.action).toBe('adjust')
    expect(decision.adjustment).toBe('Measured over the remaining life, not twelve months.')
  })

  /**
   * An adjustment nobody wrote down is a decision the environment cannot
   * account for later — the closing screen would have to say "you changed
   * something" and stop there.
   */
  test('refuses an adjustment that does not say what changed', () => {
    expect(() => decide(anyProposal(), 'adjust', {}, AT_2026)).toThrow(/what changed/i)
    expect(() => decide(anyProposal(), 'adjust', { adjustment: '   ' }, AT_2026)).toThrow(/what changed/i)
  })

  test('rejecting captures why', () => {
    const decision = decide(anyProposal(), 'reject', { reason: 'The population is not the one this report counts.' }, AT_2026)

    expect(decision.action).toBe('reject')
    expect(decision.reason).toBe('The population is not the one this report counts.')
  })

  test('refuses a rejection with no reason', () => {
    expect(() => decide(anyProposal(), 'reject', {}, AT_2026)).toThrow(/why/i)
  })

  /**
   * The record is what the person decided, not what they typed into a field
   * they then abandoned: a reason carried onto an acceptance would show up in
   * the trail as a justification nobody gave.
   */
  test('keeps nothing the action did not call for', () => {
    const decision = decide(anyProposal(), 'accept', { reason: 'left over', adjustment: 'left over' }, AT_2026)

    expect(decision.reason).toBeUndefined()
    expect(decision.adjustment).toBeUndefined()
  })
})
