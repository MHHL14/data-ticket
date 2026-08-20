import type { Touchpoint } from '../../model/types'

/**
 * WHAT EXPLORE CANNOT ANSWER ON ITS OWN.
 *
 * Beside the screen rather than inside it, for the reason
 * `integrationTouchpoints.ts` sets out: every screen reads its figures
 * through the session layer, the session layer reads this count, and a
 * declaration living in the view module puts the environment in an import
 * cycle.
 *
 * Each entry names the block whose *question* is being asked, not the screen
 * the pixels are on — which is why the availability answer is a Sourcing
 * touchpoint even though it is drawn here, and why the exit is a Change one.
 * That is the crossing the investment case exists to show, and recording it by
 * where it was drawn would erase it.
 */
export const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'structured-lexicon-index',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'explore-view:ask',
    need: 'Whether the words somebody typed name anything the bank has already agreed — which today means asking around and reading documents, because no index of the lexicon exists to search.',
  },
  {
    capabilityId: 'availability-readiness',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'explore-view:degree',
    need: 'Which of the seven degrees the answer is: held, held partially, held under another name, or not held at all — the answer people wait six weeks for today.',
  },
  {
    capabilityId: 'cross-report-conflict-detection',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'explore-view:asked-for-by',
    need: 'Which reports already ask for this datum and on whose definition, so that a new demand inherits a reading rather than inventing a fourth one.',
  },
  {
    capabilityId: 'provenance-log',
    blockId: 'requirements',
    triggerId: 'change',
    place: 'explore-view:exit',
    need: 'What was asked, what the estate answered and what the person decided to do about it, kept where the next person asking the same question finds it instead of starting over.',
  },
]
