import type { Touchpoint } from '../model/types'

/**
 * WHAT AttributeDrawer CANNOT ANSWER ON ITS OWN.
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
    capabilityId: 'frim-bldm-proposal',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'attribute-drawer:meaning',
    need: 'Which existing term and which existing attribute a request for this should resolve to, and whether neither of them fits.',
  },
  {
    capabilityId: 'structured-lexicon-index',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'attribute-drawer:definition',
    need: 'The definition that was in force in the month being looked at, and the policy it rests on, without anybody opening a document.',
  },
  {
    capabilityId: 'cross-report-conflict-detection',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'attribute-drawer:conflict',
    need: 'That two consumers are reading this term differently at all — nothing says so today until somebody tries to tie two reports out.',
  },
  {
    capabilityId: 'availability-readiness',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'attribute-drawer:sourcing',
    need: 'Whether what arrives is enough to build on, and which entity that verdict was decided on.',
  },
  {
    capabilityId: 'semantic-bridge',
    blockId: 'integration',
    triggerId: 'explore',
    place: 'attribute-drawer:build',
    need: 'What the calculation behind a computed figure actually does, in words somebody who does not read transformation code can check.',
  },
  {
    capabilityId: 'control-evidence-assembly',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'attribute-drawer:assurance',
    need: 'The evidence that the controls over this element ran, and on what data — put together by hand today, one report at a time.',
  },
]
