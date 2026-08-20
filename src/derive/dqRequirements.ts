import type { Attribute } from '../model/types'
import { attributeById, findAttribute } from '../model/attributes'
import { controlsForAttribute, regimeLabel, whyNoControlAsAt } from '../model/controls'
import { saysWhyNoControl } from './coverageOfControls'
import { rulesForAttributeAsAt } from '../model/dqRules'
import { approvedAsAt, termById, type TermOverlay } from '../model/terms'
import { lineageNodeId } from '../model/nodeIds'
import { DESKS, SETTLES, type Confidence, type Counterfactual, type Proposal } from '../model/proposals'
import { periodLabel, type Period } from '../model/periods'

/**
 * WHICH QUALITY DEMANDS FOLLOW FROM A DEFINITION, AND WHAT IS PROPOSED ABOUT
 * THEM.
 *
 * The drafting itself moved here from `actions/shared.ts`, unchanged, for one
 * reason: the proposal has to be built out of the same branch that produced the
 * check. A proposal written beside the drafting rather than out of it would go
 * on saying *no lexicon term names this* months after somebody had approved
 * one — which is the exact failure the counterfactual exists to prevent, made
 * by the code that carries the counterfactual.
 *
 * **Nothing here is drafted out of prose.** A check is proposed because of
 * something the record says about the datum: that it is derived, that it is
 * critical, that a term is defined for it at all, that something already
 * arrives for it. An agent that read the sentence of a definition and produced
 * a rule from it would be claiming a language model this environment does not
 * have.
 *
 * **And nothing here writes a rule.** Rung six of the ladder is empty. What an
 * accepted draft does is put the check on the control owner's desk, which is
 * whose signature it needs and where the wait is.
 */

/* ------------------------------------------------- drafting quality checks */

/**
 * THE CHECKS THAT FOLLOW FROM A DEFINITION AND A CRITICALITY.
 *
 * Spec §5.4's Change action in one function, and the requirements block's
 * quality agent reads the same one — because *which quality demands follow from
 * this* is one question, and two implementations of it would eventually give a
 * requirement two different regimes depending on which screen somebody asked
 * from.
 */
export interface DraftCheck {
  category: 'completeness' | 'validity' | 'consistency' | 'timeliness' | 'plausibility'
  checks: string
  /** What in the record put this check on the list. */
  because: string
}

export function draftChecks(attribute: Attribute, alreadyChecked: readonly string[]): DraftCheck[] {
  const drafted: DraftCheck[] = []
  const term = attribute.orphan ? null : termById(attribute.termId)

  drafted.push({
    category: 'completeness',
    checks: `Every instrument in scope carries a value for ${attribute.name.toLowerCase()} at the reporting reference date.`,
    because:
      'Completeness follows from the requirement itself rather than from the definition: a datum asked for at a reference date either arrived for every row or it did not, and that is checkable before anybody has agreed what it means.',
  })

  if (term !== null) {
    drafted.push({
      category: 'validity',
      checks: `Every value falls inside what “${term.name}” admits, on the wording in force at the reporting date.`,
      /*
        "A definition somebody signed" is what this used to say, and on a datum
        whose term has sat in the approval queue for three years it was flatly
        untrue — printed two lines above a card saying nobody had agreed the
        wording. Whether anybody has signed it is the proposal's business, where
        it decides the confidence; what is true either way is that the lexicon
        states a reading and a convention states nothing.
      */
      because: `The lexicon holds a wording for ${term.name.toLowerCase()}, so a value outside that reading is wrong against a stated definition rather than against a convention somebody assumed.`,
    })
  }

  if (attribute.derived) {
    drafted.push({
      category: 'consistency',
      checks: `Recomputing ${attribute.name.toLowerCase()} from its inputs reproduces the delivered value, within the tolerance the calculation owner sets.`,
      because:
        'It is a computed value, so it is never better than what it is computed from — and a change at the source moves the inputs without moving the derivation, which is the failure that surfaces as a reconciliation break months later.',
    })
  }

  if (attribute.cde) {
    drafted.push({
      category: 'timeliness',
      checks: `It arrives before the close it is reported at, for every entity in scope, and a late arrival is reported as late rather than absorbed.`,
      because:
        'It is a critical data element, so it inherits the attestation cycle of the returns that read it — and an attestation over a figure that arrived after the close was struck attests to the wrong month.',
    })
  }

  if (term === null) {
    drafted.push({
      category: 'plausibility',
      checks: `Values move within the range the previous twelve closes established, and a step outside it is reported rather than smoothed.`,
      because:
        'No lexicon term names this, so nothing can be validated against a definition. What is left is the shape of the data over time, which is the only check available where the meaning has never been settled — and saying so is better than proposing a validity rule against nothing.',
    })
  }

  return drafted.filter((check) => !alreadyChecked.includes(check.category))
}

/**
 * The checks this datum still wants, as at the period.
 *
 * Filtered against the checks in force *then* rather than the checks that exist
 * at all: an element with a validity rule written in 2025 was unguarded in
 * 2023, and drafting against today's catalogue would answer a question about
 * March with June's answer.
 */
