import type { ActionKnows, HandoverItem, ResultNote } from '../model/actions'
import type { LineageWalk } from '../derive/lineage'
import type { Answers } from '../model/fields'
import { prefill, whatOnlyYouKnow } from '../model/bankProfile'
import { entityById } from '../model/entities'
import type { CriticalityRating } from '../model/issueRegister'

/**
 * WHAT THE EIGHT CHAINS SHARE, AND NOTHING ELSE.
 *
 * Three kinds of thing only: how a situation gets its *what only you know*
 * block, how a declaration reads one of those registered answers back, and how
 * an item in a handover is written down. Everything else is each situation's
 * own, because every attempt in this project to share the *substance* between
 * two screens has ended with one of them quietly answering the other's
 * question.
 *
 * The readers grow as the eight are built and that is the point of them: two
 * situations reading *what did this bank register as critical* in two places
 * would eventually disagree about what an unanswered field means, and the
 * disagreement would show up as one screen rating an element and another
 * saying nobody had.
 */

/**
 * THE BLOCK OF REGISTERED FACTS THIS SITUATION ASKS FOR, COMPUTED.
 *
 * A situation names its agents, a field names its readers, and the block is the
 * intersection — `whatOnlyYouKnow` works it out and `prefill` answers it from
 * what the bank registered. A declaration therefore says only *which situation
 * it is*, and cannot get the list wrong: adding an agent to a chain changes
 * which facts that chain asks for, in the same breath, with nothing to keep in
 * step by hand.
 */
export function knownBy(situationId: string): ActionKnows {
  return {
    fields: whatOnlyYouKnow(situationId),
    prefill: (profile) => prefill(situationId, profile),
  }
}

/** One registered answer that is a single choice, or the empty string. */
export function chosen(known: Answers | undefined, fieldId: string): string {
  const value = known?.[fieldId]
  return value !== undefined && value.kind === 'choice' ? value.option : ''
}

/** One that is a set of choices — the perimeter, above all. */
export function chosenMany(known: Answers | undefined, fieldId: string): string[] {
  const value = known?.[fieldId]
  return value !== undefined && value.kind === 'choices' ? [...value.options] : []
}

/**
 * ONE REGISTERED FIGURE AND THE LEVEL IT IS READ AT, OR NOTHING.
 *
 * A measure is a figure **and** the basis it is counted on, and both halves are
 * this bank's. Null rather than a default where none is registered, because
 * *this bank has set no threshold* is a real answer with real consequences —
 * the classification falls back to a qualitative list — and a zero standing in
 * for it would put a boundary on screen that nobody had drawn.
 */
export function registeredThreshold(
  known: Answers | undefined,
  fieldId: string,
): { amount: number; unit: string; basis: string } | null {
  const value = known?.[fieldId]
  if (value === undefined || value.kind !== 'measure') return null
  if (value.basis.trim() === '') return null
  return { amount: value.amount, unit: value.unit, basis: value.basis }
}

/**
 * ONE REGISTERED AMOUNT, OR NOTHING.
 *
 * The counterpart of `registeredThreshold` for the fields that carry a figure
 * without a level — materiality above all. Null rather than nought where
 * nothing is registered, because *this bank has drawn no line* is a real answer
 * with a real consequence and a zero standing in for it would put a boundary on
 * screen that nobody had drawn.
 */
export function registeredAmount(known: Answers | undefined, fieldId: string): number | null {
  const value = known?.[fieldId]
  return value !== undefined && value.kind === 'amount' ? value.amount : null
}

/**
 * WHAT THIS BANK RATED ITS CRITICAL DATA ELEMENTS, READ BACK.
 *
 * §9 forbids computing this and §5 says every organisation that tried to build
 * a formula for it gave up, so what is read is the bank's own answer and the
 * fifth value is the honest absence of one. Shared because two situations ask
 * it and two readings of *what did they register* would eventually disagree
 * about what an unanswered field means — which is exactly the question this is
 * for.
 */
export function registeredRating(known: Answers | undefined): CriticalityRating {
  const registered = chosen(known, 'criticality')
  return RATINGS.includes(registered as CriticalityRating) ? (registered as CriticalityRating) : 'not rated'
}

const RATINGS: readonly CriticalityRating[] = ['critical', 'important', 'significant', 'unimportant', 'not rated']

/** A set of entities, named rather than keyed, for the line that says what was counted. */
export function named(entityIds: readonly string[]): string {
  const names = entityIds.map((id) => entityById(id).name)
  return names.length === 0 ? 'no entity at all' : names.join(' · ')
}

