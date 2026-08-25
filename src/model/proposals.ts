import type { Term } from './types'
import { terms, termById, approvedAsAt, existsAsAt, type TermOverlay } from './terms'
import { attributes } from './attributes'
import { useCasesForAttribute } from './requirements'
import { periodLabel, recordDateLabel, recordIndex, periodIndex, type Period } from './periods'
import { lineageNodeId } from './nodeIds'

/**
 * ONE ACTION MODEL, AND WHY IT IS ONE.
 *
 * Every proposal this environment makes is the same object: something
 * proposed, the basis under it, how certain it is, and the decision a person
 * took on it. A term to approve, a source to register, a derivation to
 * accept, a mapping, a quality rule — the content differs entirely and the
 * shape does not differ at all.
 *
 * Built per screen instead, "you can act anywhere" is unaffordable: every
 * screen would carry three buttons, three fields, three empty states and its
 * own idea of what a rejection has to record, and no single screen would ever
 * exercise all of it — so the states nobody rehearsed would be the ones a
 * visitor found. Built once, a screen that wants to offer a decision supplies
 * a Proposal and renders a card.
 *
 * **Nothing here is stored.** A proposal is derived from the estate at the
 * period it is asked for, exactly like every figure on every screen: the terms
 * waiting for approval as at March 2023 are the terms that were waiting in
 * March 2023, and the confidence on each one is counted from how much of the
 * estate already leans on it rather than written down beside it.
 *
 * The decision is the one thing that is *not* derivable — it is what the
 * visitor did — and it is kept in the session (see `model/session.ts`) rather
 * than here, so that this module stays a function of the estate alone.
 */

/** The three things a person can do with a proposal. There is no fourth. */
export type ProposalAction = 'accept' | 'adjust' | 'reject'

export const PROPOSAL_ACTIONS: readonly ProposalAction[] = ['accept', 'adjust', 'reject']

/**
 * What taking the proposal would do to the estate.
 *
 * A discriminated union rather than a free-form payload, because the session
 * layer has to apply it without knowing which screen it came from — and
 * because a decision recorded against an effect nobody can interpret is a
 * button that lit up rather than a decision that landed. One kind today; the
 * later triggers add theirs beside it.
 */
