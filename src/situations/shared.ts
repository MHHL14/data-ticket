import type { ActionKnows, HandoverItem } from '../model/actions'
import type { Answers } from '../model/fields'
import { prefill, whatOnlyYouKnow } from '../model/bankProfile'
import { entityById } from '../model/entities'

/**
 * WHAT THE EIGHT CHAINS SHARE, AND NOTHING ELSE.
 *
 * Four things only: how a situation gets its *what only you know* block, how a
 * declaration reads one of those registered answers back, and how an item in a
 * handover is written down. Everything else is each situation's own, because
 * every attempt in this project to share the *substance* between two screens
 * has ended with one of them quietly answering the other's question.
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

/** The perimeter as this visitor has it, named rather than keyed. */
export function perimeter(known: Answers | undefined): string {
  const names = chosenMany(known, 'legal-entities').map((id) => entityById(id).name)
  return names.length === 0 ? 'no entity at all' : names.join(' · ')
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