/**
 * THE POPULATION A CHAIN COUNTS COVERAGE OVER, AND WHY IT IS AN INTERSECTION.
 *
 * Two entity lists can reach one agent and they are different facts. *The
 * scope* is what this report is asked for and says, in the section's own words,
 * that the agents work inside it and nowhere outside it. *Legal entities in
 * scope* is §5's perimeter — which entities this bank adds together, the fact
 * no supervisory package contains — and the availability agent's own line says
 * it reads over the entities you registered. Both were asked for and neither
 * narrowed anything, so a report scoped to two entities came back settled on
 * the coverage of a fifth, under a heading naming all five.
 *
 * An entity has to be in both. One outside the report's scope was not asked
 * about; one outside the registered perimeter is not part of what this bank
 * consolidates, so it cannot answer for it either. Where a chain has only one
 * of the two — three of the eight ask for no scope of their own — that one is
 * the population.
 *
 * The empty intersection is left empty rather than widened back. Scoping a
 * report entirely outside your own perimeter leaves no population to count
 * over, and every degree then answers that nothing was delivering, which is
 * exactly what is true. Widening back to the estate would be the same lie in a
 * quieter place.
 */
export function population(known: Answers | undefined, scope: readonly string[] = []): string[] {
  const registered = chosenMany(known, 'legal-entities')
  if (scope.length === 0) return registered
  if (registered.length === 0) return [...scope]
  return scope.filter((entityId) => registered.includes(entityId))
}

/**
 * One thing handed to the next agent.
 *
 * `id` is what the estate calls it, because the agent receiving it has to go
 * and read something with it; `says` is the same thing in the words §6 uses for
 * the handover, and it is what the screen would print. See `Handover`.
 */
export function carrying(id: string, says: Record<string, string>): HandoverItem {
  return { id, says }
}

/* ============================================== the chain, as an ordered list */

/**
 * THE PATH ITSELF, IN THE ORDER IT WAS WALKED.
 *
 * §8 says the export of *establish lineage* is **the chain — plus an
 * ordered-list form beside the drawing**, and §6.8 puts the same thing in the
 * list of what lineage must contain to be demonstrable at all: *the attribute
 * path from capture to reporting cell*. What these two situations produced
 * before was a **count** of steps — *nine steps back, two of them cannot be
 * read through* — and a count of steps is not a path. Nobody can read it,
 * follow it, or find the place it stops.
 *
 * So the walk goes into the row as a table, which puts it into the file as a
 * sheet: one line per step, numbered from the element and running back towards
 * the register it came from, with what each step is, how it was reached, and
 * whether it can be read through.
 *
 * **The breaks are marked in place rather than listed underneath.** They were a
 * warning line each, sitting under a row whose own sentence had already counted
 * them — the same finding twice, and neither copy said *where* on the path it
 * was. In the column they are at the step they belong to, which is the one
 * place the information is worth anything.
 *
 * **And where somebody asked for the gaps not to be listed, the column says the
 * same thing on every step.** §6.8 allows that choice, and this environment
 * refuses to let it make the dossier quieter about how much it is not showing —
 * the count stays on the row. What the choice takes away is the *listing*, so a
 * column that marked the broken steps would hand it straight back to anybody who
 * can count.
 */
export function chainNote(given: {
  walk: LineageWalk
  /** The population this belongs to, which is what carries it into the file. See `ResultNote`. */
  of: string
  /** What the path is beneath, in the estate's own words. */
  beneath: string
  /** Whether the gaps are listed. False is a choice somebody made, never a default. */
  listGaps: boolean
}): ResultNote[] {
  const { walk } = given
  if (walk.steps.length === 0) return []

  const broken = new Map(walk.breaks.map((entry) => [entry.nodeId, entry]))
  const last = walk.steps[walk.steps.length - 1]!
  /* Counted once, because the tone and the line are two readings of one fact. */
  const listing = given.listGaps && walk.breaks.length > 0

  return [
    {
      tone: listing ? 'warn' : 'plain',
      /*
        THE FINDING, WHICH IS DRAWN BESIDE THE ROW'S NAME WHILE THE ROW IS SHUT.

        A break is what somebody scanning a thousand rows is looking for, so it
        is the line — all of them at once, where before there was one line per
        break saying the same thing about a different node. Where nothing breaks
        the line is where the path ends, which is the one thing about a whole
        path that is neither in the table nor in the row's own cells.
      */
      says: listing
          ? `Cannot be read through ${walk.breaks.map((entry) => entry.label).join(' · ')}.`
          : `The path runs back to ${last.node.label.toLowerCase()}.`,
      table: {
        caption: `The chain beneath ${given.beneath}, in the order it was walked`,
        of: given.of,
        head: ['Step', 'What it is', 'What kind of thing', 'How it was reached', 'Whether it reads through'],
        rows: walk.steps.map((step, at) => [
          `${at + 1}`,
          step.node.label,
          step.node.sub,
          step.via === null ? 'The element itself' : step.via.says,
          !given.listGaps
            ? 'This dossier was asked not to list the gaps'
            : (broken.get(step.node.id)?.says ?? 'It reads through'),
        ]),
      },
    },
  ]
}

