import type { Attribute } from '../model/types'
import { useCasesForAttribute } from '../model/requirements'
import type { Period } from '../model/periods'

/**
 * Sorted by how many consumers request the attribute, descending, with the
 * name as an ascending tiebreak. Two reasons, not one:
 *
 * - It matches the claim the caption already makes — most of the work is
 *   the same datum asked for again — so the rows a visitor sees first are
 *   the ones that argument is about.
 * - The conflicts still cluster near the top, but now for a stated reason:
 *   the most-requested attributes are the ones most likely to have been
 *   defined differently by someone. That is a finding rather than an
 *   accident of authoring order.
 */
export function sortByDemand(source: readonly Attribute[], period: Period): Attribute[] {
  return [...source].sort((a, b) => {
    const diff = useCasesForAttribute(b.id, period).length - useCasesForAttribute(a.id, period).length
    if (diff !== 0) return diff
    return a.name.localeCompare(b.name)
  })
}
