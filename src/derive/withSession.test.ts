import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { estateWith, overlayOf } from './withSession'
import {
  EMPTY_SESSION,
  parseSession,
  withAssumedCoverage,
  withDecision,
  withDemand,
  withoutAssumptions,
} from '../model/session'
import { entities, entityById } from '../model/entities'
import { attributes } from '../model/attributes'
import { decide, proposalById, termsAwaitingApproval } from '../model/proposals'
import { requirementId } from './intake'
import type { RaisedDemand } from '../model/demand'
import { useCases } from '../model/useCases'
import { blockCount, requirementTotal, termTotalAsAt } from './counts'
import { availabilityFor } from './availability'
import { approvedAsAt, definitionAt, termById, terms } from '../model/terms'

/**
 * THE ESTATE AS THE VISITOR HAS LEFT IT.
 *
 * The hard part of a session was never storing what somebody decided — it is
 * that everything counted has to count it. Approve a term and the approval
 * queue is one shorter, the lexicon in force is one longer, and the seven
 * degree answer for the attribute carrying it stops saying "nobody has agreed
 * what this means". If any one of those does not move, the decision was a
 * button that lit up.
 *
 * These tests pin both halves: that a decision reaches every figure that
 * depends on it, and that the record underneath is untouched by it.
 */

const AT_2026 = '2026-06'
const TERM = 'pd-ifrs9-lifetime'
const PROPOSAL = proposalById(`term-approval:${TERM}`, AT_2026)!

function accepted(period = AT_2026) {
  return withDecision(EMPTY_SESSION, decide(PROPOSAL, 'accept', {}, period))
}

describe('an estate with nothing decided', () => {
  test('answers exactly what the counted functions answer', () => {
    const estate = estateWith(EMPTY_SESSION)

    expect(estate.termTotalAsAt(AT_2026)).toBe(termTotalAsAt(AT_2026))
    expect(estate.availabilityFor(TERM, AT_2026)).toBe(availabilityFor(TERM, AT_2026))
    expect(estate.termsAwaitingApproval(AT_2026)).toEqual(termsAwaitingApproval(AT_2026))
    expect(estate.approvedAsAt(termById(TERM), AT_2026)).toBe(false)
  })

  test('carries an overlay that names nothing', () => {
    expect(overlayOf(EMPTY_SESSION)).toEqual({ approvedFrom: {}, redefinedFrom: {} })
  })
})

describe('one accepted proposal', () => {
  test('takes the term out of the approval queue', () => {
    const before = termsAwaitingApproval(AT_2026).length
    const estate = estateWith(accepted())

    expect(estate.termsAwaitingApproval(AT_2026)).toHaveLength(before - 1)
    expect(estate.termApprovalProposals(AT_2026).some((candidate) => candidate.id === PROPOSAL.id)).toBe(false)
    expect(estate.proposalById(PROPOSAL.id, AT_2026)).toBeNull()
  })

  test('adds it to the lexicon in force at the period', () => {
    expect(estateWith(accepted()).termTotalAsAt(AT_2026)).toBe(termTotalAsAt(AT_2026) + 1)
  })

  /**
   * The availability answer is the one that matters, because it is the answer
   * the whole environment is built to give quickly. It read "have the data,
   * not the concept" only because nobody had agreed the concept; once somebody
   * has, the question becomes a coverage question and the degree says so.
   */
  test('changes the seven-degree answer for the attribute carrying it', () => {
    expect(availabilityFor(TERM, AT_2026)).toBe('data-without-concept')

    const estate = estateWith(accepted())
    expect(estate.availabilityFor(TERM, AT_2026)).not.toBe('data-without-concept')
    expect(estate.availabilityBasis(TERM, AT_2026).reason).not.toBe('awaiting-approval')
  })

  /**
   * A decision taken in June 2026 was not taken in March 2023. Applied
   * backwards through the record it would make the period switch — the control
   * this environment is most often asked to demonstrate — say something untrue
   * about every month before the decision.
   */
  test('holds from the period it was taken in, and not before', () => {
    const estate = estateWith(accepted('2025-06'))

    expect(estate.approvedAsAt(termById(TERM), '2026-06')).toBe(true)
    expect(estate.approvedAsAt(termById(TERM), '2025-01')).toBe(false)
    expect(estate.termTotalAsAt('2025-01')).toBe(termTotalAsAt('2025-01'))
  })

  test('leaves the record itself exactly as it shipped', () => {
    const before = JSON.stringify(terms)
    const estate = estateWith(accepted())
    estate.termTotalAsAt(AT_2026)
    estate.availabilityFor(TERM, AT_2026)

    expect(JSON.stringify(terms)).toBe(before)
    expect(termTotalAsAt(AT_2026)).toBe(estate.termTotalAsAt(AT_2026) - 1)
    expect(approvedAsAt(termById(TERM), AT_2026)).toBe(false)
    expect(availabilityFor(TERM, AT_2026)).toBe('data-without-concept')
  })
})

