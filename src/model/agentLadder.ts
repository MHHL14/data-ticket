import type { Rung } from './types'

/**
 * THE LADDER — WHAT A MANAGEMENT TEAM IS ACTUALLY ASKING WHEN IT ASKS ABOUT AI.
 *
 * Agents do not differ in quality. They differ in **how deep into the process
 * they reach**, and that is the axis a room reasons about risk along, whether
 * or not anybody in it uses the word. An agent that finds a definition and one
 * that changes a register are not two points on a scale of ambition; they are
 * two entirely different conversations about what has to be true before either
 * is allowed to run.
 *
 * So the rung is a property of the capability, sitting in the catalogue beside
 * the size and the lever, and the six rungs and their risks live here. Six
 * numbers with no meaning attached would be a ranking; six numbers each
 * carrying the sentence that says why it is riskier than the one below is an
 * argument a room can disagree with, which is the point.
 *
 * **The risk is written out, never implied by the number.** A ladder drawn as
 * 1 to 6 invites the reading that 6 is best and 1 is beginner's work. The
 * opposite is true here: more of what this environment needs sits on the
 * bottom rung than on any other, and that rung is also the cheapest to build
 * and the one a supervisor will ask fewest questions about. Nobody has to say
 * that out loud if the screen counts it — which is why the ladder is rendered
 * with the places and the capabilities counted against each rung rather than
 * described.
 *
 * That sentence used to read *the bottom two rungs carry most of it*, and the
 * August selection is what changed it. Coverage analysis compared and nothing
 * else; its owner folded it into a control framework that also drafts an
 * evidence pack, and a capability is filed at the deepest rung it reaches, so
 * seven places moved up the ladder in a decision that was not about risk at
 * all. Delivery monitoring compared and nothing else too, in four more places
 * — and those did not move up, they left. The owners did not select it, and a
 * dropped capability's questions are declared nowhere rather than handed to
 * whichever survivor stands nearest. The figures moved and the sentence moved
 * with them, which is the whole reason the screen prints figures.
 *
 * **Rung 6 is empty, and being able to say so is most of why the ladder is
 * here.** *Does it change anything by itself?* is the first question a
 * sceptical room asks, and the honest answer is that nothing in this design
 * writes back to a register on its own authority. Empty is not a gap to be
 * filled later — it is the design, and a ladder that quietly stopped at five
 * would be hiding the answer to the only question everybody has.
 *
 * **This ordering is one person's, and the environment says so.** It is meant
 * to open the risk conversation, not to close it. An owner who puts their own
 * capability a rung lower, or two rungs higher, is giving you exactly what the
 * session came for — the same claim the t-shirt sizes make, about a different
 * axis.
 */

export interface LadderRung {
  rung: Rung
  /** The verb, in one word. What this agent does to what it is given. */
  name: string
  /** What the agent does, in the words somebody would use out loud. */
  what: string
  /**
   * Why this rung carries more risk than the one below it. Rendered, never
   * implied — a number on its own says nothing about what could go wrong.
   */
  risk: string
}

export const ladder: readonly LadderRung[] = [
  {
    rung: 1,
    name: 'Retrieving',
    what: 'finds and shows what is already there',
    risk: 'Almost none. It reads; it changes nothing and asserts nothing. The worst it can do is fail to find something, and a person who was going to look anyway is no worse off.',
  },
  {
    rung: 2,
    name: 'Comparing',
    what: 'flags a difference, a duplicate, a conflict',
    risk: 'Low. It points at two things and says they do not match — it does not say which is right. A false flag costs somebody a look; a missed one leaves things exactly as they are today.',
  },
  {
    rung: 3,
    name: 'Proposing',
    what: 'puts forward a term, a source, a rule',
    risk: 'Needs a human gate, and one that is real rather than a tick. A proposal that is approved without being read is the same as a change made without approval, and nothing on this rung can tell the difference.',
  },
  {
    rung: 4,
    name: 'Drafting',
    what: 'writes the artefact itself',
    risk: 'Needs review, not merely approval. An evidence pack or an agreement change is read by somebody outside the bank, and a reviewer who only checks that it exists has added a signature to something nobody read.',
  },
  {
    rung: 5,
    name: 'Orchestrating',
    what: 'runs several agents and hands the work between them',
    risk: 'Needs state and provenance before it needs anything else. When five steps run together, "what did it base that on" has to be answerable per step, and a run nobody can stop halfway is not a human-in-the-loop design whatever the slide says.',
  },
  {
    rung: 6,
    name: 'Writing back',
    what: 'changes a register on its own authority',
    risk: 'Only once everything above it is trusted, and nothing here is there yet. This rung is deliberately empty: no capability in this catalogue writes to a register without a person deciding first, and that is the design rather than a stage it has not reached.',
  },
]

export function rungByNumber(rung: Rung): LadderRung {
  const entry = ladder.find((candidate) => candidate.rung === rung)
  if (!entry) throw new Error(`Unknown rung: ${rung}`)
  return entry
}

/** The rung nothing in this catalogue reaches. Read from the ladder rather than typed, so it stops being true out loud. */
export const WRITE_BACK: Rung = 6

/**
 * The rung at the other end: it looks, and it reports what it found. Named
 * rather than written as a 1 wherever the argument about where the value sits
 * is made, because that argument is about *this rung* and not about the first
 * row of a list — and the day the ladder gains a rung below it, a 1 would
 * quietly start meaning something else.
 */
export const RETRIEVE: Rung = 1
