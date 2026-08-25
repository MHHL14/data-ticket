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
    capabilityId: 'lineage-qa',
    blockId: 'integration',
    triggerId: 'explore',
    place: 'integration-view:undocumented',
    need: 'How many of the steps between a register and a published product nobody ever wrote down, and which chains run through one — a count that today means reading the code of every job in the estate.',
  },
  /*
    ONE, AND IT USED TO BE TWO.

    `integration-view:lead-time` stood here — how much of a period's close was
    spent waiting for a delivery and how much computing. It belonged to
    *delivery monitoring*, which the owners did not select, and the cut handed
    it to the sourcing agreement agent along with everything else that
    capability had declared. It does not belong there and it does not belong
    anywhere: splitting a close into waiting and computing involves no
    artefact, no signed scope and no agreement, so there is nothing in it for
    an agent that holds one arrangement consistent across the documents it is
    written in. It landed on a drafting agent because it had nowhere else to
    go, and it was one of the four inherited places that took that agent to
    eight and to second most needed in the whole environment, on a build its
    owner sized M. All four have since gone the same way this one did — the
    other two read as agreement work and were not, because the owners had
    modelled watching deliveries as a capability and then not selected it.

    The question itself did not stop being real: the bank measures no such
    split today, which is why a lead time gets attributed whole to whichever
    half the room was already discussing. What stopped being real is an agent
    on the selected list that answers it. The period caption still prints the
    split — this environment derives it from when the deliveries landed and
    what the runs took — and it now ends by saying, in words, that nothing
    outside here measures it and nothing on the list is being built to. Which
    is the finding this block already makes about its missing Run action: a
    name with no agent behind it is worse than an admitted absence.
  */
]