export type ProposalEffect =
  | { kind: 'approve-term'; termId: string }
  /**
   * Take one derived requirement into a demand the visitor is raising.
   *
   * The second kind, and the one that makes the Change trigger's intake run
   * through the same card as everything else. It names the demand as well as
   * the attribute because a visitor may raise more than one, and a decision
   * that named only the datum would move a row in whichever of them the screen
   * happened to be showing.
   */
  | { kind: 'take-requirement'; demandId: string; attributeId: string }
  /**
   * SETTLE ONE DEVIATION FOUND IN ONE MONTH.
   *
   * The third kind, and the one that turns Run from a dashboard into somewhere
   * a person acts. It names the check, the book it failed at and the month it
   * failed in, because a deviation is all three at once: the same rule at the
   * same entity in the next month is a different failure with a different
   * decision on it, and an effect that named only the rule would settle a
   * year's worth of them with one click.
   *
   * The period on the effect is the deviation's own, never the period the
   * visitor happened to be standing in when they decided — that one is on the
   * decision, and conflating them would take a call made in June and apply it
   * to a break in March.
   */
  | { kind: 'decide-deviation'; ruleId: string; entityId: string; period: Period }
  /**
   * SETTLE WHERE A DATUM COMES FROM.
   *
   * The fourth kind, and the first of three that answer the same criticism from
   * three different blocks: a cell called *Propose* that proposed nothing.
   *
   * `sourceId` is nullable and the null is the honest half of it. Where two
   * registers contest a datum there is a register to name; where none holds it
   * at all there is not, and an effect that insisted on one would have made the
   * environment invent a candidate at exactly the moment it has none. A null
   * says *this settles that the datum has to be sourced, and from where is the
   * work* — which is the fifth of the seven degrees and the expensive end of
   * this question.
   *
   * **Nothing is registered by it.** Rung six of the ladder — an agent writing
   * to a register — is empty and stays empty. What the decision does is put the
   * registration on Data Sourcing's desk, which is where the wait actually is.
   */
  | { kind: 'settle-source'; attributeId: string; sourceId: string | null }
  /**
   * Amend one entity's delivery agreement so that it provides for the datum.
   *
   * Per entity, because a delivery agreement is a contract with one supplier
   * and is signed on that supplier's own timetable: an effect that named only
   * the datum would settle six contracts with one click. It is a separate kind
   * from the one above and not a field on it, because the two land on two
   * different desks and are signed by two different people — which is precisely
   * why the three artefacts drift apart in the first place.
   */
  | { kind: 'amend-agreement'; entityId: string; attributeId: string }
  /**
   * Settle where a datum is built and by what steps.
   *
   * The product is named on the effect because a mapping is a mapping *into*
   * something: the same datum proposed into two products is two different
   * chains, two different sets of consumers and two different owners, and an
   * effect that named only the datum could not tell a later reader which of
   * them was decided.
   */
  | { kind: 'settle-mapping'; attributeId: string; productId: string }
  /**
   * Write one quality check over one datum.
   *
   * Keyed by the category rather than by a rule id, because the rule does not
   * exist yet — that is the whole point of drafting it. The category is what
   * makes two drafts distinguishable, what coverage is counted by, and what
   * stops one decision settling five checks at once.
   */
  | { kind: 'settle-check'; attributeId: string; category: string }
  /**
   * SETTLE WHICH READING OF A TERM ONE REPORT APPLIES.
   *
   * The eighth kind, and the only one whose whole value is in being *declined*
   * as readily as taken. A demand raised under a clause that departs from the
   * lexicon wording brings a further reading of that term into being; the
   * proposal is to apply the reading already in force instead, and rejecting it
   * is the perfectly ordinary answer that an internal report needs its own.
   *
   * It names the demand as well as the term because the reading is a fact about
   * *this report* rather than about the lexicon — approving it changes nothing
   * about what the term means to anybody else, which is precisely why it is not
   * an `approve-term` in disguise. And it names the attribute because the row
   * this is decided on is a datum, and a decision that named only the term
   * would settle every requirement reading it in one click.
   */
  | { kind: 'settle-reading'; demandId: string; attributeId: string; termId: string }

/**
 * WHAT THE THREE ACTIONS ARE CALLED HERE.
 *
 * There is one card in this environment and there are three actions on it, and
 * neither of those changes. What does change is what the three are called: on a
 * term they are accept, adjust and reject, and on a deviation they are correct,
 * re-request and accept with a reason. Those are the same three acts — take the
 * proposal, take it on different terms, decline it and say why — and printing
 * "Reject" over a button that means "we are going to live with this" would make
 * a visitor read the trail wrongly for the rest of the session.
 *
 * So the wording rides on the proposal, where the kind of thing being proposed
 * decides it, rather than being a prop the screen passes in. A screen that
 * chose the verbs would be a second place the action model lives.
 *
 * Optional, because most proposals are the ordinary three and a wording on
 * every one of them would be ceremony. `DEFAULT_WORDING` is what a card falls
 * back to.
 */
export interface ActionWording {
  accept: string
  adjust: string
  reject: string
  /** What the card asks for before it will record an adjustment. */
  askAdjust: string
  /** And before it will record a rejection. */
  askReject: string
  /** What the card says the visitor did, once they have. */
  decided: Record<ProposalAction, string>
}

export const DEFAULT_WORDING: ActionWording = {
  accept: 'Accept',
  adjust: 'Adjust',
  reject: 'Reject',
  askAdjust: 'What should it say instead?',
  askReject: 'Why not?',
  decided: {
    accept: 'You accepted this',
    adjust: 'You adjusted this',
    reject: 'You rejected this',
  },
}

