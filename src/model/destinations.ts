import type { BlockId, TriggerId } from './types'
import { blockById, blocks } from './blocks'

/**
 * Everywhere a visitor can be.
 *
 * The four blocks are the ecosystem: what we need, where it comes from, how it
 * gets built, whether we can trust it. Three more sit **underneath** them —
 * what would have to be built to answer any of it, how that lays over the
 * landscape the bank already has, and who has been made responsible for which
 * part. Those three are not blocks and are deliberately not modelled as ones.
 *
 * **The four blocks are no longer where anybody starts.** Two entrances are —
 * a situation, in which agents work in turn, or a single agent on its own —
 * and the blocks are the headings the agents are listed under. They are still
 * places a visitor can be, and every one of their addresses still resolves;
 * they are simply not the first question any more. See `Entrance` below.
 *
 * A block is a part of the estate: it holds attributes, entities, rules,
 * lineage — things a visitor can select, count and open. The three underneath
 * hold none of that. They are views *of* the environment rather than parts of
 * it, and widening `BlockId` to swallow them would have made `blockById` throw
 * on a perfectly valid URL, `blockCount` obliged to invent a figure for a
 * screen with nothing to count, and every later reader of the word "block"
 * unsure which of the two things it meant. So `BlockId` stays exactly what it
 * was, `Destination` is the wider thing the URL names, and `isUnderneath` is
 * the one place that narrows from the second to the first — a type predicate,
 * so a caller that needs a block cannot get one without having said in the
 * code what it does when there isn't one.
 */

export type UnderneathId = 'to-be-built' | 'architecture' | 'initiatives'

/**
 * A WAY IN — A REASON TO ARRIVE RATHER THAN A PART OF THE ESTATE.
 *
 * The blocks are the places; the triggers are the occasions. *Do we already
 * have this* is not a fifth part of the estate, it is an approach to all four
 * of them: Explore searches what exists, Run reads a period, Prove assembles
 * from what happened, Change adds to it. Which is why they are a group of
 * their own at the top of the nav rather than four more blocks — and why no
 * block is the front door.
 *
 * Only the ways in that have a screen behind them are listed. A destination a
 * URL accepts and no screen draws is the nav disagreeing with the screen,
 * which is the one contradiction this environment cannot survive; the other
 * three arrive with the plans that build them.
 */
export interface WayIn {
  id: TriggerId
  label: string
  /** The question somebody arrives with. */
  question: string
  /** What it does, present tense, so nothing here promises a screen that is not there. */
  holds: string
}

export const waysIn: readonly WayIn[] = [
  {
    id: 'explore',
    label: 'Explore',
    question: 'do we already have this',
    holds: 'the whole estate searched at once — attributes, the lexicon terms behind them, the consumers asking and the entities delivering — answered in one of the seven degrees with the near miss named, and never with a bare no',
  },
  {
    id: 'change',
    label: 'Change',
    question: 'something new is arriving',
    holds: 'the three ways something new arrives — a report somebody wants, a change to a report that exists, and a change at the source that runs the chain backwards — and, in the first of them, the one thing a visitor can do that changes the estate: raise a reporting demand of their own and watch every figure recompute around it',
  },
  {
    id: 'run',
    label: 'Run',
    question: 'how did last month go',
    holds: 'a month read four ways — from the period, from a report, from a delivering entity and from a deviation — and the one handling that keeps it from being a dashboard: a break gets a decision, correct it, ask for the delivery again, or accept it with a reason said out loud',
  },
  {
    id: 'prove',
    label: 'Prove',
    question: 'show me that this holds',
    holds: 'the four questions an estate is finally judged on — where a figure came from, what the evidence behind a control is, what nothing is watching, and whether a close from two years ago can be recomputed and every difference explained — three of which cannot be answered in this bank today, which is why the markers here are dense',
  },
]

export function wayInById(id: TriggerId): WayIn {
  const found = waysIn.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`Unknown way in: ${id}`)
  return found
}

