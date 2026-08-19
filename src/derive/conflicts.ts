import { definitionVariants } from '../model/definitionVariants'
import { termById } from '../model/terms'
import { useCasesForAttribute } from '../model/requirements'
import { attributes } from '../model/attributes'
import { periodIndex, type Period } from '../model/periods'

/**
 * A conflict is not recorded anywhere — it is the observation that two or
 * more consumers ask for one term on differing bases. Dating it matters as
 * much as finding it: "since March 2023" is a far stronger statement to a
 * management team than "these two disagree", because it names the change
 * that caused it.
 *
 * Which is why this is computed as at a period rather than in the abstract.
 * It was not: all nine conflicts were reported at every period back to
 * January 2022, so a visitor standing in June 2022 was told a divergence had
 * existed since March 2023 — nine months into their own future. And `since`
 * was the term's newest version date, which for seven of the nine was the
 * term's own creation date: the moment the definition first existed, not the
 * moment anyone departed from it. The claim in the comment above was true of
 * two conflicts out of nine.
 *
 * `since` is now the earliest deviation actually in force at the period, so
 * it names a departure rather than an origin, and it only ever names one
 * that has already happened.
 */

export interface Conflict {
  termId: string
  termName: string
  /** Every consumer asking for this term, deviating or not. */
  useCaseIds: string[]
  /** The consumers whose definition deviates at this period, with what differs. */
  deviations: { useCaseId: string; deviation: string; since: Period }[]
  /** The earliest deviation in force at the period — when the divergence began. */
  since: Period
}

export function conflicts(period: Period): Conflict[] {
  const now = periodIndex(period)
  const byTerm = new Map<string, { useCaseId: string; deviation: string; since: Period }[]>()

  for (const variant of definitionVariants) {
    if (variant.deviation === '') continue
    if (periodIndex(variant.since) > now) continue
    const existing = byTerm.get(variant.termId) ?? []
    existing.push({ useCaseId: variant.useCaseId, deviation: variant.deviation, since: variant.since })
    byTerm.set(variant.termId, existing)
  }

  return [...byTerm.entries()].map(([termId, deviations]) => {
    const term = termById(termId)
    const attributeIds = attributes.filter((attribute) => attribute.termId === termId).map((attribute) => attribute.id)
    const useCaseIds = [...new Set(attributeIds.flatMap((attributeId) => useCasesForAttribute(attributeId, period)))]
    const since = deviations.reduce(
      (earliest, deviation) => (periodIndex(deviation.since) < periodIndex(earliest) ? deviation.since : earliest),
      deviations[0]!.since,
    )

    return { termId, termName: term.name, useCaseIds, deviations, since }
  })
}

export function conflictForTerm(termId: string, period: Period): Conflict | null {
  return conflicts(period).find((conflict) => conflict.termId === termId) ?? null
}

export function conflictCount(period: Period): number {
  return conflicts(period).length
}