/** How sure, and — the part that matters — on what grounds. */
export interface Confidence {
  level: 'high' | 'medium' | 'low'
  /**
   * Why it is that and not another. A bare word is decoration: an agent that
   * says "medium" and cannot say what would move it is not being uncertain,
   * it is being vague.
   */
  because: string
}

export const CONFIDENCE_LABELS: Record<Confidence['level'], string> = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Low confidence',
}

/** One line of the basis, checkable against something the estate holds. */
export interface ProposalBasis {
  what: string
  detail: string
}

/**
 * WHAT WOULD HAVE CHANGED MY MIND.
 *
 * The third of the four things that make a proposal trustworthy, and the one
 * almost nothing has. *I am seventy per cent sure* tells a reader nothing they
 * can do anything with; **the one fact this answer turned on, and what the
 * answer would have been without it** tells them where to go and look. That is
 * the difference between deciding whether to believe a proposal and deciding
 * where to check it — and in a bank it is the difference between a proposal
 * somebody can act on and one they cannot.
 *
 * **It is a property of how the proposal was reached, so it is produced where
 * the proposal is produced.** Written per screen it would be a sentence
 * somebody composed about an answer they did not compute, and it would go on
 * reading plausibly for months after the derivation underneath it had changed.
 * There are three places in this environment that make a proposal — the lexicon
 * queue, the intake and the month's checks — and the counterfactual is built in
 * each of them, out of the same branch that decided the proposal.
 *
 * **A counterfactual nobody can check is a sentence rather than a property**,
 * which is why `turnsOn` is here beside the prose. It is a node id in the same
 * grammar the chain is addressed by — `term:days-past-due`,
 * `attribute:collateral-value` — so a reader can go straight to the thing, and
 * a test can resolve it rather than take the wording on trust. See
 * `derive/counterfactual.test.ts`, which also flips each of the three and
 * insists the proposal comes back different.
 */
export interface Counterfactual {
  /** The one thing in the estate this answer turned on, in words. */
  hinges: string
  /** What would have been proposed instead, had that thing been otherwise. */
  otherwise: string
  /** That thing as a node id, so it resolves rather than merely reads well. */
  turnsOn: string
}

/**
 * WHAT CLASS OF QUESTION A PROPOSAL SETTLES, AND WHOSE DESK IT IS ON.
 *
 * The two fields that make a decision citable afterwards. Without the first,
 * the decision record is a list in date order and nothing in it can be found
 * when it would be useful; without the second, a citation cannot say who took
 * the decision, which is half of what makes a precedent worth anything.
 *
 * **The class is the question, not the object.** Approving a term into the
 * lexicon and taking a requirement whose term nobody has agreed are two
 * different acts on two different screens, and they settle exactly the same
 * question — *what does this datum mean*. Keying comparability on the kind of
 * effect would have put them in different drawers, which is the precise failure
 * that makes today's decisions un-citable: they are recorded by the system that
 * happened to record them rather than by what they answered.
 */
export interface Settles {
  /** The class of question, in words. What makes one decision comparable to another. */
  question: string
  /** The desk the decision belongs to. A role, never a person. */
  desk: string
}

/**
 * The classes of question this environment records decisions about, written
 * once. Two proposals are comparable when they carry the same one — so a
 * literal typed into a second file is two drawers where there should be one.
 */
export const SETTLES = {
  meaning: 'what a datum means',
  demand: 'what a report is entitled to ask for',
  deviation: 'what to do about a check that failed',
  /*
    Naming a register of record and amending the agreement that carries it are
    two acts on two desks, and they answer one question — *where does this come
    from*. They share a class for the same reason approving a term and taking a
    requirement do: a record that filed them apart would have reproduced the
    exact problem this environment is arguing about.
  */
  origin: 'where a datum comes from',
  build: 'how a datum is built',
  quality: 'what has to be true of a datum',
} as const

