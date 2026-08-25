import type { Touchpoint } from '../model/types'

/**
 * WHAT SourceDrawer CANNOT ANSWER ON ITS OWN.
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
    place: 'source-drawer:meaning',
    need: 'Which register is the record for an attribute as at a given month, and where two of them both claim it, what each one claims — today this is somebody’s memory of a decision nobody wrote down.',
  },
  {
    capabilityId: 'sourcing-agreement-consistency',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'source-drawer:sourcing',
    need: 'Which entities are authorised to deliver against this register, read out of the authorised source lists rather than by opening six signed documents.',
  },
  {
    capabilityId: 'smart-control-framework',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'source-drawer:assurance',
    need: 'Which of the attributes this register is the record for carry a quality rule and a control, and which carry neither.',
  },
]
