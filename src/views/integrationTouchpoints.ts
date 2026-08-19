import type { Touchpoint } from '../model/types'

/**
 * WHY THIS ONE SCREEN'S DECLARATIONS SIT IN A FILE OF THEIR OWN.
 *
 * Five views declare what they cannot answer inside the view itself, and that
 * is the right place for it: the sentence belongs beside the screen that has
 * to live up to it. This one cannot, and the reason is worth writing down
 * rather than working around quietly.
 *
 * The integration block is the first screen that both **declares** touchpoints
 * and **reports the total** — its caption counts how many capabilities would
 * land in this block, because that count is the whole of the no-owner
 * argument. A module cannot do both: the collector imports the view to gather
 * its declarations, and the view would import the collector to count them, so
 * whichever of the two a page happened to load first decided whether the app
 * started at all. An import cycle that works depending on the entry point is
 * worse than one that never works, because it fails in production and not in
 * the test.
 *
 * So the declarations move one file down, where nothing imports anything. The
 * view re-exports them under the name every other view uses, so the house
 * pattern and its test are unchanged, and `touchpointDeclarations` gathers
 * them from here.
 */
export const integrationTouchpoints: Touchpoint[] = [
  {
    capabilityId: 'chain-gap-detection',
    blockId: 'integration',
    triggerId: 'explore',
    place: 'integration-view:undocumented',
    need: 'How many of the steps between a register and a published product nobody ever wrote down, and which chains run through one — a count that today means reading the code of every job in the estate.',
  },
  {
    capabilityId: 'delivery-monitoring-orchestration',
    blockId: 'integration',
    triggerId: 'run',
    place: 'integration-view:lead-time',
    need: 'How much of a period’s close was spent waiting for a delivery and how much computing. Nothing measures the split, so the whole of the lead time gets attributed to whichever half the room was already discussing.',
  },
]
