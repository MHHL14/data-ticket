/**
 * DESIGN AGAINST OPERATING EFFECTIVENESS, WHICH IS THE WHOLE OF CONTROL
 * TESTING AND THE ONE THING AN EVIDENCE SCREEN GETS WRONG QUIETLY.
 *
 * Two questions are asked of every control and they are not the same question.
 * **Is it the right control** — does the framework ask for the things that
 * would actually catch the failure it exists to catch. And **did it run** —
 * over the period, at every book, with somebody able to show what it found.
 * The first may be settled by a single walk-through; the second never may, and
 * that asymmetry is not a nicety. It is the difference between a control that
 * looks good on paper and a control that held.
 *
 * The failure this file exists to prevent is reading one answer off the
 * other's evidence, in either direction, and both directions are tempting.
 * A control whose checks passed every month all year still tells you nothing
 * about whether the framework asks for the right checks — it may be asking for
 * three and getting two, and the two it gets may be the easy ones. And a
 * framework that asks for exactly the right things tells you nothing about
 * whether anybody ran them. So `concludesDesign` is handed no run, ever, and
 * `concludesOperation` is handed no framework: neither *can* read the other's
 * evidence, because neither is given it. A rule expressed as a signature is a
 * rule that cannot be broken by accident on a Thursday afternoon.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE HIERARCHY, WHICH IS ORDERED AND WHOSE BOTTOM RUNG IS NOT EVIDENCE
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Enquiry < observation < inspection of documents < **reperformance**, with
 * the hard rule beside it: *enquiry alone is never sufficient*. Asking the
 * person who runs the control whether the control runs is the cheapest thing
 * an auditor can do and it is the one thing that settles nothing — and it is
 * exactly what a screen reporting *the control owner confirms this operates*
 * would be putting in front of somebody as proof.
 *
 * What this estate can reach is worth saying plainly, because it is better
 * than a real bank's usually is and worse in one specific place. The runs are
 * held per check per book per month, so a reader can **reperform** the check
 * from the record rather than take anybody's word for it. What cannot be
 * reperformed is the **figure**: no snapshot of a close is held anywhere in
 * this bank, so nothing can put the number as it was reported beside the
 * number as it would recompute. See `derive/prove.ts`, which says the same
 * thing where it is drawn.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND AN ITEM YOU CANNOT TEST IS A DEVIATION
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The line that costs the most to leave out. A sample item that could not be
 * tested — the check did not run, the evidence was never kept, nothing stood
 * over the element at all — is not set aside and it does not shrink the
 * population. It counts as a **deviation**, because the conclusion has to be
 * drawn over what you set out to test rather than over what happened to be
 * testable. Every dashboard in this trade reports *N could not run* in a third
 * column beside *passed* and *deviated*, which reads as a neutral outcome and
 * is not one.
 *
 * Nothing in this file reads the estate. It takes counts and gives verdicts.
 */

/** Which of the two questions is being asked. */
export type Testing = 'design' | 'operating'

/** The two, with the words a person chooses between. */
export const TESTING: readonly { id: Testing; label: string }[] = [
  { id: 'design', label: 'Whether it is the right control' },
  { id: 'operating', label: 'Whether it actually ran' },
]

export function isTesting(id: string): id is Testing {
  return TESTING.some((entry) => entry.id === id)
}

/**
 * The four kinds of evidence, weakest first. The order is the substance: it is
 * what makes *we asked and they said yes* rankable against *we did it again
 * ourselves* rather than both being ticks in a box.
 */
export const EVIDENCE_LADDER = ['enquiry', 'observation', 'inspection of documents', 'reperformance'] as const

export type EvidenceKind = (typeof EVIDENCE_LADDER)[number]

export function rankOf(kind: EvidenceKind): number {
  return EVIDENCE_LADDER.indexOf(kind)
}

/** The strongest rung anything reached, or nothing at all where there is no evidence. */
export function highestOf(kinds: readonly EvidenceKind[]): EvidenceKind | null {
  if (kinds.length === 0) return null
  return [...kinds].sort((left, right) => rankOf(right) - rankOf(left))[0]!
}

/**
 * Whether what is here can carry a conclusion at all.
 *
 * One rule and it is the source's own: enquiry alone never suffices. Anything
 * above it does — a hierarchy whose upper three rungs each needed their own
 * threshold would be this file inventing an audit methodology, which is not
 * what §6.7 records.
 */
export function sufficient(kinds: readonly EvidenceKind[]): boolean {
  const highest = highestOf(kinds)
  return highest !== null && rankOf(highest) > rankOf('enquiry')
}

export interface Conclusion {
  /** Whether the question asked can be answered from what is here at all. */
  reached: boolean
  /** Effective, not effective, or the reason nothing may be concluded. One cell. */
  verdict: string
  /** The argument, and what the other question's evidence could not have settled. */
  detail: string
}

/**
 * WHAT A DESIGN CONCLUSION IS ALLOWED TO SEE.
 *
 * The framework and nothing else: how many stand over the element, how many
 * checks between them they insist on, and which of those checks nothing on the
 * element provides. No run appears here and none ever may — see the head of
 * this file.
 */
export interface DesignSeen {
  frameworks: number
  required: number
  /** The required categories nothing on the element provides, by name. */
  missing: readonly string[]
}

