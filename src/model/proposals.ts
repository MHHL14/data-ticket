import type { Term } from './types'
import { terms, termById, approvedAsAt, existsAsAt, type TermOverlay } from './terms'
import { attributes } from './attributes'
import { useCasesForAttribute } from './requirements'
import { periodLabel, recordDateLabel, recordIndex, periodIndex, type Period } from './periods'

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
  const base = { proposalId: proposal.id, action, period, effect: proposal.effect }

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
