import type { BlockId, TriggerId, Touchpoint } from './types'
import { declaredTouchpoints } from '../views/touchpointDeclarations'

/**
 * Where each capability is needed, counted from what the screens say about
 * themselves.
 *
 * **Declarations, not renders.** This counts what a view has declared it
 * cannot answer without, whether or not anybody has ever opened that view. The
 * alternative — instrumenting the screens and counting what actually drew —
 * would make the figure depend on a visitor's clicking, so a capability needed
 * on a screen nobody happened to visit would read as needed nowhere. That is
 * the opposite of what the number is for.
 *
 * **The count is the ranking, and it is the only part of the investment case
 * nobody in the room can argue away.** The t-shirt sizes on a capability are
 * one person's estimate and are shown as one; an owner who disagrees with a
 * size is giving you exactly what you came for. The number of places is a fact
 * about this model, arrived at by adding up sentences each screen wrote about
 * itself — and the people being asked to fund it clicked those places
 * themselves on the way in. The environment must never let the two look alike.
 *
 * **A capability has no home.** Blocks and triggers are derived here, from
 * where a capability turns out to be needed, and never declared on the
 * capability. A touchpoint's block is the block whose *question* is being
 * asked at that place, not the screen it is drawn on — which is how
 * the availability & readiness agent comes to be owned by the translation
 * initiative and needed only in Sourcing, and how the environment can show
 * that crossing instead of flattening it.
 *
 * **A composition carries none of its own.** Its places belong to its parts,
 * and counting them twice would make glue look like the most needed thing in
 * the catalogue. Nothing is composed today — the entry that was turned out to
 * describe a leaf agent — so this rule orders nothing at the moment and is
 * kept for the next one rather than for the last one.
 */

export const touchpoints: readonly Touchpoint[] = declaredTouchpoints

export function touchpointsFor(capabilityId: string): Touchpoint[] {
  return touchpoints.filter((touchpoint) => touchpoint.capabilityId === capabilityId)
}

export function touchpointCount(capabilityId: string): number {
  return touchpointsFor(capabilityId).length
}

/** The blocks a capability turns out to serve. Two or more makes it load-bearing. */
export function blocksFor(capabilityId: string): BlockId[] {
  return [...new Set(touchpointsFor(capabilityId).map((touchpoint) => touchpoint.blockId))]
}

/** The triggers that break where this capability is missing. */
export function triggersFor(capabilityId: string): TriggerId[] {
  return [...new Set(touchpointsFor(capabilityId).map((touchpoint) => touchpoint.triggerId))]
}