/** The desks a decision in this environment lands on. Roles, never people. */
export const DESKS = {
  lexicon: 'the lexicon owner',
  report: 'the owner of the report',
  data: 'the data owner',
  /** Registering a source and amending an agreement with a supplier are both theirs. */
  sourcing: 'data sourcing',
  product: 'the owner of the data product',
  control: 'the control owner',
} as const

export interface Proposal {
  /** Stable across renders and across a reload, because a decision names it. */
  id: string
  /** What is being proposed, in one line. */
  proposes: string
  basis: readonly ProposalBasis[]
  confidence: Confidence
  /**
   * Where the proposing agent does not know, in words. Null — not an empty
   * string — where there is no open question, because "" renders as certainty
   * and reads as one.
   */
  openQuestion: string | null
  /**
   * The fact this answer turned on, and what it would have been without it.
   * Required, because a proposal that cannot say what would change its mind has
   * not been reasoned to — it has been asserted.
   */
  wouldChange: Counterfactual
  /**
   * The class of question this settles and the desk it is on, so that the
   * decision taken on it can be cited by the next proposal asking the same
   * thing. Required, because a decision nobody can find later is a decision
   * that has to be taken again from nothing.
   */
  settles: Settles
  effect: ProposalEffect
  /** What the three actions are called on this kind of proposal. Absent means the ordinary three. */
  wording?: ActionWording
}

/**
 * The human decision on one. Kept flat and serialisable: it survives a reload,
 * an export to a file and an import on somebody else's machine, and a shape
 * with functions or class instances in it does none of those.
 */
export interface Decision {
  proposalId: string
  action: ProposalAction
  /**
   * The period the visitor was standing in. A decision without one cannot be
   * applied *as at* anything, and every figure in this environment is as at a
   * period — an approval with no date would be an approval that had always
   * been true, which is the one thing an approval never is.
   */
  period: Period
  /** Present only on an adjustment: what was changed. */
  adjustment?: string
  /** Present only on a rejection: why. */
  reason?: string
  effect: ProposalEffect
  /**
   * WHAT WAS PROPOSED, AS IT STOOD WHEN SOMEBODY DECIDED IT.
   *
   * The one thing on a decision that is not derivable, beside the decision
   * itself. Everything else here is re-counted from the estate whenever it is
   * shown — but a proposal is a function of the estate *at the period it was
   * made*, and by the time a later proposal wants to cite this one the estate
   * has moved, the term may have been approved, and the proposal may no longer
   * be made at all. Re-deriving it would be citing what the environment would
   * say today, not what was on the table when the decision was taken.
   *
   * Optional so that a session written before precedent existed still reads:
   * an older file holds decisions that are simply not citable, which is exactly
   * what it means.
   */
  proposed?: string
  /** The class of question it settled, and the desk it was on. See `Settles`. */
  settles?: Settles
}

export interface DecisionDetail {
  adjustment?: string
  reason?: string
}

/**
 * Record a decision, or refuse to.
 *
 * The two refusals are the whole point of routing every action through one
 * function. An adjustment that does not say what changed and a rejection with
 * no reason are both decisions the environment cannot account for afterwards —
 * the closing screen would have to say "you changed something" and stop
 * there, which is worse than not offering the action.
 *
 * And nothing the action did not call for survives: a reason typed into the
 * rejection box, abandoned, and then carried onto an acceptance would appear
 * in the trail as a justification nobody gave.
 */
export function decide(
  proposal: Proposal,
  action: ProposalAction,
  detail: DecisionDetail,
  period: Period,
): Decision {
  /*
    What was proposed and what class of question it settled travel with the
    decision, because a later proposal citing this one has to be able to say
    what was decided — and by then the estate has moved past the proposal that
    was on the table.
  */
  const base = {
    proposalId: proposal.id,
    action,
    period,
    effect: proposal.effect,
    proposed: proposal.proposes,
    settles: proposal.settles,
  }

  if (action === 'adjust') {
    const adjustment = (detail.adjustment ?? '').trim()
    if (adjustment === '') throw new Error('An adjustment has to say what changed')
    return { ...base, adjustment }
  }

  if (action === 'reject') {
    const reason = (detail.reason ?? '').trim()
    if (reason === '') throw new Error('A rejection has to say why')
    return { ...base, reason }
  }

  return base
}

