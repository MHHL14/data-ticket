import type { BlockId, TermStatus } from '../model/types'
import { requirementsAsAt } from '../model/requirements'
import { attributeById } from '../model/attributes'
import { termById, terms } from '../model/terms'
import { entities } from '../model/entities'
import { conflictCount } from './conflicts'
import type { Period } from '../model/periods'

/**
 * Every figure below is counted, never stored. There are two splits here,
 * not one, and they answer different questions.
 *
 * termCountsByStatus() counts the lexicon itself: each term once, regardless
 * of how often anyone asks for it. This is the 50/30/20 shape the tail in
 * terms.ts was generated to — a design target, not a number on the screen,
 * but one this function happens to reproduce closely because that is what
 * it was built from.
 *
 * requirementCountsByStatus() counts demand: every one of the 558
 * requirements, weighted by how often each term gets requested. These two
 * numbers diverge, and the divergence is not noise — the most-requested
 * attributes (default status, PD, LGD, collateral value, exposure at
 * default, the SME indicator) are almost all derived concepts, so weighting
 * by request pulls the split away from the lexicon's per-term shape and
 * toward needs-derivation. That is a real property of demand on this
 * estate, not an artefact of counting it wrong.
 *
 * Neither function reads off a total anyone wrote down in advance: if a
 * term's status ever changes, both counts move with it, automatically,
 * because nothing here is recorded twice.
 */

export function requirementCountsByStatus(period: Period): Record<TermStatus, number> {
  const counts: Record<TermStatus, number> = { 'in-lexicon': 0, 'needs-derivation': 0, 'new-term': 0 }

  for (const requirement of requirementsAsAt(period)) {
    const attribute = attributeById(requirement.attributeId)
    counts[termById(attribute.termId).status] += 1
  }

  return counts
}

/**
 * The requirements raised as at the period, not the register's final size.
 * This returned requirements.length and so stood at 558 in every one of the
 * 54 periods, which made the block count in the nav the one figure the period
 * switch could not move.
 */
export function requirementTotal(period: Period): number {
  return requirementsAsAt(period).length
}

/** The lexicon split: how the terms themselves divide, each counted once. */
export function termCountsByStatus(): Record<TermStatus, number> {
  const counts: Record<TermStatus, number> = { 'in-lexicon': 0, 'needs-derivation': 0, 'new-term': 0 }

  for (const term of terms) {
    counts[term.status] += 1
  }

  return counts
}

export function termTotal(): number {
  return terms.length
}

/**
 * The number the nav shows beside a block, or null when there is nothing to
 * count yet.
 *
 * Integration & Products carried a hardcoded 14 here, flagged in a comment as
 * stated rather than counted. On a block with no screen behind it that is the
 * worst of both: a figure a visitor cannot check, on a page that cannot
 * account for it, in an environment whose entire claim is that every number is
 * counted at the moment it is shown. One figure someone wrote down costs the
 * other two hundred their credibility, so it is gone. Null means the nav shows
 * a dash and the placeholder says why — and it becomes a count the moment
 * there is a data-product model to count.
 *
 * The other three are counted from the model, and each one is a figure the
 * screen behind it can account for: the requirements raised, the entities that
 * deliver, and the definition conflicts open at the chosen period.
 */
export function blockCount(blockId: BlockId, period: Period): number | null {
  switch (blockId) {
    case 'requirements':
      return requirementTotal(period)
    case 'sourcing':
      return entities.length
    case 'integration':
      return null
    case 'quality':
      return conflictCount(period)
  }
}