describe('an adjusted proposal', () => {
  const adjusted = withDecision(
    EMPTY_SESSION,
    decide(PROPOSAL, 'adjust', { adjustment: 'Over the remaining life only, excluding the drawn commitment.' }, AT_2026),
  )

  test('settles the term on the wording the visitor gave it', () => {
    const estate = estateWith(adjusted)

    expect(estate.approvedAsAt(termById(TERM), AT_2026)).toBe(true)
    expect(estate.definitionAt(termById(TERM), AT_2026)).toBe(
      'Over the remaining life only, excluding the drawn commitment.',
    )
    expect(definitionAt(termById(TERM), AT_2026)).not.toBe(
      'Over the remaining life only, excluding the drawn commitment.',
    )
  })
})

/**
 * Rejecting is a decision, and what it decides is that nothing changes. An
 * environment that moved a figure on a rejection would be reading it as a
 * different kind of yes.
 */
describe('a rejected proposal', () => {
  const rejected = withDecision(
    EMPTY_SESSION,
    decide(PROPOSAL, 'reject', { reason: 'The population is not the one this report counts.' }, AT_2026),
  )

  test('leaves every figure where it was, and stays in the queue', () => {
    const estate = estateWith(rejected)

    expect(estate.termTotalAsAt(AT_2026)).toBe(termTotalAsAt(AT_2026))
    expect(estate.availabilityFor(TERM, AT_2026)).toBe(availabilityFor(TERM, AT_2026))
    expect(estate.termsAwaitingApproval(AT_2026)).toHaveLength(termsAwaitingApproval(AT_2026).length)
  })

  test('is still recorded, so the visitor can be told what they decided', () => {
    expect(estateWith(rejected).decisionFor(PROPOSAL.id)?.reason).toBe(
      'The population is not the one this report counts.',
    )
  })
})

describe('resetting', () => {
  test('returns every figure to its starting value', () => {
    const decided = estateWith(accepted())
    expect(decided.termTotalAsAt(AT_2026)).not.toBe(termTotalAsAt(AT_2026))

    const reset = estateWith(EMPTY_SESSION)
    expect(reset.termTotalAsAt(AT_2026)).toBe(termTotalAsAt(AT_2026))
    expect(reset.availabilityFor(TERM, AT_2026)).toBe(availabilityFor(TERM, AT_2026))
    expect(reset.termsAwaitingApproval(AT_2026)).toEqual(termsAwaitingApproval(AT_2026))
    expect(reset.decisionFor(PROPOSAL.id)).toBeNull()
  })

  test('a stored session that cannot be read leaves the estate as it shipped', () => {
    const estate = estateWith(parseSession('{"version":1,"decisions":["nonsense"],"requests":[]}'))
    expect(estate.termTotalAsAt(AT_2026)).toBe(termTotalAsAt(AT_2026))
  })
})