/**
 * The terms sitting in the approval queue as at the period — requested by
 * then, not approved by then.
 *
 * As at the period like everything else. `pendingTerms()` in `terms.ts`
 * answers a different and narrower question — which terms this record never
 * approved at all — and printing that as the queue would put a term first
 * requested in January 2025 into a queue dated January 2022, three years
 * before anybody had thought of it.
 *
 * The overlay is how a visitor's own approvals reach this queue: approve one
 * and it is a term shorter, everywhere it is shown. See
 * `derive/withSession.ts`.
 */
export function termsAwaitingApproval(period: Period, overlay?: TermOverlay): Term[] {
  return terms.filter((term) => existsAsAt(term, period) && !approvedAsAt(term, period, overlay))
}

/** Every attribute carrying this term. One each in this estate, but nothing depends on that. */
function attributesOf(termId: string): string[] {
  return attributes.filter((attribute) => attribute.termId === termId).map((attribute) => attribute.id)
}

/** The consumers already asking for the term as at the period, counted through its attributes. */
function consumersOf(termId: string, period: Period): string[] {
  return [...new Set(attributesOf(termId).flatMap((attributeId) => useCasesForAttribute(attributeId, period)))]
}

/**
 * How sure the environment is that this term should be approved, counted from
 * how much of the estate is already reading it.
 *
 * The reasoning is the bank's own: a definition three consumers are already
 * applying is not a proposal about the future, it is a description of what is
 * happening — approving it settles a wording that is in use either way. A
 * definition nobody asks for is the opposite, and the honest answer there is
 * low confidence with the reason said out loud, not silence.
 */
function confidenceOf(termId: string, period: Period): Confidence {
  const consumers = consumersOf(termId, period)

  if (consumers.length >= 3) {
    return {
      level: 'high',
      because: `${consumers.length} consumers already ask for it, so the wording is in use whether or not it is approved — approving settles what they have each been reading it as.`,
    }
  }

  if (consumers.length >= 1) {
    return {
      level: 'medium',
      because: `${consumers.length} ${consumers.length === 1 ? 'consumer asks' : 'consumers ask'} for it today, which is enough to make the wording matter and not enough to say the bank has settled on it.`,
    }
  }

  return {
    level: 'low',
    because: `No consumer asks for it as at ${periodLabel(period)}, so approving it adds a term to the lexicon that nothing yet reads.`,
  }
}

/**
 * WHAT THE ENVIRONMENT CANNOT ANSWER ABOUT ITS OWN PROPOSAL.
 *
 * A term the lexicon calls new is only new here. Whether Credits, Consumer or
 * Markets already define the same concept under another name is the question
 * that decides whether this is an approval or a duplication — and reading
 * another domain's model is a capability the bank does not have today. Saying
 * so on the proposal is the difference between an agent that is uncertain and
 * one that is confidently wrong.
 *
 * A term waiting only because the period predates its own approval carries no
 * such question: the bank did approve it, later, and the queue is showing the
 * month rather than a doubt.
 */
function openQuestionOf(term: Term): string | null {
  if (term.status !== 'new-term') return null
  return 'Whether another domain already defines this concept under a different name. The models of Credits, Consumer and Markets cannot be read from here, so this proposal cannot rule out that the bank is about to hold the same definition twice.'
}

/**
 * WHAT THIS APPROVAL TURNED ON.
 *
 * The same branch that decided the confidence, said the other way round — which
 * is the point of building it here rather than writing it on a screen. What
 * decides whether approving a term is settling a wording already in use or
 * adding an entry nothing reads is the demand standing on it, and that demand
 * reaches the term through the attributes carrying it. So a term the estate
 * leans on turns on the attribute the consumers actually ask for, and one
 * nothing reads turns on the term itself and the grounds it rests on.
 */
