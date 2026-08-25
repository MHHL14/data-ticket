/**
 * WHAT KIND OF SOURCE CHANGE THIS IS, AND WHAT FOLLOWS FROM THAT.
 *
 * The dropdown at the top of *Define impact of a changing source* looks like a
 * severity dial and is not one. It is regulation-driven, and the two things it
 * settles are settled in opposite directions:
 *
 * **Where the data comes from is material; how much of it you use is a
 * notification.** Switching between internal, external and pooled is the change
 * a draft technical standard makes material — the provenance of the figure has
 * moved, and everything downstream now rests on a different party's controls.
 * Taking more of the same feed, or taking it fresher, drops to a lighter
 * category: nothing about where it comes from has changed.
 *
 * **Retiring a source is a different regime rather than a heavier one.** This
 * is the reading a dial forces and it is wrong. Retiring is an exit, lifecycle
 * and retention problem: a tested exit strategy, a named alternative, and the
 * handover of the data itself. None of those is what a materiality assessment
 * produces, and a screen that put retirement at the top of the same ladder
 * would send somebody to write an impact assessment when what they owe is an
 * exit plan. So the ladder holds three of the five and the other two sit beside
 * it — see `LADDER`, which is exactly the ones that can be climbed.
 *
 * **A schema change is change management, and a timing change asks for no
 * impact assessment at all** — it is a property of the service agreement, and
 * the honest thing to do with it is say so rather than walk somebody through an
 * assessment that has nothing to assess.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE THRESHOLD IS THE MOST HONEST FIELD OF THE EIGHT
 * ─────────────────────────────────────────────────────────────────────────
 *
 * There is no quantitative threshold anywhere in data regulation. The
 * operational-resilience regulation requires a risk assessment on *any major
 * change* and never defines *major*. What is genuinely required is that the
 * threshold **exists**, is **written down**, is **applied consistently**, and
 * that the classification is signed **four-eyes** — including, and this is the
 * half everybody drops, when the conclusion is that a criterion does *not*
 * apply. A timing change owes no assessment and still owes the signature,
 * because *we decided this one was out of scope* is precisely the conclusion
 * two people have to have reached.
 *
 * The only worked ladder that exists publicly gives two levels — a qualitative
 * list, or a quantitative threshold — and two rules the environment adopts
 * outright:
 *
 * - **One change may not be cut into smaller pieces.** A change sliced so that
 *   each slice falls under the line is refused rather than classified, which is
 *   the one place this module returns no regime at all.
 * - **In doubt the higher category holds.** Doubt is doubt about *which class
 *   it is*, so it lifts the two classes that sit off the ladder as well.
 *
 * Nothing here reads the estate. It is a rule out of the framework, taking the
 * class, two answers about how the change was framed, and the threshold this
 * bank registered.
 */

export type SourceChangeClass = 'another-source' | 'more-or-fresher' | 'schema' | 'timing' | 'retire'

export const SOURCE_CHANGE_CLASSES: readonly { id: SourceChangeClass; label: string }[] = [
  { id: 'another-source', label: 'A different source — internal, external or pooled' },
  { id: 'more-or-fresher', label: 'More, or more recent, out of the same source' },
  { id: 'schema', label: 'A change to the schema' },
  { id: 'timing', label: 'A change to the timing' },
  { id: 'retire', label: 'Retiring the source' },
]

/**
 * The regimes a change can fall under. Five, and only three of them are a
 * ladder — see `LADDER`.
 */
export type Regime = 'material' | 'notification' | 'change-management' | 'service-level' | 'exit'

/**
 * THE CLIMBABLE PART, HIGHEST FIRST.
 *
 * *In doubt the higher category holds* needs an order, and an order over all
 * five would have made retirement a severity. These three are the ones that are
 * genuinely more and less of the same thing: how materially the provenance of a
 * figure has moved. The service-level and exit regimes are different questions
 * with different artefacts, and they are not on it.
 */
export const LADDER: readonly Regime[] = ['material', 'notification', 'change-management']

const REGIME_LABELS: Record<Regime, string> = {
  material: 'Material',
  notification: 'A notification',
  'change-management': 'Change management',
  'service-level': 'A property of the service agreement',
  exit: 'An exit',
}

/**
 * WHAT EACH REGIME ACTUALLY ASKS FOR, AS THINGS RATHER THAN AS SENTENCES.
 *
 * Noun phrases on purpose. They are joined into one line above the table — see
 * `follows` — and three sentences where one clause would do is how a block's
 * finding turns into a paragraph nobody reads. Each of them names an artefact
 * somebody has to produce, which is the only test of whether it belongs here.
 */
const REQUIRES: Record<Regime, readonly string[]> = {
  material: [
    'a risk assessment before it takes effect',
    'the classification written down',
    'every consumer downstream warned far enough ahead to object first',
  ],
  notification: ['the consumers told what is arriving and from when', 'the reasoning for the lighter category written down'],
  'change-management': [
    'the schema change through the ordinary change process',
    'the feed definition and the delivery agreement brought back into step',
  ],
  'service-level': ['the new timing written into the service agreement, which is where timing lives'],
  exit: [
    'a tested exit strategy rather than one written down and never run',
    'a named alternative source, agreed before the retirement date',
    'handover of the data itself, including what has to be kept and for how long',
  ],
}

/** The list above as one clause, the way somebody would say it out loud. */
function joined(parts: readonly string[]): string {
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0]!
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

