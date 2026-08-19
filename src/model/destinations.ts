import type { BlockId } from './types'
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

/** What a hash route may name: one of the four blocks, or one of the three underneath them. */
export type Destination = BlockId | UnderneathId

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
  return isUnderneath(value) || blocks.some((block) => block.id === value)
}

export function destinationLabel(destination: Destination): string {
  return isUnderneath(destination) ? underneathById(destination).label : blockById(destination).label
}