export function dqDrafts(attributeId: string, period: Period): DraftCheck[] {
  const attribute = findAttribute(attributeId)
  if (attribute === null) return []

  return draftChecks(
    attribute,
    rulesForAttributeAsAt(attributeId, period).map((rule) => rule.category),
  )
}

/* ------------------------------------------------------- and the proposals */

/**
 * WHAT THIS CANNOT SAY ABOUT A CHECK IT DRAFTS.
 *
 * It would pass or it would not, and this environment holds no data — only the
 * record of what ran and what that found. So a check drafted here has never
 * been run against a single row, and an agent that implied it knew the answer
 * would be inventing the one figure a control owner would plan against.
 */
const NEVER_RUN =
  'Whether it would pass, and how many rows would fail if it did not. This environment holds the record of what ran and what it found, and no data of its own — so a check drafted here has never been run against a single row, and nothing here can tell a control owner what writing it would surface.'

const TOLERANCE =
  'What tolerance a recomputation should be held to. That is the calculation owner’s to set and nothing in this estate records it, so the check is drafted with the tolerance left open rather than with a number invented to fill it.'

const NO_DEFINITION =
  'What the values are supposed to mean. Nothing names this datum, so there is no reading to check against and no way from here to tell an unusual value from a wrong one — which is why what is drafted watches the shape of the data rather than its meaning.'

function questionFor(draft: DraftCheck): string {
  if (draft.category === 'consistency') return `${TOLERANCE} ${NEVER_RUN}`
  if (draft.category === 'plausibility') return `${NO_DEFINITION} ${NEVER_RUN}`
  return NEVER_RUN
}

/**
 * How sure, and on what grounds — read out of the same branch that drafted the
 * check.
 *
 * The validity check is the one that moves: a check written against a wording
 * the bank has agreed is a control, and the same check written against a
 * wording still in the approval queue is a placeholder that will have to be
 * rewritten if the definition moves. That is a fact a visitor can change two
 * clicks away, in the approval queue, and this reads it through the overlay so
 * that it does.
 */
function confidenceFor(draft: DraftCheck, attribute: Attribute, period: Period, settled: boolean): Confidence {
  if (draft.category === 'validity') {
    return settled
      ? {
          level: 'high',
          because: `The wording of ${termById(attribute.termId).name.toLowerCase()} is in force as at ${periodLabel(period)}, so a value outside it is wrong against a definition the bank is bound by rather than against a convention somebody assumed.`,
        }
      : {
          level: 'medium',
          because: `Nobody has approved the wording of ${termById(attribute.termId).name.toLowerCase()} as at ${periodLabel(period)}. The check can be written and it would be written against a definition that may still move, which makes it a placeholder until the term is settled.`,
        }
  }

  if (draft.category === 'plausibility') {
    return {
      level: 'low',
      because:
        'No term names this datum, so there is nothing to validate against and what is drafted watches the shape of the data instead. It is the weakest check in the catalogue and it is the only one available here, which is worth saying rather than dressing up.',
    }
  }

  if (draft.category === 'consistency') {
    return {
      level: 'medium',
      because:
        'It is a computed value, so a recomputation is the right check and the tolerance it is held to is not recorded anywhere here. A check with an open tolerance is worth drafting and is not worth signing until somebody sets one.',
    }
  }

  if (draft.category === 'timeliness') {
    return {
      level: 'high',
      because: `${attribute.name} is registered as a critical data element, so it inherits the attestation cycle of the returns reading it. What arrives after a close was struck cannot be attested to for that close, whatever else is true of it.`,
    }
  }

  return {
    level: 'high',
    because:
      'Completeness follows from the requirement rather than from the definition: a datum asked for at a reference date either arrived for every row or it did not, and that is checkable before anybody has agreed what it means.',
  }
}

/**
 * WHAT THIS CHECK TURNED ON.
 *
 * The same branch that drafted it, read the other way round — which is the
 * whole argument for building it here. Each category is on the list because of
 * one thing the record says about the datum, and the counterfactual names that
 * thing and says what would have been drafted instead without it.
 */
