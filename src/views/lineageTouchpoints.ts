import type { Touchpoint } from '../model/types'

/**
 * WHAT LineageView CANNOT ANSWER ON ITS OWN.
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
    capabilityId: 'lineage-qa',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'lineage-view:upstream',
    need: 'The chain from a reported figure back to the register it originated in, read out in a form somebody can hand to an examiner rather than a graph somebody has to be able to read.',
  },
  {
    capabilityId: 'impact-of-sourcing-change',
    blockId: 'quality',
    triggerId: 'change',
    place: 'lineage-view:downstream',
    need: 'Everything that would have to move with a change to this datum — including the consumers reached by an extract, who are invisible from the built paths.',
  },
  {
    capabilityId: 'lineage-qa',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'lineage-view:missing',
    need: 'Where the chain simply stops — a step nobody wrote down, an attribute nothing feeds, a close with no evidence behind it.',
  },
  {
    /*
      The block whose question is being asked, not the screen it is drawn on.
      Why two reports on one term do not tie is a question about what the term
      means, so it belongs to Requirements & Definitions even though it is
      answered here, at the far end of the chain.
    */
    capabilityId: 'reconciliation-explanation',
    blockId: 'requirements',
    triggerId: 'prove',
    place: 'lineage-view:reconciliation',
    need: 'Why two reports on one term produce figures that will not tie, located at the definition, the window, the population or the close.',
  },
]
