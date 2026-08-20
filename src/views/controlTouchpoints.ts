import type { Touchpoint } from '../model/types'

/**
 * WHAT ControlDrawer CANNOT ANSWER ON ITS OWN.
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
    capabilityId: 'control-evidence-assembly',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'control-drawer:assurance',
    need: 'The pack behind a sign-off — what ran, on what data, with what result, over what chain — assembled rather than rebuilt by hand each time somebody asks.',
  },
]
