import type { CriticalityRating } from './issueRegister'

/**
 * THE MANUAL-STEP DOSSIER — FULLY SPECIFIED, AND NO TOOL PRODUCES IT.
 *
 * Everything else a lineage dossier needs can, in principle, be scraped out of
 * a catalogue: the path, the identifiers, the owners, the currency of it. This
 * cannot. §6.8 specifies it per step — **appropriateness · criticality · a
 * remediation plan · traced in the flow and ranked by complexity and relevance
 * · four eyes, audit trail, overrides, sign-off — with an exit condition** —
 * and it exists nowhere, in any bank, as a thing you can ask a system for. It
 * is a concrete, testable schema that falls out of nothing, which is precisely
 * why it is the part worth building.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE EXIT CONDITION IS THE FIELD THAT CHANGES THE CONVERSATION
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Manual work is treated as **temporary**. Not as a fact of life, not as a
 * risk to be monitored for ever — temporary, with a stated condition under
 * which it stops. Every one of the manual steps in this estate has been running
 * for years; one of them has run since before the record opened. Written into a
 * register with a monitoring frequency beside it, that is a permanent
 * arrangement wearing a control's clothes. Written with an exit condition, it
 * is a piece of work with an end, and somebody can be asked when.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHAT THIS FILE REFUSES TO SAY
 * ─────────────────────────────────────────────────────────────────────────
 *
 * **Criticality is never computed.** §9 forbids it in as many words, and every
 * organisation that has tried to build a formula for it abandoned the formula.
 * What is printed is the rating the bank registered, named as the bank's own
 * judgement; where it registered none, the cell says nobody rated it rather
 * than falling back on something derived.
 *
 * **A step nobody wrote down cannot be judged appropriate.** That is not
 * severity, it is arithmetic: appropriateness is a judgement about what the
 * step does, and what an undocumented step does is exactly the thing nobody can
 * state. So the answer is *no*, with the reason, and the remediation plan
 * starts one step earlier than it would otherwise — write it down first,
 * because nothing can replace a step nobody has described.
 *
 * **None of the four controls is claimed.** Four eyes, an audit trail,
 * overrides and a sign-off are named because §6.8 names them, and every step in
 * this estate reports all four as unrecorded — because nothing here holds any
 * of them. A column that quietly said nothing would read as a column that had
 * checked and found nothing wrong, which is the opposite of the truth.
 *
 * Nothing in this file reads the estate. It takes steps and gives back rows.
 */

/** The six, in §6.8's own order — which runs from what it is to when it stops. */
export const MANUAL_STEP_DOSSIER_FIELDS = [
  'The step, and where in the flow',
  'Appropriate',
  'Criticality',
  'Remediation plan',
  'Four eyes · audit trail · overrides · sign-off',
  'Exit condition',
] as const

export interface ManualStep {
  id: string
  name: string
  /** Whether anybody ever wrote down what it does. */
  documented: boolean
  /** What it reads, named. Its count is half of the complexity ranking. */
  inputs: readonly string[]
  /** What it lands in, named. The exit condition is a statement about this. */
  output: string
  /** How far back along the path it sits, so the dossier is traced in the flow. */
  depth: number
  /** What this bank rated the element it feeds. Never derived — see the head of this file. */
  rating: CriticalityRating
  /** Whether the element it feeds is one the bank registered as critical. */
  critical: boolean
}

export interface DossierEntry {
  step: ManualStep
  cells: readonly string[]
  complexity: number
  relevance: number
}

/** The ratings that put a step above the rest of the queue. */
const WEIGHS: Record<CriticalityRating, number> = {
  critical: 3,
  important: 2,
  significant: 1,
  unimportant: 0,
  'not rated': 0,
}

/**
 * HOW TANGLED IT IS, WHICH IS THE HALF OF THE RANKING THAT IS ABOUT THE WORK.
 *
 * What it joins, and whether anybody described it. A step reading five products
 * is a harder thing to replace than one reading a register, and a step nobody
 * wrote down is harder again — the replacement has to be specified before it
 * can be built.
 */
function complexityOf(step: ManualStep): number {
  return step.inputs.length + (step.documented ? 0 : 1)
}

/** And how much it matters, which is the bank's judgement rather than this file's. */
function relevanceOf(step: ManualStep): number {
  return WEIGHS[step.rating] + (step.critical ? 1 : 0)
}

/**
 * THE DOSSIER, RANKED BY RELEVANCE THEN COMPLEXITY.
 *
 * Relevance first because a queue somebody works down should start where the
 * damage is, and complexity second because at equal damage the tangled one is
 * the one that will not be done in a fortnight and therefore has to be started
 * now. Ties fall back on the step's own id, so two runs of this never come back
 * in different orders — a dossier that reshuffled between two readings would be
 * a dossier nobody could refer to by row.
 */
export function dossierFor(steps: readonly ManualStep[]): DossierEntry[] {
  return steps
    .map((step) => ({
      step,
      complexity: complexityOf(step),
      relevance: relevanceOf(step),
      cells: cellsFor(step),
    }))
    .sort(
      (left, right) =>
        right.relevance - left.relevance ||
        right.complexity - left.complexity ||
        left.step.id.localeCompare(right.step.id),
    )
}

function cellsFor(step: ManualStep): string[] {
  return [
    `${step.name} — ${step.depth} ${step.depth === 1 ? 'step' : 'steps'} back along the path`,
    step.documented
      ? 'Interim, and written up. Off the platform is not the same as unknown.'
      : 'No. Nobody wrote down what it does, so nobody can say whether it is the right thing to be doing.',
    step.rating === 'not rated'
      ? 'Nobody has rated the element this feeds. It is a judgement somebody has to make and no formula produces it.'
      : `“${step.rating}”, as this bank rated the element it feeds. A judgement it made and can defend, not a figure anything here worked out.`,
    step.documented
      ? `Move what it does into the platform, reading ${listed(step.inputs)}.`
      : `Write down what it does first — nothing can replace a step nobody has described — then move it into the platform, reading ${listed(step.inputs)}.`,
    'None of the four is recorded for this step. Nothing in this estate holds a second pair of eyes, a trail of what was changed, a record of an override or a signature.',
    /*
      What it reads is named one column to the left, in the remediation plan.
      Repeating it here made the narrowest column on the widest note four lines
      taller than every other cell in the row, for a list a reader had already
      met.
    */
    step.documented
      ? `It stops when ${step.output} is produced inside the platform. Until then it runs at every close, by hand.`
      : `It stops when ${step.output} is produced inside the platform — which cannot begin until what it does is written down.`,
  ]
}

function listed(what: readonly string[]): string {
  if (what.length === 0) return 'nothing this record names'
  if (what.length === 1) return what[0]!
  return `${what.slice(0, -1).join(', ')} and ${what[what.length - 1]}`
}