/**
 * A USE CASE A VISITOR RAISED IS A USE CASE.
 *
 * This is the acceptance test of the whole Change trigger, and it is not about
 * a screen: an eleventh consumer that the counted layer does not count is a
 * consumer in name only, and every figure it is absent from is a figure that
 * disagrees with the list it is missing from. So the session layer answers the
 * same questions about it that it answers about the ten that shipped, and the
 * decisions the visitor took on its rows move exactly the figures a
 * requirement moves.
 */
describe('a use case the visitor raised', () => {
  const DEMAND: RaisedDemand = {
    id: 'user-1',
    name: 'Internal credit risk MI — concentration and early warning',
    kind: 'internal',
    cadence: 'Monthly',
    granularity: 'Portfolio',
    purpose: 'Steering the book against the concentration limits.',
    wording: 'A monthly view of default status and collateral value, with days past due behind it.',
    basis: [{ kind: 'policy', id: 'credit-risk-definitions-policy', articleId: 'credit-risk-definitions-policy:cl-5-1' }],
    inheritsFrom: null,
    scope: { entityIds: ['mainbank'], portfolioIds: ['commercial-real-estate'], fromPeriod: '2026-01' },
    imported: null,
    added: [],
    raisedAt: AT_2026,
  }

  const raised = withDemand(EMPTY_SESSION, DEMAND)

  /** The same session with one derived row taken into the demand. */
  function taking(attributeId: string) {
    const proposal = estateWith(raised).requirementProposalById(requirementId(DEMAND.id, attributeId), AT_2026)!
    return withDecision(raised, decide(proposal, 'accept', {}, AT_2026))
  }

  test('appears in the consumer list beside the ten that shipped', () => {
    const consumers = estateWith(raised).consumers(AT_2026)

    expect(consumers).toHaveLength(useCases.length + 1)
    expect(consumers.find((useCase) => useCase.id === DEMAND.id)?.userCreated).toBe(true)
    expect(estateWith(raised).useCaseById(DEMAND.id, AT_2026).name).toBe(DEMAND.name)
  })

  test('is not in the list before it is raised, and is gone again after a reset', () => {
    expect(estateWith(EMPTY_SESSION).consumers(AT_2026)).toHaveLength(useCases.length)
    expect(estateWith(EMPTY_SESSION).demandById(DEMAND.id)).toBeNull()
  })

  /**
   * The figure the requirements screen leads with. A consumer whose rows did
   * not move it would be a consumer the estate's own headline does not know
   * about.
   */
  test('moves the requirement total the moment a row is taken', () => {
    const before = estateWith(raised).requirementTotal(AT_2026)
    expect(before).toBe(requirementTotal(AT_2026))

    expect(estateWith(taking('default-status')).requirementTotal(AT_2026)).toBe(before + 1)
  })

  /**
   * And the shared-attribute analysis, which is the estate's own argument:
   * the same datum asked for again by somebody who could not see that anybody
   * else had asked for it.
   */
  test('joins the reports already asking for the datum it took', () => {
    expect(estateWith(raised).useCasesForAttribute('default-status', AT_2026)).not.toContain(DEMAND.id)

    const after = estateWith(taking('default-status'))
    expect(after.useCasesForAttribute('default-status', AT_2026)).toContain(DEMAND.id)
    expect(after.requirementsForUseCase(DEMAND.id, AT_2026)).toHaveLength(1)
    expect(after.consumers(AT_2026).find((useCase) => useCase.id === DEMAND.id)?.requirementCount).toBe(1)
  })

  /**
   * THE FIRST NUMBER A VISITOR SEES, AND THE ONE THAT CAUGHT THIS OUT.
   *
   * The nav figure beside the requirements block read the register alone while
   * the intake, two inches to the right of it, counted the visitor's own rows —
   * so the two disagreed by exactly the number of decisions the person had just
   * taken. Only that block moves: raising a report adds demand, and it onboards
   * no entity, stands up no product and writes no rule.
   */
  test('moves the nav figure of the block it adds to, and no other', () => {
    const after = estateWith(taking('default-status'))

    expect(after.blockCount('requirements', AT_2026)).toBe(after.requirementTotal(AT_2026))
    expect(after.blockCount('requirements', AT_2026)).toBe(blockCount('requirements', AT_2026)! + 1)
    for (const other of ['sourcing', 'integration', 'quality'] as const) {
      expect(after.blockCount(other, AT_2026)).toBe(blockCount(other, AT_2026))
    }
  })

  test('answers the seven degrees over its own demand, like any other consumer', () => {
    const counts = estateWith(taking('default-status')).portfolioAvailability(DEMAND.id, AT_2026)
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(1)
  })

  /** A rejected row is not taken. Reading a rejection as a quieter yes would make the three actions two. */
  test('leaves a rejected row out of the report', () => {
    const proposal = estateWith(raised).requirementProposalById(requirementId(DEMAND.id, 'default-status'), AT_2026)!
    const rejected = withDecision(raised, decide(proposal, 'reject', { reason: 'Not this population.' }, AT_2026))

    expect(estateWith(rejected).takenFor(DEMAND.id)).toEqual([])
    expect(estateWith(rejected).requirementTotal(AT_2026)).toBe(requirementTotal(AT_2026))
  })

  test('leaves the record itself exactly as it shipped', () => {
    const before = JSON.stringify(useCases)
    estateWith(taking('default-status')).requirementTotal(AT_2026)

    expect(JSON.stringify(useCases)).toBe(before)
    expect(requirementTotal(AT_2026)).toBe(estateWith(taking('default-status')).requirementTotal(AT_2026) - 1)
  })

  /**
   * THE MOMENT THE PATH EXISTS FOR.
   *
   * Taking default status under the internal steering clause creates a reading
   * the bank does not already hold, and the environment says which one it is
   * and who stops reconciling because of it — through the same derivation the
   * rest of the estate's conflicts are counted with.
   */
  test('reports the conflict its own demand creates, dated', () => {
    const conflicts = estateWith(taking('default-status')).demandConflicts(DEMAND.id, AT_2026)

    expect(conflicts).toHaveLength(1)
    expect(conflicts[0]!.ordinal).toBe(4)
    expect(conflicts[0]!.since).toBe('2026-01')
    expect(conflicts[0]!.breaks.length).toBeGreaterThan(2)
  })

  test('puts every approval on a named desk and leaves it there', () => {
    const approvals = estateWith(taking('default-status')).demandApprovals(DEMAND.id, AT_2026)

    expect(approvals.length).toBeGreaterThan(0)
    expect(approvals.every((approval) => approval.status === 'requested')).toBe(true)
    expect(approvals.every((approval) => approval.waitingOn !== '')).toBe(true)
  })

  test('survives a round trip through storage', () => {
    const read = parseSession(JSON.stringify(taking('default-status')))
    expect(estateWith(read).demandById(DEMAND.id)?.name).toBe(DEMAND.name)
    expect(estateWith(read).takenFor(DEMAND.id)).toEqual(['default-status'])
  })
})

