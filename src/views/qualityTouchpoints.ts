import type { Touchpoint } from '../model/types'

/**
 * WHAT QualityView CANNOT ANSWER ON ITS OWN.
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
    capabilityId: 'dq-monitoring',
    blockId: 'quality',
    triggerId: 'run',
    place: 'quality-view:period',
    need: 'The movement in a figure that no rule was ever written for, which a catalogue of checks cannot find by construction.',
  },
  {
    capabilityId: 'smart-control-framework',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'quality-view:coverage',
    need: 'Which critical elements nothing is watching — the rule catalogue and the control framework read against each other, which nobody does today.',
  },
]
