import { definitionVariants } from '../model/definitionVariants'
import { termById } from '../model/terms'
import { useCasesForAttribute } from '../model/requirements'
import { attributes } from '../model/attributes'
import type { Period } from '../model/periods'

/**
 * A conflict is not recorded anywhere — it is the observation that two or
 * more consumers ask for one term on differing bases. Dating it matters as
 * much as finding it: "since March 2023" is a far stronger statement to a
 * management team than "these two disagree", because it names the change
 * that caused it.
 */

export interface Conflict {
  termId: string
  termName: string
  /** Every consumer asking for this term, deviating or not. */
  useCaseIds: string[]
  /** The consumers whose definition deviates, with what differs. */
  deviations: { useCaseId: string; deviation: string }[]
  /** The period from which the divergence exists — the newest term version. */
  since: Period
}

export function conflicts(): Conflict[] {
  const byTerm = new Map<string, { useCaseId: string; deviation: string }[]>()

  for (const variant of definitionVariants) {
    if (variant.deviation === '') continue
    const existing = byTerm.get(variant.termId) ?? []
    existing.push({ useCaseId: variant.useCaseId, deviation: variant.deviation })
    byTerm.set(variant.termId, existing)
  }

  return [...byTerm.entries()].map(([termId, deviations]) => {
    const term = termById(termId)
    const attributeIds = attributes.filter((attribute) => attribute.termId === termId).map((attribute) => attribute.id)
    const useCaseIds = [...new Set(attributeIds.flatMap((attributeId) => useCasesForAttribute(attributeId)))]

    return {
      termId,
      termName: term.name,
      useCaseIds,
      deviations,
      since: term.versions[term.versions.length - 1]!.from,
    }
  })
}

export function conflictForTerm(termId: string): Conflict | null {
  return conflicts().find((conflict) => conflict.termId === termId) ?? null
}

export function conflictCount(): number {
  return conflicts().length
}