export function isWayIn(value: string): value is TriggerId {
  return waysIn.some((candidate) => candidate.id === value)
}

/**
 * THE TWO WAYS IN, AND WHY THEY ARE TWO RATHER THAN ONE LIST WITH A FILTER.
 *
 * The four blocks used to be the navigation: pick a part of the estate, then
 * work out what you were meant to do in it. That is the wrong first question.
 * A person arriving here is holding a problem, not a part of the estate, and
 * the two shapes a problem comes in are *several agents will have to work
 * through this in turn* and *I know exactly which agent I want*.
 *
 * So there are two entrances and they are **structurally different**. A
 * situation is a chain: agents handing work to each other with a person
 * deciding in between. An agent is one agent. Two lists of the same twelve —
 * once flat, once grouped — would have been two doors into one room, and would
 * have taught a visitor nothing about how any of it runs.
 *
 * **The four blocks did not disappear; they stopped being a destination and
 * became the headings the twelve agents are listed under.** The structure of
 * the estate stays visible without a second route to it, and the block screens
 * keep every address they had: `#/sourcing` resolves to the sourcing block
 * exactly as it did, because links to all four have been shared and a shared
 * finding that dies is a finding wasted. What changed is only that nothing in
 * the nav points at them any more — the dashboard's four tiles do, which is
 * where a visitor arriving with no link begins anyway.
 *
 * They are their own kind for the reason `HomeId`, `ClosingId` and
 * `UnderneathId` are theirs: each of those groups is a list whose entries
 * count one population, and these two count populations of their own — eight
 * situations and twelve agents. Widening one of the existing groups to swallow
 * them would leave every later reader of the word working out which of two
 * things it meant here.
 */
export type EntranceId = 'situations' | 'agents'

export interface Entrance {
  id: EntranceId
  label: string
  /** The question somebody arrives with, in their own words. */
  question: string
  /** What it holds, present tense, so nothing here promises more than the screen draws. */
  holds: string
}

export const entrances: readonly Entrance[] = [
  {
    id: 'situations',
    label: 'Start from a situation',
    question: 'what am I trying to get done',
    holds:
      'the eight situations this department actually works through, grouped as the bank groups them — what is changing, what the cycle asks every month, and what somebody outside eventually asks to be shown — each one a chain of agents working in turn with a person deciding between them',
  },
  {
    id: 'agents',
    label: 'All agents',
    question: 'which one of them do I want',
    holds:
      'the twelve agents on their own, listed under the four blocks of the estate, for somebody who already knows which piece of the work they want doing rather than which situation they are in',
  },
]

export function entranceById(id: EntranceId): Entrance {
  const found = entrances.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`Unknown entrance: ${id}`)
  return found
}

export function isEntrance(value: string): value is EntranceId {
  return entrances.some((candidate) => candidate.id === value)
}

/**
 * WHERE THE VISITOR COMES OUT.
 *
 * Not a way in, not a part of the estate, and not a view of the environment: it
 * is a view of *them* — what they decided, what it did, and what they would be
 * taking on. On a link shared around a management team that is the strongest
 * possible ending, because it is about their own choices rather than about the
 * demonstration.
 *
 * It is its own kind for the reason `UnderneathId` is: widening one of the
 * existing groups to swallow it would put a screen with no population to count
 * into a list whose entries all carry counts of a population, and every later
 * reader of the word would have to know which of two things it meant here.
 */
export const CLOSING_ID = 'decided'

export type ClosingId = typeof CLOSING_ID

export const closing = {
  id: CLOSING_ID,
  label: 'What you decided',
  question: 'and what would you be taking on',
  holds:
    'every decision this visitor took, the figures each one moved, what is now on somebody else’s desk because of it, and what would have to be built for any of it to be real work rather than clicking',
} as const

export function isClosing(value: string): value is ClosingId {
  return value === CLOSING_ID
}

