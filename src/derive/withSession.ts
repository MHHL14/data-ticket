import type { Term, TriggerId } from '../model/types'
import { approvedAsAt, definitionAt, type TermOverlay } from '../model/terms'
import { decisionFor, type Session } from '../model/session'
import type { Decision } from '../model/proposals'
import { proposalById, termApprovalProposals, termsAwaitingApproval } from '../model/proposals'
import type { Period } from '../model/periods'

import { availabilityBasis, availabilityFor, availabilityLabel, portfolioAvailability, MEANINGFUL_PRESENCE } from './availability'
import { blockCount, requirementTotal, termTotal, termTotalAsAt, underneathCount, wayInCount } from './counts'
import { conflictCount, conflictForTerm, conflicts } from './conflicts'
import { coverageForAttribute, overallCoverage } from './coverage'
import { sortByDemand } from './attributeOrder'
import {
  attributesInNoProduct,
  buildFor,
  chainsNotDocumented,
  consumersServed,
  consumersWithADataSet,
  dataSetsDrawingOn,
  productsFedBy,
  productsFeedingNoDataSet,
  sourcesFeeding,
  stepsReading,
} from './build'
import { leadTimeFor, runsAfterTheClose } from './leadTime'
import {
  assuranceOf,
  deviationsForAttribute,
  openDeviations,
  qualityAsAt,
  qualityForEntity,
  standingDeviations,
} from './quality'
import {
  controlPriorityAsAt,
  coverageOfControlsAsAt,
  duplicatedControlsAsAt,
  monthsWithNoEvidence,
} from './coverageOfControls'
import { investmentFor, rankedToBuild, unblocked, waves } from './investment'
import { bandUsage, coverageOfBands } from './architecture'
import {
  blocksNoInitiativeCovers,
  crossingsOfPlace,
  crossingsOfSequence,
  initiativeSummaries,
} from './initiatives'
import {
  agreementDrift,
  contestedSources,
  dependencyOnSource,
  driftingAgreementCount,
  estateDrift,
  goldenSourceAsAt,
  sourcingGapCount,
} from './sourcing'
import {
  entitiesBelowStandard,
  estateLatenessPatterns,
  latenessPatterns,
  modelHistory,
  timelinessFor,
  timelinessHistory,
  MODEL_MINIMUM_MONTHS,
  MODEL_TARGET_MONTHS,
} from './timeliness'
import { brokenChains, lineageNodeId, parseLineageNodeId, walk } from './lineage'
import { reconciliationsFor } from './reconciliation'
import { lookUp } from './lookup'

/**
 * THE ESTATE AS THIS VISITOR HAS LEFT IT.
 *
 * Storing what somebody decided is the easy half. The half that decides
 * whether a decision feels like it landed is that **everything counted counts
 * it**: approve a term and the approval queue is one shorter, the lexicon in
 * force is one longer, and the seven-degree answer for the attribute carrying
 * it stops saying nobody has agreed what it means — on every screen showing
 * any of those, at the same moment. A decision that moved one figure and left
 * its neighbour alone would be worse than no decision at all, because a
 * visitor who catches two screens disagreeing about one number has no reason
 * to believe either of them.
 *
 * So this file is the one door. **Every screen reads its figures from here**,
 * and nothing under `views/` or `ui/` imports a counted function directly —
 * a rule enforced by a test in `withSession.test.ts` rather than remembered,
 * because "remember to use the wrapper" is exactly the kind of rule that holds
 * for four weeks.
 *
 * **The underlying functions stay pure.** A decision is an overlay threaded in
 * as an argument, never a mutation of the estate and never a module variable
 * read behind the caller's back. That is what makes *reset environment* a
 * single line, what stops two visitors on one shared link corrupting each
 * other's copy, and what keeps "counted, never stored" literally true: call
 * any of these twice with the same arguments and you get the same answer.
 *
 * **Most of what is re-exported here passes straight through, and that is the
 * point.** A decision this session can hold cannot change how late an entity
 * delivered in March 2023, so `timelinessFor` is handed on unchanged. Wrapping
 * it anyway costs one line and buys the only property that matters: when a
 * later trigger adds a decision that *does* reach lateness, there is exactly
 * one file to change, and no screen anywhere is quietly reading past it.
 */

