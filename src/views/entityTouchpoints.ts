import type { Touchpoint } from '../model/types'

/**
 * WHAT EntityDrawer CANNOT ANSWER ON ITS OWN.
 *
 * Beside the screen rather than inside it, for the reason
 * `integrationTouchpoints.ts` sets out at length: the collector imports these
 * to count them, every screen now reads its figures through the session layer,
 * and the session layer reads the count — so a declaration living in the view
 * module puts the whole environment in an import cycle whose behaviour depends
 * on which file the browser happened to load first. That is worse than one
 * that never works, because it fails in production and not in the test.
 *
 * Nothing else moved. The sentences are still written by the person writing
 * the column, they are still checked against what is on the screen, and the
 * view still re-exports them under its own name so that a reader looking for
 * what a screen leans on finds it there.
 */

export const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'sourcing-agreement-consistency',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'entity-drawer:meaning',
    need: 'What this entity signed up to send, read out of the delivery agreement, the authorised source list and the feed definition at once — today the scope of a delivery is read by opening a contract and hoping every amendment letter is still attached to it.',
  },
  {
    capabilityId: 'sourcing-agreement-consistency',
    blockId: 'sourcing',
    triggerId: 'change',
    place: 'entity-drawer:sourcing',
    need: 'That the authorised source list still names a register whose registration was withdrawn — invisible in the agreement itself, and only found by reading the list against the registrations.',
  },
  {
    capabilityId: 'availability-readiness',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'entity-drawer:assurance',
    need: 'Whether what this entity sends, and how far back it goes, is enough to build the thing somebody is asking for — the question a model team asks before a development sample is drawn.',
  },
  /*
    THREE, AND THE FOURTH IS GONE RATHER THAN MOVED.

    A fourth stood here — `entity-drawer:history`: that the same close slips
    every year, rather than that this month was late. It belonged to *delivery
    monitoring*, whose own purpose said it watched the arrivals "month after
    month, with the patterns in it", and the owners did not select delivery
    monitoring. When the catalogue was cut the place was handed to the
    sourcing agreement agent, which was the nearest survivor and not the right
    one: that agent holds one delivery arrangement across the artefacts it is
    written in, and nothing in that has ever looked at a second month. The
    sentence about patterns was not carried over with the place, which is the
    tell.

    So the place is gone, and the strip on the screen still draws the pattern
    and now says that nothing in the catalogue is being built to watch it. That
    is what the selection cost, arriving in the one figure this environment
    says is a fact — and a total that came out of a five-capability cut at
    exactly the number it went in at was a total being kept level by hand.

    This was one of the first two of delivery monitoring's four to go, and all
    four have gone since — including the two that read as
    agreement-versus-arrival. Those are in `sourcingTouchpoints.ts` and
    `triggers/runTouchpoints.ts`, and they went for the harder reason: they
    were defensible as agreement work and were still work the owners had
    scoped separately and then declined.
  */
]
