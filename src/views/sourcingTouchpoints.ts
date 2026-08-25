import type { Touchpoint } from '../model/types'

/**
 * WHAT SourcingView CANNOT ANSWER ON ITS OWN.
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
    capabilityId: 'golden-source',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'sourcing-view:contested',
    need: 'That two registers of record both claim the same attribute, each counting it from a different event — which nothing today reports until two reports disagree.',
  },
  {
    capabilityId: 'sourcing-agreement-consistency',
    blockId: 'sourcing',
    triggerId: 'change',
    place: 'sourcing-view:agreements',
    need: 'Which delivery agreements authorise a register at all, and whether one of them still names a register whose registration was withdrawn.',
  },
  {
    capabilityId: 'smart-control-framework',
    blockId: 'sourcing',
    triggerId: 'prove',
    place: 'sourcing-view:gaps',
    need: 'How many attributes are modelled and agreed with no register of record behind them at all.',
  },
  /*
    AND A FOURTH USED TO SIT HERE: THAT A DELIVERY ARRIVED SHORT OF WHAT WAS
    SIGNED FOR, OR AFTER THE DAY THE AGREEMENT SET.

    It was declared against the sourcing agreement agent, which had inherited
    it when *delivery monitoring* was dropped — on the argument that reading an
    arrival against a signed scope is checking the agreement is honoured. The
    argument is a good one and it is not the owners'. They modelled that work
    as a capability of its own and then did not select it, so crediting half of
    it to a survivor had this agent doing work nobody scoped, on a build its
    owner sized M, and made the one figure in this environment that is a fact
    say the selection cost nothing.

    The figure is still on the entities tab, where it is counted from what
    arrived against the agreement in force. What is gone is the claim that
    anybody is being funded to notice it, and the tab says so in its own words
    beside the finding.
  */
]
