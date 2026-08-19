import type { TermStatus } from '../model/types'
import { requirements } from '../model/requirements'
import { attributeById } from '../model/attributes'
import { termById, terms } from '../model/terms'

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

export function requirementCountsByStatus(): Record<TermStatus, number> {
  const counts: Record<TermStatus, number> = { 'in-lexicon': 0, 'needs-derivation': 0, 'new-term': 0 }

  for (const requirement of requirements) {
    const attribute = attributeById(requirement.attributeId)
    counts[termById(attribute.termId).status] += 1
  }

  return counts
}

export function requirementTotal(): number {
  return requirements.length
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
