import type { ActionKnows } from '../model/actions'
import { prefillRunning, whatOnlyYouKnowRunning } from '../model/bankProfile'

/**
 * WHAT THE ELEVEN RUNS SHARE, WHICH IS ONE FUNCTION.
 *
 * Deliberately one. Every attempt in this project to share the *substance*
 * between two screens has ended with one of them quietly answering the other's
 * question, so what is shared here is the wiring and never the work: how a run
 * of one agent gets its block of registered facts.
 *
 * The reading helpers a declaration needs to get an answer back out of that
 * block — the perimeter, a registered threshold, a rating — live in
 * `situations/shared.ts` and are imported from there rather than copied. They
 * are about the field model rather than about chains: two readings of *what did
 * this bank register* would eventually disagree about what an unanswered field
 * means, which is the one disagreement this environment cannot afford, and that
 * argument does not care whether one agent is running or four.
 */

/**
 * THE BLOCK OF REGISTERED FACTS THIS ONE AGENT ASKS FOR, COMPUTED.
 *
 * The situations' own `knownBy` with a chain of one in it. A field names its
 * readers, a run names its agents, and the block is the intersection — so a
 * solo run cannot get the list wrong, and cannot come to ask for a fact its
 * agent does not read.
 */
export function knownByOne(capabilityId: string): ActionKnows {
  return {
    fields: whatOnlyYouKnowRunning([capabilityId]),
    prefill: (profile) => prefillRunning([capabilityId], profile),
  }
}
