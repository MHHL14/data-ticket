import type { AvailabilityDegree, BlockId, Requirement, Term, TriggerId, UseCase } from '../model/types'
import { approvedAsAt, definitionAt, type TermOverlay } from '../model/terms'
import { decisionFor, demandById, isEmptySession, type Session } from '../model/session'
import type { ClosingId, EntranceId, UnderneathId } from '../model/destinations'
import { demandAsUseCase, isDemandId, type RaisedDemand } from '../model/demand'
import { useCaseById, useCases } from '../model/useCases'
import {
  requirementsForUseCase,
  unrequestedAttributeCount,
  useCasesForAttribute,
} from '../model/requirements'
import type { Decision, Proposal } from '../model/proposals'
import { proposalById, termApprovalProposals, termsAwaitingApproval } from '../model/proposals'
import { precedentsFor, type Precedent } from './precedent'
import { againstTheMedian, monthsIn, queueAgeing, type QueueAgeing, type Raised } from './ageing'
import { periodIndex, periodLabel, type Period } from '../model/periods'

import {
  availabilityBasis,
  availabilityFor,
  availabilityLabel,
  portfolioAvailability,
  whatItWouldTake,
  MEANINGFUL_PRESENCE,
} from './availability'
import { blockCount, countsWhat, entranceCount, requirementTotal, termTotal, termTotalAsAt, underneathCount, wayInCount } from './counts'
import { attributes } from '../model/attributes'
import { conflictCount, conflictForTerm, conflicts } from './conflicts'
import { coverageForAttribute, overallCoverage } from './coverage'
import { entities } from '../model/entities'
import { profileWith, type BankProfile } from '../model/bankProfile'
import { sortByDemand } from './attributeOrder'
import {
  attributesInNoProduct,
  buildFor,
  chainsNotDocumented,
  consumersServed,
  consumersWithADataSet,
  dataSetsDrawingOn,
  mappingProposal,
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
  saysWhyNoControl,
  uncoveredAsAt,
} from './coverageOfControls'
import { dqCheckProposals, dqDrafts, draftChecks } from './dqRequirements'
import { byRung, investmentFor, rankedToBuild, unblocked, waves } from './investment'
import { bandUsage, coverageOfBands } from './architecture'
import {
  blocksNoInitiativeCovers,
  crossingsOfPlace,
  crossingsOfSequence,
  initiativeSummaries,
} from './initiatives'
import {
  agreementAmendmentProposal,
  agreementDrift,
  amendmentFor,
  contestedSources,
  dependencyOnSource,
  driftingAgreementCount,
  estateDrift,
  goldenSourceAsAt,
  goldenSourceProposal,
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
import {
  demandApprovals,
  demandAvailability,
  demandBuild,
  demandConflicts,
  demandControls,
  demandGaps,
  deriveRequirements,
  parseRequirementId,
  requirementProposalById,
  requirementProposals,
} from './intake'
import { changeImpact, deltaFor, impactOrigins, isRegulatory } from './change'
import { acts, handovers, takingOn } from './decided'
import {
  deviationId,
  deviationProposalById,
  deviationProposals,
  entityRun,
  parseDeviationId,
  periodRun,
  reportRun,
} from './run'
import {
  causeLabel,
  controlName,
  originArtefact,
  originOf,
  packArtefact,
  packAssembly,
  reproduce,
} from './prove'
import { byIdAndPeriod, byPeriod } from './periodCache'
import { homeTiles, type HomeTile } from './home'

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
 * THE DEMAND THIS VISITOR ADDED, AS REQUIREMENTS.
 *
 * The rows they took, per report they raised. Rejections are not in here for
 * exactly the reason they are not in the term overlay: a rejection is a
 * decision that nothing changes, and reading it as a quieter yes would make the
 * three actions two.
 *
 * An adjustment is a row taken on different terms — a granularity changed, a
 * population narrowed — so it is taken, and what was changed is shown back on
 * the card. What it is not is a *different attribute*: a person who meant
 * another datum rejects this row and adds that one, which the flow offers, and
 * an adjustment that silently swapped the attribute would put a requirement in
 * a report for something nobody proposed.
 */
export function takenBy(session: Session, demandId: string): string[] {
  return session.decisions.flatMap((decision) => {
    if (decision.action === 'reject') return []
    if (decision.effect.kind !== 'take-requirement') return []
    if (decision.effect.demandId !== demandId) return []
    return [decision.effect.attributeId]
  })
}

/**
 * The consumer a raised demand is, counted at the period it is asked about.
 *
 * The requirement count is the rows the visitor has actually taken, not the
 * rows the agent proposed — which is what makes it move as they decide, and
 * what stops the list claiming a report asks for forty things when its author
 * has agreed to three.
 */
function demandConsumer(session: Session, demand: RaisedDemand, period: Period): UseCase {
  return demandAsUseCase(
    demand,
    demandRequirements(session, period).filter((requirement) => requirement.useCaseId === demand.id).length,
  )
}

/**
 * A visitor's requirements in the shape the register uses, so that everything
 * counting requirements counts these the same way.
 *
 * They are dated from the demand's first reporting period rather than from the
 * moment of the click: a report asked to serve from January 2026 did not raise
 * its requirements in 2022, and a visitor walking back through the history must
 * not find their own report's demand in a month before they drew its scope.
 */
function demandRequirements(session: Session, period: Period): Requirement[] {
  return session.demands.flatMap((demand) => {
    if (periodIndex(demand.scope.fromPeriod) > periodIndex(period)) return []

    return takenBy(session, demand.id).map((attributeId) => ({
      id: `${demand.id}:${attributeId}`,
      useCaseId: demand.id,
      attributeId,
      raisedAt: demand.scope.fromPeriod,
    }))
  })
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
  underneathCount,
  /*
    The eight and the twelve. Neither moves with a decision — approving a term
    changes what an agent would find, never how many agents there are — so both
    come straight through, and they come through here rather than being
    imported by the nav for the reason the noun below does: nothing under
    `views/`, `ui/` or `App.tsx` reads `derive/` except through this file.
  */
  entranceCount,
  /*
    Not a figure but the noun over one: what the count beside a nav entry is a
    count of. It cannot move with a decision — a visitor's approval changes how
    many requirements there are, never that they are requirements — so it is
    passed straight through. It comes through here rather than being imported
    by the nav because nothing under `views/`, `ui/` or `App.tsx` reads
    `derive/` except through this file, and a label kept beside the arithmetic
    is exactly what stops the noun and the number drifting apart.
  */
  countsWhat,
  termTotal,
  sortByDemand,
  /*
    THE REQUIREMENT REGISTER LEFT THIS OBJECT WHEN CHANGE ARRIVED, EXACTLY AS
    THIS COMMENT SAID IT WOULD.

    `requirementTotal`, `useCasesForAttribute` and the consumer list were all
    passed straight through on the argument that a visitor decides *about* the
    demand and does not add to it. That stopped being true the moment somebody
    could raise a report of their own: an eleventh consumer whose requirements
    the headline figure does not count is a consumer the estate's own argument
    has never heard of, and the shared-attribute analysis — the one finding this
    environment leads with — would go on saying that the same datum had been
    asked for by ten reports while an eleventh sat one screen away asking for
    it. They are session-aware below.
  */

  /*
    What arrived, and how completely. History, and a decision cannot rewrite it.

    The two coverage readers left this object for the memo below — not because a
    decision reaches them, which it does not, but because the requirements table
    asks both of them once per row over two hundred rows. See `periodCache.ts`
    for why a memo is allowed here at all and what it is not allowed to be.
  */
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
  /*
    AND THE TWO PROPOSALS THAT FOLLOW FROM THEM.

    Both are functions of the record at a period and of nothing else — which
    register is registered, what the three artefacts say — so they pass through
    like the readings they are built on. They are here rather than imported by
    the declaration for the reason everything else is: the estate is the one
    door, and a declaration reaching past it would be the first place a figure
    on a screen could disagree with the derivation under it.

    What the *decision* on them does is session-aware and is counted below, in
    `waitingOn` and in `whatYouDecided`.
  */
  goldenSourceProposal,
  agreementAmendmentProposal,
  amendmentFor,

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
  /*
    And where a datum should be built, where nothing builds it — or what would
    have to be written down for the chain that does to be readable. A function
    of the products, the steps and the register of record at a period, so it
    passes through with them.
  */
  mappingProposal,
  leadTimeFor,
  runsAfterTheClose,

  /*
    What ran, what it found, and what stands over it. `openDeviations` left this
    object for the memo below: it is read three times over on the Run screen and
    twice more by the closing screen, and it is the second heaviest derivation
    in the environment at the size the estate has grown to.
  */
  assuranceOf,
  deviationsForAttribute,
  qualityAsAt,
  qualityForEntity,
  standingDeviations,
  controlPriorityAsAt,
  coverageOfControlsAsAt,
  duplicatedControlsAsAt,
  monthsWithNoEvidence,
  /*
    The critical elements nothing stands over, listed. Plan 5's derivation
    asked rather than a second count of it — the moment the Prove screen
    counted this population itself, the estate's most quotable number would
    have two values.
  */
  uncoveredAsAt,
  /*
    Why nothing stands over an element, in words rather than as the model key
    the screens were printing. One sentence per reason, asked for rather than
    written a second time.
  */
  saysWhyNoControl,
  /*
    The checks that follow from a definition and a criticality. Neither the
    drafting nor which of them are still wanted moves with a decision — a
    visitor's approval settles a wording, it does not write a rule — so both
    pass through. The *proposals* built on top of them do move, because a
    wording somebody has just approved changes what a validity check would be
    written against; they are session-aware below.
  */
  draftChecks,
  dqDrafts,

  /*
    A conflict is two consumers reading one term differently, dated from the
    deviation. Approving a term that nobody deviates from yet creates no
    conflict — the demand side of a conflict is a requirement, which arrives
    with the Change trigger and not with this decision.

    `conflicts` and `conflictCount` are in the memo below rather than here: the
    requirements screen counts the same conflict set twice in one render, once
    for the marker on each row and once for the figure under the table.
  */
  conflictForTerm,

  /*
    How the month itself went. What arrived, what rebuilt and what a supplier's
    history looks like are the record, and a decision this session can hold does
    not reach any of them — deciding a deviation settles who it waits on, and it
    does not make a book arrive on time in March 2023. The deviation queue, which
    a decision *does* reach, is session-aware below.
  */
  periodRun,
  entityRun,

  /*
    What can be shown, and what it would cost to show it. The chain is the
    graph's walk, the pack is the evidence model's arithmetic and the
    reproduction reads periods — none of which a decision this session can hold
    is able to move. The reproduction is session-aware below, because a visitor
    who reworded a term has changed what a past period would recompute to, and
    that is the one of the three a decision does reach.
  */
  originOf,
  originArtefact,
  packAssembly,
  packArtefact,
  controlName,
  causeLabel,

  /*
    Naming a deviation is not counting one. It is here because the rule that
    nothing under `views/` reads `derive/` directly is mechanical rather than
    remembered — which is what makes it hold — and an exception for "but this
    one is only an identifier" is exactly how the rule stops holding.
  */
  deviationId,
  parseDeviationId,

  /*
    The chain, drawn from relations the models already express. `brokenChains`
    is in the memo below: at 1.5 ms it is the single heaviest derivation here,
    and the lineage screen reads it on every render.
  */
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
  byRung,
  unblocked,
  waves,
  bandUsage,
  coverageOfBands,
  blocksNoInitiativeCovers,
  crossingsOfPlace,
  crossingsOfSequence,
  initiativeSummaries,

  /* A label for a degree, the three-way reading of one, and the floor a degree is judged against. */
  availabilityLabel,
  whatItWouldTake,
  MEANINGFUL_PRESENCE,

  /*
    A wait said in words, and where one stands against the middle of its queue.
    Neither counts anything about the estate — both take a number of months and
    return a sentence — and they are here for the reason `deviationId` is: the
    rule that nothing under `views/` reads `derive/` directly is mechanical
    rather than remembered, and "but this one only formats" is exactly how a
    mechanical rule stops being one.
  */
  monthsIn,
  againstTheMedian,
}

/**
 * The counted functions a decision does reach, bound to this session's
 * overlay so that a caller cannot forget to pass it.
 */
interface SessionAware {
  /**
   * The population each block's screen lists, at the period. The requirements
   * block counts what the visitor added to it; the other three cannot be added
   * to from here and answer exactly what the record does.
   */
  blockCount: (blockId: BlockId, period: Period) => number | null
  /** What that figure is a count of, in words. Null where nothing is counted. */
  countsWhat: (id: BlockId | UnderneathId | ClosingId | EntranceId) => string | null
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
  /**
   * The seven degrees for one datum. `within` is the perimeter the question was
   * asked over — a chain that asked about two entities is answered about two
   * entities, because the degree is settled on the weakest of them.
   */
  availabilityBasis: (
    attributeId: string,
    period: Period,
    within?: readonly string[],
  ) => ReturnType<typeof availabilityBasis>
  availabilityFor: (attributeId: string, period: Period) => ReturnType<typeof availabilityFor>
  portfolioAvailability: (useCaseId: string, period: Period) => ReturnType<typeof portfolioAvailability>

  /* ------------------------- counted once per reading, never once per row */

  /**
   * The seven figures the tables ask for over and over inside one render.
   *
   * They are exactly the ones in `periodCache.ts` — a memo scoped to this
   * estate, thrown away with it the moment a decision rebuilds it. Nothing
   * about the answers changes; what changes is that two hundred rows asking the
   * same question of the same period get one answer computed once instead of
   * two hundred identical ones.
   */
  coverageForAttribute: (attributeId: string, period: Period) => ReturnType<typeof coverageForAttribute>
  overallCoverage: (attributeId: string, period: Period) => number
  /**
   * THE ASSUMPTIONS THIS VISITOR HAS SET, AND WHAT THE RECORD SAYS.
   *
   * Both, in one reading, because the screen offering the adjustment has to
   * show it *as* an adjustment: a control that silently replaced 98% with 60%
   * would have turned a labelled assumption into an unannounced one, which is
   * the exact failure the three provenance tiers exist to prevent. What comes
   * back is the record's figure and the one in force, per entity, so that the
   * page can print both without doing the arithmetic itself.
   */
  assumptions: () => Assumption[]
  /**
   * THE EIGHT FACTS ONLY THIS BANK KNOWS, AS THEY STAND FOR THIS VISITOR.
   *
   * Registered answers with this visitor's corrections resolved on top, which
   * is why it has to come through here rather than being read off
   * `registeredProfile` by whichever screen wants it. A screen reading the
   * register directly would print the bank's perimeter beside figures counted
   * on the visitor's, and the two would disagree with nothing on the page
   * saying why.
   */
  bankProfile: () => BankProfile
  conflicts: (period: Period) => ReturnType<typeof conflicts>
  conflictCount: (period: Period) => number
  openDeviations: (period: Period) => ReturnType<typeof openDeviations>
  brokenChains: (period: Period) => ReturnType<typeof brokenChains>
  /** Two consumers reconciled, on the wording that holds — adjustments included. */
  reconciliationsFor: (termId: string, period: Period) => ReturnType<typeof reconciliationsFor>
  approvedAsAt: (term: Term, period: Period) => boolean
  definitionAt: (term: Term, period: Period) => string | null
  termsAwaitingApproval: (period: Period) => Term[]
  termApprovalProposals: (period: Period) => ReturnType<typeof termApprovalProposals>
  proposalById: (id: string, period: Period) => ReturnType<typeof proposalById>
  /**
   * THE CHECKS A DATUM STILL WANTS, PROPOSED — AND READ THROUGH THIS VISITOR'S
   * OWN APPROVALS.
   *
   * Session-aware for one reason, and it is the reason the counterfactual on
   * these proposals is worth anything: a validity check written against a
   * wording the bank has agreed is a control, and the same check against a
   * wording still in the approval queue is a placeholder. Approving that term
   * is two clicks away in another action, so the proposal has to be able to
   * change when they do it — and a reader that skipped the overlay would go on
   * calling it a placeholder after the visitor had settled the wording.
   */
  dqCheckProposals: (attributeId: string, period: Period) => ReturnType<typeof dqCheckProposals>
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
  /**
   * THE COMPARABLE EARLIER DECISIONS STANDING BEHIND ONE PROPOSAL.
   *
   * The compounding half of this environment's argument, and it has to be read
   * through here for the reason everything else does: a card citing two earlier
   * decisions while the trail two clicks away lists three would be the single
   * contradiction this place cannot survive — and the card is where somebody is
   * about to act on it.
   */
  precedentsFor: (proposal: Proposal, period: Period) => Precedent[]
  /** The session itself, for the screens whose subject is what the visitor did. */
  session: Session

  /* ---------------------------------------------- what the visitor raised */

  /**
   * EVERY CONSUMER, AND A VISITOR'S OWN AMONG THEM.
   *
   * Ten, or eleven, and nothing on any screen may be able to tell which is
   * which except by the flag that says so. This is the acceptance test of the
   * whole Change trigger written as an interface: a screen that read
   * `useCases` directly would list ten while the nav counted eleven, which is
   * the single contradiction this environment cannot survive.
   */
  consumers: (period: Period) => UseCase[]
  /** One consumer by id, from the record or from the session, without the caller having to know. */
  useCaseById: (id: string, period: Period) => UseCase
  /** The reports asking for a datum — the visitor's own report included, once they have taken it. */
  useCasesForAttribute: (attributeId: string, period: Period) => string[]
  /** The requirements of one consumer, from either catalogue. */
  requirementsForUseCase: (useCaseId: string, period: Period) => Requirement[]
  /** The headline figure on the requirements screen, counting what the visitor added. */
  requirementTotal: (period: Period) => number
  /** The distinct attributes anybody asks for, which is the other half of the shared-attribute finding. */
  requestedAttributeCount: (period: Period) => number
  unrequestedAttributeCount: (period: Period) => number

  demands: RaisedDemand[]
  demandById: (id: string) => RaisedDemand | null
  /** The rows the visitor has taken into one of their reports. */
  takenFor: (demandId: string) => string[]

  /**
   * The eleven steps, each counted at the period it is asked about.
   *
   * WHAT THE FIVE ANSWERS ARE COUNTED OVER, AND WHY IT IS AN ARGUMENT.
   *
   * Five of these answer *about a set of requirements*, and the set is the rows
   * the visitor has taken — which is what makes the eleven-step intake count
   * what somebody agreed to rather than what an agent suggested. The Change
   * action asks the same five questions about a set that has not been decided
   * yet: four agents answering four kinds of question about one requirement is
   * the whole payload, and it cannot wait until the row has been accepted,
   * because *whether it can be delivered* and *whether the term is already read
   * differently* are precisely what somebody needs in order to decide.
   *
   * So the set is an argument with a default rather than an assumption. Absent
   * means the rows taken, which is every existing caller and the honest count.
   * Given, it means exactly those rows — and the caller is saying, in the shape
   * of the call, that it is asking about a proposal rather than reporting a
   * total.
   */
  derivedRequirements: (demandId: string, period: Period) => ReturnType<typeof deriveRequirements>
  requirementProposals: (demandId: string, period: Period) => ReturnType<typeof requirementProposals>
  requirementProposalById: (id: string, period: Period) => ReturnType<typeof requirementProposalById>
  demandConflicts: (demandId: string, period: Period, over?: readonly string[]) => ReturnType<typeof demandConflicts>
  demandAvailability: (
    demandId: string,
    period: Period,
    over?: readonly string[],
    within?: readonly string[],
  ) => ReturnType<typeof demandAvailability>
  demandGaps: (demandId: string, period: Period, over?: readonly string[]) => ReturnType<typeof demandGaps>
  demandControls: (demandId: string, period: Period, over?: readonly string[]) => ReturnType<typeof demandControls>
  demandBuild: (demandId: string, period: Period) => ReturnType<typeof demandBuild>
  demandApprovals: (demandId: string, period: Period) => ReturnType<typeof demandApprovals>

  /* ------------------------------------- the other two ways change arrives */

  /**
   * A change to a report that already exists, and it works on a report the
   * visitor raised as readily as on one of the ten — which is the same claim
   * the eleventh step of the intake makes, tested on the path where it would be
   * most obvious if it were false.
   */
  deltaFor: (useCaseId: string, added: readonly string[], removed: readonly string[], period: Period) => ReturnType<typeof deltaFor>
  /** The chain backwards from a register or an entity. Impact first, repair after. */
  changeImpact: (originId: string, period: Period) => ReturnType<typeof changeImpact>
  impactOrigins: (period: Period) => ReturnType<typeof impactOrigins>

  /* ---------------------------------------------------- how the month went */

  /**
   * Is my report all right this month — asked of any of the eleven.
   *
   * The record's consumers and the visitor's own resolve through the same call,
   * because a report somebody raised five minutes ago rests on the same
   * deliveries and the same runs as the ten that shipped, and a Run path that
   * could not answer for it would be the eleventh consumer visibly not being
   * one of the others.
   */
  reportRun: (useCaseId: string, period: Period) => ReturnType<typeof reportRun>
  /** One proposal per deviation the month's checks found, worst first. */
  deviationProposals: (period: Period) => ReturnType<typeof deviationProposals>
  deviationProposalById: (id: string, period: Period) => ReturnType<typeof deviationProposalById>
  /**
   * THE DEVIATIONS STILL WAITING ON SOMEBODY.
   *
   * The figure a decision in Run moves, and the reason it is this one rather
   * than the deviation count itself. None of the three actions makes a check
   * stop failing: the records deviated, they deviated on that volume, and the
   * quality block will go on saying so whatever anybody decides. What a
   * decision changes is that the break is no longer sitting on a desk — so
   * *waiting on somebody* is what falls by one, everywhere it is shown, and
   * *deviating* stays exactly where it was. An environment that moved the
   * second would be claiming a button had repaired a book.
   *
   * All three actions count, rejection included. That is not a departure from
   * the rule that a rejection moves no figure — it moves no figure in the
   * estate, and it is still a decision. Declining to correct a break because
   * the bank has decided to live with it is precisely the call this queue
   * exists to record, and leaving it on the desk afterwards would be the
   * environment refusing to hear an answer it did not like.
   */
  undecidedDeviations: (period: Period) => ReturnType<typeof openDeviations>
  /** The ones this visitor settled, with what they decided about each. */
  decidedDeviations: (period: Period) => { deviation: ReturnType<typeof openDeviations>[number]; decision: Decision }[]

  /**
   * A past close set beside what was reported at the time, read through the
   * wordings this visitor has settled.
   */
  reproduce: (useCaseId: string, period: Period) => ReturnType<typeof reproduce>

  /* -------------------------------------------------- and where they came out */

  /** Everything on a desk, whichever door it came through. */
  waitingOn: (period: Period) => Waiting[]
  /**
   * HOW LONG THE THINGS ON A QUEUE HAVE WAITED, AND HOW THAT QUEUE STANDS.
   *
   * Passed the entries rather than reading the queue itself, because there is
   * more than one queue on more than one screen — the whole of what has been
   * handed on, the handovers alone, the approvals of one report, one signature
   * — and a median counted over the wrong population would be worse than no
   * median. What is aged is exactly what is drawn.
   */
  queueAgeing: (entries: readonly Raised[], period: Period) => QueueAgeing
  /** The closing screen: what this visitor decided, what it did, and what it would cost. */
  whatYouDecided: (period: Period) => WhatYouDecided

  /* --------------------------------------------------------- the front door */

  /**
   * The four tiles of the dashboard, counted through this same estate.
   *
   * It sits here rather than being imported by the screen for the reason
   * everything else in this interface does: a tile saying nine terms are
   * waiting while the queue two clicks away shows eight would be the single
   * contradiction this environment cannot survive — and the dashboard is the
   * first thing a visitor sees, so it would be the first place they caught it.
   */
  homeTiles: (period: Period) => HomeTile[]
}

/**
 * One adjustable assumption, as the provenance page reads it.
 *
 * `record` is what the environment shipped and `inForce` is what is being
 * counted with; `adjusted` says whether a person put them apart. Three fields
 * rather than two, because "adjusted to the same number" and "never touched"
 * are different statements about the visitor and only one of them may follow
 * the record if the record ever moves.
 */
export interface Assumption {
  entityId: string
  entityName: string
  /** What the record assumes this entity delivers, as a share of its book. */
  record: number
  /** What is being counted with — the record's figure, or the visitor's. */
  inForce: number
  adjusted: boolean
}

/** One entry of the single queue. Shaped as the queue component reads it. */
export interface Waiting {
  id: string
  what: string
  waitingOn: string
  status: 'requested' | 'in-progress' | 'approved'
  says: string
  /**
   * The month it was raised in. Its age is the distance from here to the month
   * the queue is read at, counted at the moment it is shown — see
   * `derive/ageing.ts` for why nothing here holds a number of months.
   */
  raisedAt: Period
  /** What cannot move until this does. A wait with no consequence attached is how one sits for a year. */
  blocking: string
}

/** One figure a decision moved, counted twice over the same period rather than remembered. */
export interface Moved {
  what: string
  from: number
  to: number
  because: string
}

export interface WhatYouDecided {
  acts: ReturnType<typeof acts>
  moved: Moved[]
  /** What is now on somebody's desk because of it, as ids and roles. */
  waiting: { id: string; waitingOn: string }[]
  takingOn: ReturnType<typeof takingOn>
  /** Whether the visitor has done anything at all. Absence is a state, not a blank screen. */
  empty: boolean
}

export type Estate = typeof PASSED_THROUGH & SessionAware

/**
 * The estate, read through one visitor's decisions.
 *
 * Cheap to build — it binds functions, it computes nothing — so a screen may
 * call it per render. What it must not do is hold a figure past the reading it
 * was counted in: every number in this environment is counted at the moment it
 * is shown, and a session layer that remembered results across a decision would
 * be the first place that stopped being true.
 *
 * **A memo inside one reading is a different thing, and there is one.** Seven
 * figures the tables ask for once per row are counted once per period per
 * estate instead — see `periodCache.ts`, which sets out exactly what that is
 * allowed to be and why it cannot outlive a decision. The estate object is
 * rebuilt whenever the session changes, so the memo dies with it.
 */
/** Seven degrees, all at nought. One object, so a caller cannot forget one of them. */
const EMPTY_DEGREES: Record<AvailabilityDegree, number> = {
  'have-it': 0,
  'have-it-partially': 0,
  'have-it-differently': 0,
  'have-it-elsewhere': 0,
  'concept-without-data': 0,
  'data-without-concept': 0,
  'have-nothing': 0,
}

export function estateWith(session: Session): Estate {
  const overlay = overlayOf(session)

  /**
   * WHAT THIS VISITOR BELIEVES, THREADED THE SAME WAY THE OVERLAY IS.
   *
   * An adjusted assumption is a second overlay and not a second mechanism: it
   * arrives as an argument to the pure derivations below, it is rebuilt with
   * this estate, and the memo underneath it dies with the estate — so a figure
   * counted before the adjustment cannot outlive it. That is the whole reason
   * this belongs in the session layer rather than in a store of its own.
   */
  const assumed = session.assumedCoverage

  /** One of the visitor's reports, or null where the id names one of the ten. */
  const demand = (id: string): RaisedDemand | null => demandById(session, id)

  /**
   * THE FIGURES A TABLE ASKS FOR ONCE PER ROW, COUNTED ONCE PER PERIOD.
   *
   * Built here rather than at module level, which is the whole of the argument:
   * these live on this estate, this estate is rebuilt whenever the session
   * changes, so no entry can answer past a decision. `periodCache.test.ts`
   * checks each of them against the uncached function across a sample of
   * periods, because a memo that disagrees with the thing it memoises is the
   * one bug this environment could not survive.
   */
  const cachedCoverageForAttribute = byIdAndPeriod((attributeId: string, period: Period) =>
    coverageForAttribute(attributeId, period, assumed),
  )
  const cachedOverallCoverage = byIdAndPeriod((attributeId: string, period: Period) =>
    overallCoverage(attributeId, period, assumed),
  )
  const cachedConflicts = byPeriod(conflicts)
  const cachedConflictCount = byPeriod(conflictCount)
  const cachedOpenDeviations = byPeriod(openDeviations)
  const cachedBrokenChains = byPeriod(brokenChains)
  const cachedAvailabilityFor = byIdAndPeriod((attributeId: string, period: Period) =>
    availabilityFor(attributeId, period, overlay, assumed),
  )
  const cachedUseCasesForAttribute = byIdAndPeriod((attributeId: string, period: Period) => [
    ...useCasesForAttribute(attributeId, period),
    ...demandRequirements(session, period)
      .filter((requirement) => requirement.attributeId === attributeId)
      .map((requirement) => requirement.useCaseId),
  ])

  /**
   * EVERYTHING ON A DESK, WHICHEVER DOOR IT CAME THROUGH.
   *
   * One queue and not three. A search that came back short and was raised out
   * of Explore, an approval the intake put on the lexicon owner, and a break
   * somebody sent back to be corrected out of Run are all the same thing — a
   * piece of work handed to a person, sitting until that person gets to it —
   * and that is where the whole lead time of this estate lives.
   *
   * Composed once, above the object, because three readers need it and one of
   * them is the figure in the nav. It was composed on the Change screen and
   * counted here, and the browser caught what always happens next: a visitor
   * who corrected a deviation saw a list of three under a figure that said two.
   * A nav figure the screen behind it cannot account for is the single
   * contradiction this environment cannot survive, so the figure is now the
   * length of the list rather than a second count of the same population.
   */
  const waitingOn = (period: Period): Waiting[] => [
    ...session.requests.map((request) => ({
      id: `request:${request.id}`,
      what: `“${request.wording}” — raised out of a search that came back short`,
      waitingOn: request.waitingOn,
      status: 'requested' as const,
      says: `Raised as at ${periodLabel(request.period)}, carrying ${request.carried.length} things the search already knew so that none of them is typed twice.`,
      raisedAt: request.period,
      /*
        A search that came back short blocks the person who ran it and nobody
        else, and saying so is better than inventing a downstream for it. It is
        the one entry on this queue whose consequence is honestly small — which
        is exactly why it should not be dressed up to match the others.
      */
      blocking: `Whatever “${request.wording}” was going to be used for. Nothing else in the estate is waiting on it, because nothing else knows it was asked.`,
    })),
    ...session.demands.flatMap((raised) => demandApprovals(raised, period, takenBy(session, raised.id), overlay)),
    ...handovers(session),
  ]

  /**
   * The step derivations all take the same shape: resolve the demand, or
   * answer as if it held nothing. Null rather than a throw, because a demand id
   * arrives from a URL, and a link to a report the visitor has since reset away
   * is not a crash — it is a report that is not here.
   */
  const forDemand = <T,>(id: string, period: Period, answer: (found: RaisedDemand) => T, none: T): T => {
    const found = demand(id)
    return found === null ? none : answer(found)
  }

  /**
   * NAMED RATHER THAN RETURNED STRAIGHT, BECAUSE ONE ENTRY READS THE WHOLE.
   *
   * The dashboard's tiles are not a new derivation: they are eleven figures
   * this estate already counts, arranged four ways. So the entry composes the
   * estate it is part of, which needs the estate to have a name — and which
   * is precisely what keeps a tile from becoming a second expression of a
   * figure the block screen behind it also prints.
   */
  const estate: Estate = {
    ...PASSED_THROUGH,
    session,
    homeTiles: (period) => homeTiles(estate, period),

    /* ------------------------- counted once per reading, never once per row */

    coverageForAttribute: cachedCoverageForAttribute,
    overallCoverage: cachedOverallCoverage,
    /*
      Eight registered answers with this visitor's corrections resolved over
      them, rebuilt with the estate for the reason the overlay itself is: a
      block pre-filled before a correction must not be able to outlive it.
    */
    bankProfile: () => profileWith(session.bankProfile),
    /*
      Both figures per entity, because the page offering the adjustment has to
      print the record beside the one in force. Not memoised and not needing to
      be: it is six entities read straight off the record, and it is asked once
      per rendering of one screen.
    */
    assumptions: () =>
      entities.map((entity) => {
        const believed = assumed[entity.id]
        return {
          entityId: entity.id,
          entityName: entity.name,
          record: entity.targetCoverage,
          inForce: believed ?? entity.targetCoverage,
          adjusted: believed !== undefined,
        }
      }),
    conflicts: cachedConflicts,
    conflictCount: cachedConflictCount,
    openDeviations: cachedOpenDeviations,
    brokenChains: cachedBrokenChains,

    /* ------------------------------------- the estate, plus what was raised */

    /**
     * A BLOCK'S FIGURE, WITH WHAT THIS VISITOR RAISED FOLDED IN.
     *
     * It counted the register alone, and the browser caught it: the intake
     * said 560 requirements raised while the figure beside the block said 558.
     * A figure that disagrees with the screen behind it is the single
     * contradiction this environment cannot survive, wherever the two are
     * printed. The four blocks left the nav when the two ways in replaced it,
     * and the disagreement did not go with them: the dashboard tile and the
     * block screen still print this, so it still has to be the number the rows
     * add up to.
     *
     * Only the requirements block moves. A visitor's report adds demand; it
     * onboards no entity, stands up no data product and writes no quality rule,
     * so the other three are the record's own counts and stay exactly as they
     * were.
     */
    blockCount: (blockId, period) =>
      blockId === 'requirements'
        ? requirementTotal(period) + demandRequirements(session, period).length
        : blockCount(blockId, period),

    consumers: (period) => [...useCases, ...session.demands.map((raised) => demandConsumer(session, raised, period))],
    useCaseById: (id, period) => {
      const raised = demand(id)
      return raised === null ? useCaseById(id) : demandConsumer(session, raised, period)
    },
    /*
      Memoised for the reason the coverage readers are: the requirements table
      asks it once per row, the lineage screen asks it once per attribute to
      build its anchor list, and both then ask it again on the next render. The
      visitor's own reports are folded in inside the memo rather than outside
      it, so the answer that is cached is the whole answer — an eleventh
      consumer added on top of a cached ten would be the one place a raised
      report could go missing.
    */
    useCasesForAttribute: cachedUseCasesForAttribute,
    requirementsForUseCase: (useCaseId, period) =>
      isDemandId(useCaseId)
        ? demandRequirements(session, period).filter((requirement) => requirement.useCaseId === useCaseId)
        : requirementsForUseCase(useCaseId, period),
    requirementTotal: (period) => requirementTotal(period) + demandRequirements(session, period).length,
    /*
      Counted over both catalogues at once rather than added together. A datum
      the visitor's report asks for that four others already ask for is *one*
      distinct attribute, and adding the two counts would have the screen say
      the demand resolves to more attributes than the estate holds.
    */
    requestedAttributeCount: (period) =>
      new Set([
        ...attributes.map((attribute) => attribute.id).filter((id) => useCasesForAttribute(id, period).length > 0),
        ...demandRequirements(session, period).map((requirement) => requirement.attributeId),
      ]).size,
    unrequestedAttributeCount: (period) =>
      unrequestedAttributeCount(period) -
      new Set(
        demandRequirements(session, period)
          .map((requirement) => requirement.attributeId)
          .filter((id) => useCasesForAttribute(id, period).length === 0),
      ).size,

    demands: session.demands,
    demandById: demand,
    takenFor: (demandId) => takenBy(session, demandId),

    derivedRequirements: (id, period) => forDemand(id, period, (found) => deriveRequirements(found, period, overlay), []),
    requirementProposals: (id, period) => forDemand(id, period, (found) => requirementProposals(found, period, overlay), []),
    /*
      Resolved from the id itself rather than from a demand the caller had to
      name, because a proposal id arrives from a decision that was taken before
      the screen redrew — and a card that could not resolve what it had just
      decided would vanish at the moment of the decision.
    */
    requirementProposalById: (id, period) => {
      const parsed = parseRequirementId(id)
      if (parsed === null) return null
      return forDemand(parsed.demandId, period, (found) => requirementProposalById(id, found, period, overlay), null)
    },
    demandConflicts: (id, period, over) =>
      forDemand(id, period, (found) => demandConflicts(found, period, over ?? takenBy(session, id), overlay), []),
    demandAvailability: (id, period, over, within) =>
      forDemand(
        id,
        period,
        (found) => demandAvailability(found, period, over ?? takenBy(session, id), overlay, assumed, within),
        { rows: [], counts: EMPTY_DEGREES, summary: { usable: 0, decision: 0, agreement: 0 }, says: '' },
      ),
    demandGaps: (id, period, over) =>
      forDemand(id, period, (found) => demandGaps(found, period, over ?? takenBy(session, id), overlay), []),
    demandControls: (id, period, over) =>
      forDemand(id, period, (found) => demandControls(found, period, over ?? takenBy(session, id)), []),
    demandBuild: (id, period) =>
      forDemand(
        id,
        period,
        (found) => demandBuild(found, period, takenBy(session, id)),
        { products: [], dataSetName: '', notModelled: [] },
      ),
    demandApprovals: (id, period) =>
      forDemand(id, period, (found) => demandApprovals(found, period, takenBy(session, id), overlay), []),

    deltaFor: (useCaseId, added, removed, period) => {
      const raised = demand(useCaseId)
      return deltaFor(
        useCaseId,
        added,
        removed,
        period,
        raised === null
          ? undefined
          : {
              name: raised.name,
              existing: demandRequirements(session, period)
                .filter((requirement) => requirement.useCaseId === useCaseId)
                .map((requirement) => requirement.attributeId),
            },
      )
    },

    /**
     * The blast radius, with the visitor's own report in it.
     *
     * The walk is the graph's and is left exactly alone. What the session layer
     * adds is the consumer side: a report somebody raised five minutes ago is
     * downstream of a register change in precisely the way the other ten are,
     * and a screen that left it out would be telling a visitor their own report
     * is not affected by something that plainly affects it.
     */
    changeImpact: (originId, period) => {
      const impact = changeImpact(originId, period)
      const affected = new Set(impact.attributes.map((row) => row.id))

      const mine = session.demands
        .filter((raised) =>
          demandRequirements(session, period).some(
            (requirement) => requirement.useCaseId === raised.id && affected.has(requirement.attributeId),
          ),
        )
        .map((raised) => demandConsumer(session, raised, period))
        .filter((useCase) => !impact.reports.some((report) => report.id === useCase.id))
        .map((useCase) => ({
          kind: 'report' as const,
          id: useCase.id,
          name: useCase.name,
          regulatory: isRegulatory(useCase),
          /*
            Always through an extract. A report raised in this session has no
            consumer data set built for it — step 9 of the intake proposes one
            and nobody has built it — so it reads what it reads the way every
            unmodelled consumer does, and marking it any other way would flatter
            it against the ten that shipped.
          */
          throughAnExtract: true,
        }))

      if (mine.length === 0) return impact

      const reports = [...impact.reports, ...mine]
      const regulatoryCount = reports.filter((report) => report.regulatory).length

      return {
        ...impact,
        reports,
        regulatoryCount,
        says: `${impact.attributes.length} attributes, ${impact.products.length} data products, ${impact.dataSets.length} consumer data sets and ${reports.length} reports, ${regulatoryCount} of them regulatory.`,
      }
    },

    impactOrigins,

    /* ---------------------------------------------------- how the month went */

    reportRun: (useCaseId, period) => {
      const raised = demand(useCaseId)

      return raised === null
        ? reportRun(
            useCaseId,
            useCaseById(useCaseId).name,
            requirementsForUseCase(useCaseId, period).map((requirement) => requirement.attributeId),
            period,
          )
        : reportRun(
            useCaseId,
            raised.name,
            demandRequirements(session, period)
              .filter((requirement) => requirement.useCaseId === useCaseId)
              .map((requirement) => requirement.attributeId),
            period,
          )
    },
    deviationProposals,
    deviationProposalById,
    /*
      Reproducing reads the wording that held at the period, so it reads the
      overlay: a visitor who rewrote a definition in this session has changed
      what a close from 2023 would recompute to, and a screen that reproduced
      past their own adjustment would be the one place a decision did not land.
    */
    reproduce: (useCaseId, period) => {
      const raised = demand(useCaseId)

      return raised === null
        ? reproduce(
            useCaseId,
            useCaseById(useCaseId).name,
            requirementsForUseCase(useCaseId, period).map((requirement) => requirement.attributeId),
            period,
            overlay,
          )
        : reproduce(
            useCaseId,
            raised.name,
            demandRequirements(session, period)
              .filter((requirement) => requirement.useCaseId === useCaseId)
              .map((requirement) => requirement.attributeId),
            period,
            overlay,
          )
    },
    undecidedDeviations: (period) =>
      cachedOpenDeviations(period).filter((deviation) => decisionFor(session, deviationId(deviation)) === null),
    decidedDeviations: (period) =>
      cachedOpenDeviations(period).flatMap((deviation) => {
        const decision = decisionFor(session, deviationId(deviation))
        return decision === null ? [] : [{ deviation, decision }]
      }),

    /* ------------------------------------------- what is waiting, and on whom */

    waitingOn,
    queueAgeing,

    whatYouDecided: (period) => {
      /*
        Each figure counted twice over the same period: once from the record as
        it shipped, once through this visitor's decisions. Two readings of one
        function rather than a stored before and a computed after, because a
        stored before would be the one number on this screen that could go stale.
      */
      const raisedRequirements = demandRequirements(session, period).length
      const conflicts = session.demands.reduce(
        (total, raised) => total + demandConflicts(raised, period, takenBy(session, raised.id), overlay).length,
        0,
      )
      const undecided = cachedOpenDeviations(period).filter(
        (deviation) => decisionFor(session, deviationId(deviation)) === null,
      ).length

      /**
       * WHAT A CHANGE DECISION MOVES, WHICH IS A DESK RATHER THAN A REGISTER.
       *
       * The three Change actions that propose a source, a mapping and a check
       * all end in the same place, and it is not the estate: rung six of the
       * ladder — an agent writing back to a register — is empty and stays
       * empty, so no decision here registers a source, builds a chain or writes
       * a rule. Counting one of those as moved would be the environment
       * claiming a button had done somebody else's work.
       *
       * What genuinely moves is how much is now on a named desk, and that is
       * the figure worth counting: it is where the lead time of this estate
       * lives, it is the number beside Change in the nav, and it starts at
       * nought because the record ships with nothing waiting.
       *
       * Counted per class rather than as one total, because *a contract to
       * amend*, *a chain to build* and *a check to write* wait on three
       * different people for three different lengths of time, and one figure
       * over the three of them would hide exactly that.
       */
      const handedOn = (...kinds: readonly Decision['effect']['kind'][]): number =>
        handovers(session).filter((handover) =>
          session.decisions.some(
            (decision) =>
              handover.id === `handover:${decision.proposalId}` && kinds.includes(decision.effect.kind),
          ),
        ).length

      const moved: Moved[] = [
        {
          what: 'Terms in force in the lexicon',
          from: termTotalAsAt(period),
          to: termTotalAsAt(period, overlay),
          because: 'A wording you settled is a wording the bank is bound by, from the period you settled it in.',
        },
        {
          what: 'Terms still waiting on somebody',
          from: termsAwaitingApproval(period).length,
          to: termsAwaitingApproval(period, overlay).length,
          because: 'Every one of these is an attribute the store may already be full of that nobody is bound by the meaning of.',
        },
        {
          what: 'Requirements raised across the estate',
          from: requirementTotal(period),
          to: requirementTotal(period) + raisedRequirements,
          because: 'A row you took into a report you raised is demand, counted exactly like the demand that shipped.',
        },
        {
          what: 'Consumers of this estate',
          from: useCases.length,
          to: useCases.length + session.demands.length,
          because: 'A report you raised appears in the list, in the shared-attribute analysis, in Run and in Prove. Nothing anywhere can tell it from the ten that shipped except the flag that says so.',
        },
        {
          what: 'Readings of one term that no longer reconcile',
          from: 0,
          to: conflicts,
          because: 'A report that applies its own reading of a term already in force stops reconciling with everything applying the others — which is the finding this environment exists to make arrive before production does.',
        },
        {
          what: 'Breaks of the month waiting on a decision',
          from: cachedOpenDeviations(period).length,
          to: undecided,
          because: 'None of the three actions makes a check stop failing. What changes is that the break is no longer sitting on a desk with nobody’s view on it.',
        },
        {
          what: 'Quality checks waiting on a control owner',
          from: 0,
          to: handedOn('settle-check'),
          because:
            'Nothing here writes a rule. A drafted check that nobody has taken a view on is a suggestion; one somebody has settled is on the desk of whoever would have to sign it, which is the only thing that turns a draft into work.',
        },
        {
          what: 'Mappings waiting on a data product owner',
          from: 0,
          to: handedOn('settle-mapping'),
          because:
            'Nothing here builds a chain or writes a description. What a decision moves is that the mapping — or the account of a step that has run undescribed for years — is on the desk of the people whose chain it is.',
        },
        {
          what: 'Sourcing changes waiting to be registered or signed',
          from: 0,
          to: handedOn('settle-source', 'amend-agreement'),
          because:
            'Nothing here registers a source or signs an agreement, and the record ships with none of this waiting. What a decision moves is that the registration is on data sourcing’s desk and the amendment is with the supplier — which is the longest of the three waits this environment records.',
        },
      ].filter((row) => row.from !== row.to)

      return {
        acts: acts(session),
        moved,
          waiting: waitingOn(period).map((entry) => ({ id: entry.id, waitingOn: entry.waitingOn })),
        takingOn: takingOn(session),
        empty: isEmptySession(session),
      }
    },

    termTotalAsAt: (period) => termTotalAsAt(period, overlay),
    /*
      Change counts what is waiting on somebody, which is exactly the population
      its screen lists — the same call, not a second count of it. It starts at
      nought and not at a dash: a way in with nothing waiting on it and a way in
      with nothing to count are different statements, and this one has a count.
    */
    /*
      Run counts what its screen lists and nobody has settled: the deviations of
      the month still waiting on a decision. It is the one figure printed beside
      an action that a visitor can move by acting inside that action, which is
      exactly why it has to be read through here rather than counted on the
      screen.
    */
    wayInCount: (id, period) =>
      id === 'change'
        ? waitingOn(period).length
        : id === 'run'
          ? cachedOpenDeviations(period).filter((deviation) => decisionFor(session, deviationId(deviation)) === null).length
          : /*
              Prove counts the critical elements nothing is watching, which is
              the population its coverage path lists — and it is plan 5's own
              figure asked rather than a second count of it.
            */
            id === 'prove'
            ? coverageOfControlsAsAt(period).uncovered
            : wayInCount(id, period, overlay),
    lookUp: (query, period) => lookUp(query, period, overlay, assumed),
    availabilityBasis: (attributeId, period, within) => availabilityBasis(attributeId, period, overlay, assumed, within),
    availabilityFor: cachedAvailabilityFor,
    /*
      A visitor's report answers the seven degrees over its own demand, which
      the record's function cannot do because the record does not hold its
      requirements. Same counting, same degrees, read from the rows the visitor
      took — because a portfolio picture the eleventh consumer could not be
      given would be the one screen where its use case is visibly not real.
    */
    portfolioAvailability: (useCaseId, period) => {
      if (!isDemandId(useCaseId)) return portfolioAvailability(useCaseId, period, overlay, assumed)

      const counts: Record<AvailabilityDegree, number> = { ...EMPTY_DEGREES }
      for (const requirement of demandRequirements(session, period)) {
        if (requirement.useCaseId !== useCaseId) continue
        counts[cachedAvailabilityFor(requirement.attributeId, period)] += 1
      }
      return counts
    },
    reconciliationsFor: (termId, period) => reconciliationsFor(termId, period, overlay),
    approvedAsAt: (term, period) => approvedAsAt(term, period, overlay),
    definitionAt: (term, period) => definitionAt(term, period, overlay),
    termsAwaitingApproval: (period) => termsAwaitingApproval(period, overlay),
    termApprovalProposals: (period) => termApprovalProposals(period, overlay),
    proposalById: (id, period) => proposalById(id, period, overlay),
    dqCheckProposals: (attributeId, period) => dqCheckProposals(attributeId, period, overlay),
    decidedProposals: (period) =>
      session.decisions.flatMap((decision) => {
        /* Resolved without the overlay, which is exactly what makes it resolvable. */
        const proposal = proposalById(decision.proposalId, period)
        return proposal === null ? [] : [{ proposal, decision }]
      }),
    decisionFor: (proposalId) => decisionFor(session, proposalId),
    precedentsFor: (proposal, period) => precedentsFor(session, proposal, period),
  }

  return estate
}