/**
 * What the visitor's decisions do to a term.
 *
 * Only accepted and adjusted proposals are in here. A rejection is a decision
 * that nothing changes — it stays in the session, it is shown back to the
 * visitor, and it moves no figure, because reading a rejection as a different
 * kind of yes is the one misreading that would make the three actions two.
 */
export function overlayOf(session: Session): TermOverlay {
  const overlay: TermOverlay = { approvedFrom: {}, redefinedFrom: {} }

  for (const decision of session.decisions) {
    if (decision.action === 'reject') continue
    if (decision.effect.kind !== 'approve-term') continue

    overlay.approvedFrom[decision.effect.termId] = decision.period

    /*
      An adjustment is an approval with a different wording, not a separate
      act: a visitor who rewrote the definition and pressed the button has
      settled the term, on their words. Recording only the wording would leave
      the term in the queue underneath a definition nobody had agreed.
    */
    if (decision.action === 'adjust' && decision.adjustment !== undefined) {
      overlay.redefinedFrom[decision.effect.termId] = {
        from: decision.period,
        definition: decision.adjustment,
      }
    }
  }

  return overlay
}

/**
 * The counted functions no decision this environment can hold is able to
 * change, handed through unchanged.
 *
 * Each group carries the reason it is here rather than one line up. The reason
 * is always the same shape — the decision types the session holds do not reach
 * this quantity — and it is written per group so that a later decision type
 * has to be argued against each one rather than assumed past all of them.
 */
const PASSED_THROUGH = {
  /*
    Demand and the shape of the estate. Requirements, attributes, products,
    entities and rules are the record; a visitor decides *about* them and does
    not add to them — until the Change trigger does, and then these are the
    first entries to move out of this object.
  */
  blockCount,
  underneathCount,
  requirementTotal,
  termTotal,
  sortByDemand,

  /* What arrived, and how completely. History, and a decision cannot rewrite it. */
  coverageForAttribute,
  overallCoverage,
  timelinessFor,
  timelinessHistory,
  latenessPatterns,
  estateLatenessPatterns,
  entitiesBelowStandard,
  modelHistory,
  MODEL_MINIMUM_MONTHS,
  MODEL_TARGET_MONTHS,

  /*
    Where a datum originates and what was agreed with the supplier. A term
    approval settles a meaning; it registers no source and signs no delivery
    agreement, which is exactly the distinction the seven degrees draw.
  */
  agreementDrift,
  contestedSources,
  dependencyOnSource,
  driftingAgreementCount,
  estateDrift,
  goldenSourceAsAt,
  sourcingGapCount,

  /* How it gets built. Products, steps and the monthly rebuild are state, not input. */
  attributesInNoProduct,
  buildFor,
  chainsNotDocumented,
  consumersServed,
  consumersWithADataSet,
  dataSetsDrawingOn,
  productsFedBy,
  productsFeedingNoDataSet,
  sourcesFeeding,
  stepsReading,
  leadTimeFor,
  runsAfterTheClose,

  /* What ran, what it found, and what stands over it. */
  assuranceOf,
  deviationsForAttribute,
  openDeviations,
  qualityAsAt,
  qualityForEntity,
  standingDeviations,
  controlPriorityAsAt,
  coverageOfControlsAsAt,
  duplicatedControlsAsAt,
  monthsWithNoEvidence,

  /*
    A conflict is two consumers reading one term differently, dated from the
    deviation. Approving a term that nobody deviates from yet creates no
    conflict — the demand side of a conflict is a requirement, which arrives
    with the Change trigger and not with this decision.
  */
  conflicts,
  conflictCount,
  conflictForTerm,

  /* The chain, drawn from relations the models already express. */
  brokenChains,
  lineageNodeId,
  parseLineageNodeId,
  walk,

  /*
    What would have to be built, and who owns it. The investment case is a
    statement about this environment rather than about the estate, and a
    visitor's decision inside the estate does not move it.
  */
  investmentFor,
  rankedToBuild,
  unblocked,
  waves,
  bandUsage,
  coverageOfBands,
  blocksNoInitiativeCovers,
  crossingsOfPlace,
  crossingsOfSequence,
  initiativeSummaries,

  /* A label for a degree, and the floor a degree is judged against. */
  availabilityLabel,
  MEANINGFUL_PRESENCE,
}