/**
 * THE NAV FIGURE AND THE LIST BEHIND IT, WHICH THE BROWSER CAUGHT OUT.
 *
 * The queue on the Change screen is one queue, whichever door the work came
 * through — a search raised out of Explore, an approval raised out of the
 * intake, a break sent back to be corrected out of Run. The figure beside
 * Change in the nav counted only the first two, so a visitor who corrected a
 * deviation saw a list of three under a figure that said two. That is the nav
 * disagreeing with the screen behind it, which is the single contradiction this
 * environment cannot survive, and it is exactly the shape it always takes:
 * something composed in one place and counted in another.
 */
describe('what waits on somebody', () => {
  const DEVIATION = estateWith(EMPTY_SESSION).deviationProposals(AT_2026)[0]!

  const corrected = withDecision(EMPTY_SESSION, decide(DEVIATION, 'accept', {}, AT_2026))

  test('the figure beside Change counts exactly the queue its screen lists', () => {
    for (const session of [EMPTY_SESSION, accepted(), corrected]) {
      const estate = estateWith(session)
      expect(estate.wayInCount('change', AT_2026)).toBe(estate.waitingOn(AT_2026).length)
    }
  })

  test('a break sent back to be corrected lands on a named desk', () => {
    const waiting = estateWith(corrected).waitingOn(AT_2026)

    expect(waiting).toHaveLength(1)
    expect(waiting[0]!.waitingOn).not.toBe('')
    expect(waiting[0]!.status).toBe('requested')
  })

  /**
   * And accepting it with a reason does not, because that is the one of the
   * three actions the person taking it settles. A queue that grew by one for
   * every decision would be saying that deciding never resolves anything.
   */
  test('a break accepted with a reason lands on nobody’s desk', () => {
    const session = withDecision(EMPTY_SESSION, decide(DEVIATION, 'reject', { reason: 'The book is right.' }, AT_2026))

    expect(estateWith(session).waitingOn(AT_2026)).toEqual([])
    expect(estateWith(session).undecidedDeviations(AT_2026)).toHaveLength(
      estateWith(EMPTY_SESSION).undecidedDeviations(AT_2026).length - 1,
    )
  })
})

