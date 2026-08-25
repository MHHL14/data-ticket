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
  {
    capabilityId: 'sourcing-agreement-consistency',
    blockId: 'sourcing',
    triggerId: 'run',
    place: 'entity-drawer:history',
    need: 'That the same close slips every year, rather than that this month was late — nobody is watching the series, so the pattern is found by whoever happens to remember it.',
  },
]