/**
 * The counted functions a decision does reach, bound to this session's
 * overlay so that a caller cannot forget to pass it.
 */
interface SessionAware {
  /** The lexicon in force at the period, this visitor's own approvals included. */
  termTotalAsAt: (period: Period) => number
  /**
   * The figure in the nav beside Explore: the terms still waiting on somebody.
   * The one count a visitor can move themselves, which is exactly why it has
   * to be read through here.
   */
  wayInCount: (id: TriggerId, period: Period) => number | null
  /** The whole estate asked one question, with the near miss stated as one. */
  lookUp: (query: string, period: Period) => ReturnType<typeof lookUp>
  availabilityBasis: (attributeId: string, period: Period) => ReturnType<typeof availabilityBasis>
  availabilityFor: (attributeId: string, period: Period) => ReturnType<typeof availabilityFor>
  portfolioAvailability: (useCaseId: string, period: Period) => ReturnType<typeof portfolioAvailability>
  /** Two consumers reconciled, on the wording that holds — adjustments included. */
  reconciliationsFor: (termId: string, period: Period) => ReturnType<typeof reconciliationsFor>
  approvedAsAt: (term: Term, period: Period) => boolean
  definitionAt: (term: Term, period: Period) => string | null
  termsAwaitingApproval: (period: Period) => Term[]
  termApprovalProposals: (period: Period) => ReturnType<typeof termApprovalProposals>
  proposalById: (id: string, period: Period) => ReturnType<typeof proposalById>
  /**
   * The proposals this visitor has already settled, resolved as they stood
   * when they settled them.
   *
   * A separate reader rather than a looser `proposalById`, and the reason is
   * the difference between two questions a screen asks. *What is still on
   * offer* must not include a term the visitor approved a minute ago — that is
   * the queue falling by one, which is the whole point. *What did I decide*
   * must still be able to draw the thing that was decided, or the card
   * vanishes at the moment of the decision and the visitor is shown nothing
   * for having acted.
   */
  decidedProposals: (period: Period) => { proposal: NonNullable<ReturnType<typeof proposalById>>; decision: Decision }[]
  /** What this visitor already decided about a proposal, or null. */
  decisionFor: (proposalId: string) => ReturnType<typeof decisionFor>
  /** The session itself, for the screens whose subject is what the visitor did. */
  session: Session
}

export type Estate = typeof PASSED_THROUGH & SessionAware

/**
 * The estate, read through one visitor's decisions.
 *
 * Cheap to build — it binds functions, it computes nothing — so a screen may
 * call it per render. What it must not do is cache a figure: every number in
 * this environment is counted at the moment it is shown, and a session layer
 * that memoised results would be the first place that stopped being true.
 */
export function estateWith(session: Session): Estate {
  const overlay = overlayOf(session)

  return {
    ...PASSED_THROUGH,
    session,
    termTotalAsAt: (period) => termTotalAsAt(period, overlay),
    wayInCount: (id, period) => wayInCount(id, period, overlay),
    lookUp: (query, period) => lookUp(query, period, overlay),
    availabilityBasis: (attributeId, period) => availabilityBasis(attributeId, period, overlay),
    availabilityFor: (attributeId, period) => availabilityFor(attributeId, period, overlay),
    portfolioAvailability: (useCaseId, period) => portfolioAvailability(useCaseId, period, overlay),
    reconciliationsFor: (termId, period) => reconciliationsFor(termId, period, overlay),
    approvedAsAt: (term, period) => approvedAsAt(term, period, overlay),
    definitionAt: (term, period) => definitionAt(term, period, overlay),
    termsAwaitingApproval: (period) => termsAwaitingApproval(period, overlay),
    termApprovalProposals: (period) => termApprovalProposals(period, overlay),
    proposalById: (id, period) => proposalById(id, period, overlay),
    decidedProposals: (period) =>
      session.decisions.flatMap((decision) => {
        /* Resolved without the overlay, which is exactly what makes it resolvable. */
        const proposal = proposalById(decision.proposalId, period)
        return proposal === null ? [] : [{ proposal, decision }]
      }),
    decisionFor: (proposalId) => decisionFor(session, proposalId),
  }
}