/**
 * WHERE A VISITOR ARRIVES.
 *
 * Not a way in, not a part of the estate, not a view of the environment and
 * not a view of the person: it is the front door, and it is about all four
 * blocks at once. Before it existed the landing screen was one of the blocks,
 * which made that block the front door — something the design says none of
 * them is — and left a visitor reading two hundred attributes with no
 * indication of what they were meant to do.
 *
 * Its own kind for the reason `ClosingId` and `UnderneathId` are theirs:
 * widening one of the existing groups to swallow it would put a screen with
 * no population to count into a list whose entries all carry a count of a
 * population, and every later reader of the word would have to know which of
 * two things it meant here.
 */
export const HOME_ID = 'home'

export type HomeId = typeof HOME_ID

export const home = {
  id: HOME_ID,
  label: 'Home',
  question: 'how does the estate stand, and what can I do about it',
  holds:
    'one tile per block — its headline figures, what in it needs attention, and the actions that block offers — so that arriving somewhere and doing something are one step rather than two',
} as const

export function isHome(value: string): value is HomeId {
  return value === HOME_ID
}

/** What a hash route may name: the front door, one of the two entrances, a way in, a block, one of the three underneath, or the closing screen. */
export type Destination = HomeId | EntranceId | BlockId | UnderneathId | TriggerId | ClosingId

/**
 * WHERE A VISITOR CAN ACTUALLY BE.
 *
 * Narrower than `Destination`, and the difference is the four triggers. A way
 * in is not a place any more — it is an action inside the block that owns the
 * work — so `parseHash` rewrites `#/run` into the quality block with its Run
 * action open, and no view state can hold a trigger as its destination.
 *
 * `Destination` stays wide because the *address* still names one: a link to
 * `#/run` has been shared and must resolve rather than be treated as a typo.
 * This is the type of what comes out the other side, so a screen that narrows
 * to a block cannot be handed a trigger by a path the compiler has not
 * checked.
 */
export type Landing = Exclude<Destination, TriggerId>

export interface Underneath {
  id: UnderneathId
  label: string
  /** What it answers, in the same voice the blocks use. */
  question: string
  /** What it holds, present tense, so a placeholder can say what is coming without claiming it is here. */
  holds: string
}

export const underneath: readonly Underneath[] = [
  {
    id: 'to-be-built',
    label: 'To be built',
    question: 'what would have to exist for any of this to be answered',
    holds: 'every capability the environment leans on, ranked by how many places need it, with what it would cost, what it would return, who owns it and what has to come first',
  },
  {
    id: 'architecture',
    label: 'Architecture',
    question: 'how it lays over the landscape the bank already has',
    holds: 'the four bands of the existing architecture drawing, the registers on them, the meaning and assurance layers the drawing has no room for, and the capabilities attached to what they read',
  },
  {
    id: 'initiatives',
    label: 'Initiatives',
    question: 'who has been made responsible for which part of it',
    holds: 'the four initiatives and their owners, what each one carries, where two of them cross a block boundary, and the work nobody owns',
  },
]

export function underneathById(id: UnderneathId): Underneath {
  const found = underneath.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`Unknown destination: ${id}`)
  return found
}

export function isUnderneath(value: string): value is UnderneathId {
  return underneath.some((candidate) => candidate.id === value)
}

export function isDestination(value: string): value is Destination {
  return (
    isHome(value) ||
    isEntrance(value) ||
    isWayIn(value) ||
    isUnderneath(value) ||
    isClosing(value) ||
    blocks.some((block) => block.id === value)
  )
}

export function destinationLabel(destination: Destination): string {
  if (isHome(destination)) return home.label
  if (isEntrance(destination)) return entranceById(destination).label
  if (isWayIn(destination)) return wayInById(destination).label
  if (isClosing(destination)) return closing.label
  return isUnderneath(destination) ? underneathById(destination).label : blockById(destination).label
}
