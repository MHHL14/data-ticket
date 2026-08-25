import type { Touchpoint } from '../model/types'
import { periods } from '../model/periods'

/**
 * WHAT RequirementsView CANNOT ANSWER ON ITS OWN.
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
    capabilityId: 'structured-lexicon-index',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'requirements-view:search',
    need: 'Whether the word somebody typed is already an agreed term — which today means reading documents rather than searching anything.',
  },
  {
    capabilityId: 'frim-bldm-proposal',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'requirements-view:term-status',
    need: 'Which term a row without one should be carrying, and whether the one it has still fits what is being asked for.',
  },
  {
    capabilityId: 'availability-readiness',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'requirements-view:availability',
    need: 'Whether the bank already has this data, has part of it, or has none of it — the answer this column gives for every row, and the one people wait weeks for today.',
  },
  {
    capabilityId: 'frim-bldm-proposal',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'requirements-view:conflicts-figure',
    need: 'Which settled terms a consumer is quietly reading its own way, and from which month.',
  },
  {
    capabilityId: 'smart-control-framework',
    blockId: 'requirements',
    triggerId: 'prove',
    place: 'requirements-view:orphans-figure',
    need: 'How many attributes sit in the store with no lexicon term against them at all.',
  },
  {
    capabilityId: 'smart-control-framework',
    blockId: 'sourcing',
    triggerId: 'prove',
    place: 'requirements-view:unsourced-figure',
    need: 'How many attributes are modelled and agreed with no source registered behind them.',
  },
  {
    capabilityId: 'smart-control-framework',
    blockId: 'requirements',
    triggerId: 'prove',
    place: 'requirements-view:unrequested-figure',
    need: `How many attributes are still sourced, stored and rebuilt every month although nobody has asked for them in any of the ${periods.length} months — the line in the table saying nothing today notices that.`,
  },
  {
    capabilityId: 'provenance-log',
    blockId: 'requirements',
    triggerId: 'change',
    place: 'requirements-view:handover',
    need: 'What was searched, what was found missing and what the person decided to do about it, kept where the next person asking the same question can find it instead of starting over.',
  },
]