/**
 * THE ONE THAT KEEPS THE OTHERS TRUE.
 *
 * Every test above proves the session layer moves a figure. None of them
 * proves a *screen* reads it. If one view imports a counted function directly,
 * one figure on one screen will not move when a decision lands — and a
 * visitor who catches two screens disagreeing about the same number has no
 * reason to believe either of them.
 *
 * So the rule is absolute and mechanical rather than remembered: nothing under
 * `views/`, `ui/` or `App.tsx` imports a value from `derive/` except through
 * this file, and nothing imports the two term readers a decision can change.
 * Types are exempt — a type is erased before anything renders and cannot put a
 * figure on a screen.
 */
describe('every screen reads the session layer', () => {
  const ROOT = join(process.cwd(), 'src')

  function sourceFiles(): string[] {
    const found = [join(ROOT, 'App.tsx')]

    for (const directory of ['views', 'ui']) {
      for (const name of readdirSync(join(ROOT, directory), { recursive: true, encoding: 'utf8' })) {
        if (!/\.tsx?$/.test(name) || /\.test\.tsx?$/.test(name)) continue
        found.push(join(ROOT, directory, name))
      }
    }

    return found
  }

  /** Every import statement in the file: whether it is type-only, and where from. */
  function imports(source: string): { typeOnly: boolean; from: string; specifiers: string }[] {
    return [...source.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s+from\s+'([^']+)'/gs)].map((match) => ({
      typeOnly: match[1] !== undefined,
      specifiers: match[2]!,
      from: match[3]!,
    }))
  }

  test('no screen imports a counted function except through withSession', () => {
    const offenders: string[] = []

    for (const file of sourceFiles()) {
      for (const line of imports(readFileSync(file, 'utf8'))) {
        if (!line.from.includes('derive/') || line.typeOnly) continue
        if (line.from.endsWith('derive/withSession')) continue
        offenders.push(`${file.replace(ROOT, '')} reads ${line.from}`)
      }
    }

    expect(offenders).toEqual([])
  })

  test('no screen reads a term past the decisions taken on it', () => {
    const guarded = ['approvedAsAt', 'definitionAt', 'termsAwaitingApproval', 'termApprovalProposals', 'proposalById']
    const offenders: string[] = []

    for (const file of sourceFiles()) {
      for (const line of imports(readFileSync(file, 'utf8'))) {
        if (line.typeOnly) continue
        if (!/model\/(terms|proposals)$/.test(line.from)) continue

        for (const name of guarded) {
          if (new RegExp(`(^|[\\s,{])${name}\\s*(,|$|\\s)`).test(line.specifiers)) {
            offenders.push(`${file.replace(ROOT, '')} reads ${name} from ${line.from}`)
          }
        }
      }
    }

    expect(offenders).toEqual([])
  })
})