function counterfactualFor(term: Term, period: Period): Counterfactual {
  const consumers = consumersOf(term.id, period)
  const carried = attributesOf(term.id)
  const attribute = carried.length === 0 ? null : attributes.find((candidate) => candidate.id === carried[0]) ?? null

  if (consumers.length === 0 || attribute === null) {
    return {
      hinges: `Nothing in the estate reads ${term.name} as at ${periodLabel(period)}. It rests on ${term.basis} and on no demand at all.`,
      otherwise: `Had even one report been asking for ${term.name}, this would have come back as a wording already in use and worth settling. As it stands, approving it adds an entry to the lexicon that nothing yet reads — which is a decision about the future rather than about the estate.`,
      turnsOn: lineageNodeId('term', term.id),
    }
  }

  if (consumers.length >= 3) {
    return {
      hinges: `${consumers.length} consumers already read ${attribute.name} under this wording, approved or not.`,
      otherwise: `Had no consumer been asking for ${attribute.name} as at ${periodLabel(period)}, this would have come back as a wording to leave in the queue rather than one to settle — nothing would be being read differently while it waited, so waiting would cost nothing.`,
      turnsOn: lineageNodeId('attribute', attribute.id),
    }
  }

  return {
    hinges: `${consumers.length} ${consumers.length === 1 ? 'consumer asks' : 'consumers ask'} for ${attribute.name} as at ${periodLabel(period)} — enough for the wording to matter, not enough to say the bank has settled on it.`,
    otherwise: `Had three or more been reading it, this would have come back as a wording in use whatever anybody decides, and approving would be a description of the estate rather than a choice about it.`,
    turnsOn: lineageNodeId('attribute', attribute.id),
  }
}

function proposalFor(term: Term, period: Period): Proposal {
  const consumers = consumersOf(term.id, period)
  const waiting = periodIndex(period) - recordIndex(term.requestedAt)

  return {
    id: `term-approval:${term.id}`,
    proposes: `Approve ${term.name} into the lexicon, as worded when it was proposed.`,
    basis: [
      { what: 'The basis stated on the term', detail: term.basis },
      {
        what: 'Waiting since',
        detail: `${recordDateLabel(term.requestedAt)} — ${waiting} ${waiting === 1 ? 'month' : 'months'} in the queue as at ${periodLabel(period)}.`,
      },
      {
        what: 'Already asked for by',
        detail:
          consumers.length === 0
            ? `No consumer, as at ${periodLabel(period)}.`
            : `${consumers.length} ${consumers.length === 1 ? 'consumer' : 'consumers'}, across ${attributesOf(term.id).length} ${attributesOf(term.id).length === 1 ? 'attribute' : 'attributes'} in the store.`,
      },
    ],
    confidence: confidenceOf(term.id, period),
    openQuestion: openQuestionOf(term),
    wouldChange: counterfactualFor(term, period),
    settles: { question: SETTLES.meaning, desk: DESKS.lexicon },
    effect: { kind: 'approve-term', termId: term.id },
  }
}

/** One proposal per term waiting for approval at the period. */
export function termApprovalProposals(period: Period, overlay?: TermOverlay): Proposal[] {
  return termsAwaitingApproval(period, overlay).map((term) => proposalFor(term, period))
}

/**
 * The proposal an id names, or null where the estate no longer makes it.
 *
 * Null rather than a throw, because ids arrive from a stored session and from
 * a URL: a proposal decided last week at a period this visitor is not standing
 * in is not a crash, it is a proposal that is not on offer here.
 */
export function proposalById(id: string, period: Period, overlay?: TermOverlay): Proposal | null {
  const [kind = '', termId = ''] = id.split(':')
  if (kind !== 'term-approval' || termId === '') return null
  if (!terms.some((term) => term.id === termId)) return null

  const term = termById(termId)
  if (!existsAsAt(term, period) || approvedAsAt(term, period, overlay)) return null

  return proposalFor(term, period)
}