/**
 * WHY EACH CLASS FALLS WHERE IT DOES, AND WHERE THAT COMES FROM.
 *
 * The first two name the standard as a **draft** in the sentence a visitor
 * reads. That is not caution for its own sake: a draft technical standard is
 * not in force, and a screen saying flatly that switching source *is* material
 * would be claiming a requirement that does not yet exist — which is the one
 * thing this environment says it never does. What is true today is that a draft
 * makes it material and that the bank has to have drawn the line somewhere
 * itself, and both halves are on screen.
 */
const BECAUSE: Record<SourceChangeClass, string> = {
  'another-source':
    'Switching where the data comes from — between internal, external and pooled — is what a draft technical standard makes material: the provenance of every figure downstream has moved.',
  'more-or-fresher':
    'More, or more recent, out of the same source drops to a notification under that same draft: where it comes from has not moved, only how much of it you take.',
  schema:
    'A schema change is change management. What the figure means and where it comes from are untouched; what has moved is the shape it arrives in.',
  timing:
    'A timing change asks for no impact assessment at all. It is a property of the service agreement, and running an assessment over it would be an assessment with nothing to assess.',
  retire:
    'Retiring a source is an exit, lifecycle and retention problem rather than a heavier version of a material change — a different regime, with different artefacts.',
}

const REGIME_OF: Record<SourceChangeClass, Regime> = {
  'another-source': 'material',
  'more-or-fresher': 'notification',
  schema: 'change-management',
  timing: 'service-level',
  retire: 'exit',
}

/**
 * THE SIGNATURE, WHICH IS OWED ON EVERY OUTCOME INCLUDING THE ONES THAT OWE
 * NOTHING ELSE.
 *
 * One sentence, written once, so that no branch below can quietly leave it out
 * — which is exactly what happens in practice on the branch where nothing is
 * required.
 */
const FOUR_EYES =
  'Signed four-eyes, including where the conclusion is that a criterion does not apply.'

export interface Classification {
  /** The regime, or null where the classification is refused outright. */
  regime: Regime | null
  /** The regime in the words a person reads, or what the refusal is called. */
  label: string
  /** Why this and not another, in the words of the rule. */
  because: string
  /** What actually has to be done. Empty on a refusal, because nothing follows from a refused classification. */
  requires: readonly string[]
  /** The same list as the one line the screen prints. Empty on a refusal. */
  follows: string
  /** Why the classification was refused, or null. */
  refused: string | null
  /** Whether an impact assessment is owed at all. */
  assessmentOwed: boolean
  /** The signature, owed on every outcome. */
  fourEyes: string
  /** Which of the two levels the threshold puts this on, and what the rules do and do not give. */
  ladder: string
}

/** The registered threshold, as the bank holds it: a figure and the level it is read at. */
export interface RegisteredThreshold {
  amount: number
  unit: string
  basis: string
}

/**
 * WHICH OF THE TWO LEVELS THIS IS READ ON, AND WHAT THE RULES ACTUALLY GIVE.
 *
 * The sentence about the absent quantitative threshold is on both branches on
 * purpose. A screen that only said it where no threshold was registered would
 * read, on the ordinary path, as though the registered figure came from
 * somewhere — and where it came from is this bank, which is the whole point of
 * the field.
 */
function ladderFor(threshold: RegisteredThreshold | null): string {
  const where =
    threshold === null
      ? 'on the qualitative list, because this bank has registered no threshold'
      : `against the threshold this bank registered — ${threshold.amount.toLocaleString('en-GB')} ${threshold.unit}, ${threshold.basis.replace('-', ' ')}`

  return `Read ${where}: no quantitative threshold exists anywhere in data regulation, and what is required is that one exists, is written down and is applied consistently.`
}

export function classify(input: {
  class: SourceChangeClass
  /** Whether this is one slice of a larger change being classified separately. */
  partOfALargerChange: boolean
  /** Whether the person is unsure which class it is. */
  inDoubt: boolean
  /** What the bank registered, or null where it has registered none. */
  threshold: RegisteredThreshold | null
}): Classification {
  const ladder = ladderFor(input.threshold)

  /*
    REFUSED BEFORE ANYTHING ELSE IS READ.

    Splitting is the way a threshold gets ducked, and it is ducked precisely by
    somebody who is *not* in doubt about the classification of each slice. So
    the refusal is read first: a slice that is also doubtful is still a slice,
    and lifting it to the higher category would have classified the very thing
    that may not be classified.
  */
  if (input.partOfALargerChange) {
    return {
      regime: null,
      label: 'Not classified',
      because:
        'This is one part of a larger change that is being classified separately, and one change may not be cut into smaller pieces so that each piece falls under the line.',
      requires: [],
      follows: '',
      refused:
        'One change may not be cut into smaller pieces. Classify the whole change, once, and this piece falls out of that classification rather than carrying one of its own.',
      assessmentOwed: true,
      fourEyes: FOUR_EYES,
      ladder,
    }
  }

  const regime = input.inDoubt ? LADDER[0]! : REGIME_OF[input.class]

  return {
    regime,
    label: REGIME_LABELS[regime],
    because: input.inDoubt
      ? `The class is in doubt, and in doubt the higher category holds — so this is read as ${REGIME_LABELS[LADDER[0]!].toLowerCase()} rather than as what was selected.`
      : BECAUSE[input.class],
    requires: REQUIRES[regime],
    follows: `What follows: ${joined(REQUIRES[regime])}.`,
    refused: null,
    /* Only the service-level regime owes none, and doubt has already lifted anything doubtful off it. */
    assessmentOwed: regime !== 'service-level',
    fourEyes: FOUR_EYES,
    ladder,
  }
}