/**
 * AN OBJECTION TURNED INTO A CONTRIBUTION.
 *
 * Somebody in the room says the coverage figure for an entity is wrong. The
 * valuable version of that conversation is not the one where they are told the
 * figure is an assumption; it is the one where they set it to what they
 * believe and watch the environment recount in front of them.
 *
 * So these pin the three things that make it worth having: that an adjustment
 * reaches every figure counted from it, that it shows itself *as* an
 * adjustment rather than silently replacing the record, and that reset puts it
 * back. An adjustment that only moved the screen it was made on would be a
 * slider, not a contribution.
 */
describe('an assumption the visitor adjusted', () => {
  /** The entity with the deepest history, so every period has something to move. */
  const ENTITY = 'mainbank'
  const RECORD = entityById(ENTITY).targetCoverage

  function believing(coverage: number) {
    return estateWith(withAssumedCoverage(EMPTY_SESSION, ENTITY, coverage))
  }

  test('moves the coverage row for the entity it was set on', () => {
    const before = estateWith(EMPTY_SESSION).coverageForAttribute('days-past-due', AT_2026)
    const after = believing(RECORD / 2).coverageForAttribute('days-past-due', AT_2026)

    const was = before.find((row) => row.entityId === ENTITY)!
    const now = after.find((row) => row.entityId === ENTITY)!

    expect(now.fraction).toBeLessThan(was.fraction)
    expect(now.fraction).toBeCloseTo(was.fraction / 2, 6)
  })

  /**
   * The shape of the history is not the level of it. The record's series
   * carries an onboarding ramp, symmetric noise and ten late deliveries, and
   * every one of those is a finding somewhere else in this environment.
   * Overwriting the series with a flat number would silently repair all of
   * them, and the reader who moved one figure would find three screens away
   * that an entity had stopped being late.
   */
  test('moves the level and leaves the other entities exactly where they were', () => {
    const before = estateWith(EMPTY_SESSION).coverageForAttribute('days-past-due', AT_2026)
    const after = believing(RECORD / 2).coverageForAttribute('days-past-due', AT_2026)

    for (const was of before.filter((row) => row.entityId !== ENTITY)) {
      const now = after.find((row) => row.entityId === was.entityId)!
      expect(now.fraction).toBe(was.fraction)
    }
  })

  test('reaches the figure counted above the rows', () => {
    const before = estateWith(EMPTY_SESSION).overallCoverage('days-past-due', AT_2026)
    const after = believing(RECORD / 2).overallCoverage('days-past-due', AT_2026)
    expect(after).toBeLessThan(before)
  })

  /**
   * The whole point. A coverage figure decides a seven-degree answer, and a
   * seven-degree answer decides a portfolio picture — so an adjustment that
   * stopped at the coverage table would have moved the evidence and left the
   * conclusion standing.
   */
  test('reaches the seven-degree answer and the portfolio picture resting on it', () => {
    const before = estateWith(EMPTY_SESSION)
    const after = believing(0)

    /*
      Asked of the whole attribute set rather than a hand-picked few. Most
      degrees do not move, and that is correct — an attribute already answering
      *partially* cannot fall further on one entity's figure alone — so naming
      three would have pinned whichever three happened to sit on a boundary.
      What the claim is about is that the answer layer reads the adjustment at
      all.
    */
    const moved = attributes.filter(
      (attribute) => after.availabilityFor(attribute.id, AT_2026) !== before.availabilityFor(attribute.id, AT_2026),
    )
    expect(moved.length).toBeGreaterThan(0)

    /* And the picture the room is actually looking at when somebody objects. */
    expect(after.portfolioAvailability('anacredit', AT_2026)).not.toEqual(
      before.portfolioAvailability('anacredit', AT_2026),
    )
  })

  /**
   * A number that came from a person. An entity that signed for a third of its
   * book set to nine tenths has tripled every month of its history, and a cell
   * reading 214% would be this environment's arithmetic visibly failing on the
   * one screen arguing that it holds.
   */
  test('cannot be pushed above a whole book', () => {
    const rows = estateWith(withAssumedCoverage(EMPTY_SESSION, 'clearing', 1)).coverageForAttribute(
      'days-past-due',
      AT_2026,
    )

    for (const row of rows) expect(row.fraction).toBeLessThanOrEqual(1)
  })

  /**
   * VISIBLE AS AN ADJUSTMENT, NOT AS A NEW RECORD.
   *
   * A control that silently replaced 98% with 60% would have turned a labelled
   * assumption into an unannounced one, which is the exact failure the three
   * provenance tiers exist to prevent.
   */
  test('reports itself beside what the record says, per entity', () => {
    const assumptions = believing(0.6).assumptions()

    expect(assumptions).toHaveLength(entities.length)
    for (const assumption of assumptions) {
      expect(assumption.record).toBe(entityById(assumption.entityId).targetCoverage)
      expect(assumption.entityName).toBe(entityById(assumption.entityId).name)
    }

    const adjusted = assumptions.find((assumption) => assumption.entityId === ENTITY)!
    expect(adjusted).toEqual({ entityId: ENTITY, entityName: 'Mainbank', record: RECORD, inForce: 0.6, adjusted: true })
  })

  /**
   * Three fields rather than two: "adjusted to the same number" and "never
   * touched" are different statements about the visitor, and only the second
   * may quietly follow the record if the record ever moves.
   */
  test('an untouched assumption says so, and is in force at the record’s own figure', () => {
    for (const assumption of estateWith(EMPTY_SESSION).assumptions()) {
      expect(assumption.adjusted).toBe(false)
      expect(assumption.inForce).toBe(assumption.record)
    }

    const agreed = estateWith(withAssumedCoverage(EMPTY_SESSION, ENTITY, RECORD)).assumptions()
    expect(agreed.find((assumption) => assumption.entityId === ENTITY)!.adjusted).toBe(true)
  })

  test('reset puts every figure back where the record had it', () => {
    const record = estateWith(EMPTY_SESSION)
    const adjusted = withAssumedCoverage(EMPTY_SESSION, ENTITY, 0.1)
    const back = estateWith(withoutAssumptions(adjusted))

    expect(back.coverageForAttribute('days-past-due', AT_2026)).toEqual(
      record.coverageForAttribute('days-past-due', AT_2026),
    )
    expect(back.availabilityFor('days-past-due', AT_2026)).toBe(record.availabilityFor('days-past-due', AT_2026))
    expect(back.assumptions()).toEqual(record.assumptions())
  })

  /**
   * The memo lives on the estate and the estate is rebuilt whenever the
   * session changes, so no cached figure may answer past an adjustment. This
   * is the same argument `periodCache.ts` makes about a decision, asked of the
   * other kind of overlay.
   */
  test('no memoised figure answers past it', () => {
    const before = estateWith(EMPTY_SESSION)
    before.coverageForAttribute('days-past-due', AT_2026)
    before.availabilityFor('days-past-due', AT_2026)

    const after = believing(0)
    expect(after.coverageForAttribute('days-past-due', AT_2026)).not.toEqual(
      before.coverageForAttribute('days-past-due', AT_2026),
    )
  })

  /** The record is untouched by it, exactly as it is by a decision. */
  test('leaves the record where it was', () => {
    believing(0.1).coverageForAttribute('days-past-due', AT_2026)
    expect(entityById(ENTITY).targetCoverage).toBe(RECORD)
  })
})