const WALKTHROUGH =
  'A design is settled by one walk-through: read what the framework insists on against what is written, and either the checks that would catch the failure exist or they do not. Nothing in the month’s runs could have settled it: an operation that ran clean all year may still be operating two of the three checks that matter, and passing the two says nothing about the third.'

export function concludesDesign(seen: DesignSeen): Conclusion {
  if (seen.frameworks === 0) {
    return {
      reached: false,
      verdict: 'cannot be tested',
      detail: `There is no framework here to read, so there is no design to conclude on. That is not a gap in the population: an item you cannot test counts as a deviation, and it is counted as one. ${WALKTHROUGH}`,
    }
  }

  if (seen.missing.length > 0) {
    return {
      reached: true,
      verdict: `not effective — ${seen.missing.length} of ${seen.required} unwritten`,
      detail: `The ${seen.frameworks === 1 ? 'framework' : 'frameworks'} standing over this insist on ${seen.required} ${seen.required === 1 ? 'kind of check' : 'kinds of check'}, and nothing on the element provides ${listed(seen.missing)}. ${WALKTHROUGH}`,
    }
  }

  return {
    reached: true,
    verdict: `effective — ${seen.required} of ${seen.required} written`,
    detail: `Everything the ${seen.frameworks === 1 ? 'framework insists' : 'frameworks insist'} on is written against this element. ${WALKTHROUGH}`,
  }
}

/**
 * AND WHAT AN OPERATING CONCLUSION IS ALLOWED TO SEE.
 *
 * The runs, the range they were drawn over, and the evidence that was
 * reachable. No framework appears here, for the same reason in the other
 * direction: a complete framework is not a control that ran.
 */
export interface OperationSeen {
  /** How many closes the sample was drawn over. One is a walk-through. */
  closes: number
  /** Items tested — one check at one book at one close. */
  items: number
  deviated: number
  /** Items that could not be tested. Counted as deviations, never set aside. */
  untestable: number
  evidence: readonly EvidenceKind[]
}

const NEVER_ONE =
  'An operation is a claim about a period rather than about a moment, and one close is a walk-through wearing a date. A design may be concluded from a single pass; this never may. What the framework asks for could not have settled it either — asking for the right checks is not running them.'

/** An item you could not test counts as a deviation. The one arithmetic, in one place. */
export function deviationsCounted(seen: { deviated: number; untestable: number }): number {
  return seen.deviated + seen.untestable
}

export function concludesOperation(seen: OperationSeen): Conclusion {
  if (!sufficient(seen.evidence)) {
    /*
      Two different nothings, and telling them apart is the point. *Enquiry
      only* is the trap: there is a person who will tell you the control runs,
      and taking their word is the one thing the hierarchy forbids. *No evidence
      at all* is not a trap, it is an absence — there is not even an account to
      be tempted by — and reporting it as enquiry would credit the pack with a
      conversation that never happened.
    */
    const said = seen.evidence.length === 0 ? 'no evidence at all' : 'enquiry only'

    return {
      reached: false,
      verdict: said,
      detail: `${
        seen.evidence.length === 0
          ? 'Nothing here is reachable to test against — not a run, not a document, not so much as somebody’s account of what happens.'
          : 'The strongest thing reachable here is somebody’s account of what happens, and enquiry alone is never sufficient — for any period, however long.'
      } ${NEVER_ONE}`,
    }
  }

  if (seen.closes < 2) {
    return {
      reached: false,
      verdict: 'not from one close',
      detail: NEVER_ONE,
    }
  }

  if (seen.items === 0) {
    return {
      reached: false,
      verdict: 'nothing ran to test',
      detail: `Not one item was testable across the ${seen.closes} closes sampled. A month with nothing to test is not a month that passed, and reporting it as one is how an unguarded element comes to look like a clean one. ${NEVER_ONE}`,
    }
  }

  const failed = deviationsCounted(seen)

  if (failed === 0) {
    return {
      reached: true,
      verdict: `effective over ${seen.closes} closes`,
      detail: `${seen.items} items tested across ${seen.closes} closes, every one of them testable and none of them deviating. That is a statement about operation and about nothing else: whether the design asks for the right checks is a separate question, settled by reading the framework rather than by reading this. ${sufficientlySays(seen.evidence)}`,
    }
  }

  return {
    reached: true,
    verdict: `not effective — ${failed} of ${seen.items}`,
    detail: `${seen.items} items tested across ${seen.closes} closes${
      seen.untestable === 0
        ? `, ${seen.deviated} of them deviating.`
        : `. ${seen.deviated} deviated and ${seen.untestable} could not be tested at all — and an item you cannot test counts as a deviation rather than as a gap, so the ${failed} are counted together.`
    } Whether the design asks for the right checks is a separate question and is not answered here. ${sufficientlySays(seen.evidence)}`,
  }
}

/** What the conclusion actually rests on, named by its rung. */
function sufficientlySays(evidence: readonly EvidenceKind[]): string {
  const highest = highestOf(evidence)
  return highest === null
    ? ''
    : `The strongest evidence behind it is ${highest}${highest === 'reperformance' ? ', which is the top of the hierarchy — the check was done again from the record rather than taken on anybody’s word.' : ', and enquiry alone would never have been enough.'}`
}

function listed(what: readonly string[]): string {
  if (what.length === 0) return 'nothing'
  if (what.length === 1) return `a ${what[0]} check`
  return `${what.slice(0, -1).join(', ')} or ${what[what.length - 1]} checks`
}