function counterfactualFor(
  draft: DraftCheck,
  attribute: Attribute,
  period: Period,
  settled: boolean,
): Counterfactual {
  if (draft.category === 'validity') {
    const term = termById(attribute.termId)
    return settled
      ? {
          hinges: `${term.name} is approved and in force as at ${periodLabel(period)}, so ${attribute.name} has a reading the bank is bound by.`,
          otherwise: `Had the wording still been sitting in the approval queue, this would have come back as a check to write against a definition that may still move — worth drafting, not worth signing — and if no term had named it at all, a plausibility check against the last twelve closes would have been drafted in its place.`,
          turnsOn: lineageNodeId('term', term.id),
        }
      : {
          hinges: `${term.name} is in the lexicon as a wording nobody has approved as at ${periodLabel(period)}.`,
          otherwise: `Had it been approved, this same check would have been a control written against a definition the bank is bound by rather than a placeholder against one that may still move. Approving it is two clicks away, in the approval queue, and it changes what this proposal is.`,
          turnsOn: lineageNodeId('term', term.id),
        }
  }

  if (draft.category === 'plausibility') {
    return {
      hinges: `No lexicon term names ${attribute.name}. It arrives every month and nothing anywhere settles what it means.`,
      otherwise: `Had a term named it, a validity check against that wording would have been drafted instead and this one would have been the weaker second choice rather than the only thing on offer.`,
      turnsOn: lineageNodeId('attribute', attribute.id),
    }
  }

  if (draft.category === 'consistency') {
    return {
      hinges: `${attribute.name} is computed rather than delivered, so what arrives is only ever as good as what it was computed from.`,
      otherwise: `Had it arrived as it stands from a register, there would be nothing to recompute and no consistency check to write — the question would have been whether the register is right, which is a sourcing question and not a quality one.`,
      turnsOn: lineageNodeId('attribute', attribute.id),
    }
  }

  if (draft.category === 'timeliness') {
    return {
      hinges: `${attribute.name} is registered as a critical data element as at ${periodLabel(period)}.`,
      otherwise: `Had it not been, it would inherit no attestation cycle and when it arrived would be an operational matter rather than a control — nothing would be attested over it, so nothing would be attested to the wrong month.`,
      turnsOn: lineageNodeId('attribute', attribute.id),
    }
  }

  return {
    hinges: `Nothing checks whether ${attribute.name} arrives for every row in scope as at ${periodLabel(period)}.`,
    otherwise: `Had a completeness check already been written, nothing would be drafted here at all and the coverage analysis would count this element as guarded on that count — which is the answer this question is happiest to give.`,
    turnsOn: lineageNodeId('attribute', attribute.id),
  }
}

/** What already stands over it, as the line of the basis a reader checks first. */
function standingOver(attributeId: string, period: Period): string {
  const rules = rulesForAttributeAsAt(attributeId, period)
  const controls = controlsForAttribute(attributeId)
  const why = whyNoControlAsAt(attributeId, period)

  const checks =
    rules.length === 0
      ? `No quality check stands over it as at ${periodLabel(period)}.`
      : `${rules.length} ${rules.length === 1 ? 'check stands' : 'checks stand'} over it as at ${periodLabel(period)}: ${rules.map((rule) => rule.category).join(' · ')}.`

  const frameworks =
    controls.length === 0
      ? `No control framework claims it.${why === null ? '' : ` ${saysWhyNoControl(why)}`}`
      : `${controls.map((control) => regimeLabel(control.regime)).join(' · ')} ${controls.length === 1 ? 'claims' : 'claim'} it, so this check would inherit that regime and the attestation cycle behind it.`

  return `${checks} ${frameworks}`
}

/**
 * One proposal per check this datum still wants, in the order they are drafted.
 *
 * One per category and never one for the lot, because a category is what the
 * coverage analysis counts by and what a control owner signs: a single
 * proposal covering five checks would be a decision nobody could take
 * partially, which is exactly what a person reviewing a drafted regime does.
 */
export function dqCheckProposals(attributeId: string, period: Period, overlay?: TermOverlay): Proposal[] {
  const attribute = findAttribute(attributeId)
  if (attribute === null) return []

  const settled = attribute.orphan ? false : approvedAsAt(termById(attribute.termId), period, overlay)

  return dqDrafts(attributeId, period).map((draft) => ({
    id: `dq-check:${attributeId}:${draft.category}`,
    proposes: `Write the ${draft.category} check that follows from what the record says about ${attribute.name.toLowerCase()}: ${draft.checks}`,
    basis: [
      { what: 'Why this one, and not one somebody thought of', detail: draft.because },
      { what: 'What already stands over it', detail: standingOver(attributeId, period) },
      {
        what: 'What the record says about the datum',
        detail: `${attribute.cde ? 'A critical data element' : 'Not a critical element'}, ${attribute.derived ? 'computed rather than delivered' : 'delivered as it stands'}, ${
          attribute.orphan
            ? 'and named by no lexicon term'
            : `carrying ${termById(attribute.termId).name.toLowerCase()}, ${settled ? 'whose wording is in force' : 'whose wording nobody has agreed yet'}`
        }.`,
      },
    ],
    confidence: confidenceFor(draft, attribute, period, settled),
    openQuestion: questionFor(draft),
    wouldChange: counterfactualFor(draft, attribute, period, settled),
    settles: { question: SETTLES.quality, desk: DESKS.control },
    effect: { kind: 'settle-check', attributeId, category: draft.category },
    /*
      Nothing is written by deciding it, and the verbs say so. "Accept" over a
      button that puts a draft on a desk would read as though the check were now
      running, which is the one impression a quality screen must never leave.
    */
    wording: {
      accept: 'Put it on the control owner’s desk',
      adjust: 'Put it there on different wording',
      reject: 'Leave it undrafted',
      askAdjust: 'What should the check say instead?',
      askReject: 'Why should nothing stand over this?',
      decided: {
        accept: 'You put this check on a desk',
        adjust: 'You put it there on your own wording',
        reject: 'You left it undrafted',
      },
    },
  }))
}
