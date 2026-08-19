import { entities, deliversIn, historyDepth, stillOnboarding } from '../model/entities'
import { deliveryFor } from '../model/deliveries'
import { attributeById } from '../model/attributes'
import { isSourced } from '../model/sources'
import { createRng } from '../model/rng'
import type { Period } from '../model/periods'

/**
 * Coverage is not stored anywhere. It is the entity's delivery completeness
 * for that month, adjusted for whether the attribute is derived — a derived
 * attribute can only be as complete as the inputs behind it, which is exactly
 * why derived attributes are where coverage quietly erodes. Nobody writes down
 * that erosion; it falls out of counting, and it moves the moment a delivery
 * or an onboarding date does.
 *
 * Delivery completeness alone is not enough, though, because it is a property
 * of the entity and of nothing else: derive a whole column from it and every
 * sourced attribute in the estate reports the identical percentage. Real
 * estates do not look like that — one field is populated everywhere, the next
 * is patchy at one entity and fine at the rest — and a two-hundred-row list
 * whose coverage column never moves announces within seconds that the numbers
 * were generated. So each attribute/entity pair carries its own factor.
 */

/** A derived attribute is no more complete than the inputs behind it. */
export const DERIVED_PENALTY = 0.92

const FACTOR_FLOOR = 0.85

/**
 * The per-pair factor: how well THIS field happens to be populated at THIS
 * entity. Seeded from the pair, so the same pair always answers the same and
 * the estate stays reproducible — nothing is stored, and nothing drifts
 * between two renders of the same screen.
 *
 * The band is [0.85, 1.0] and its width is load-bearing rather than
 * decorative. Wide enough that the column visibly varies; narrow enough that
 * an attribute's answer stays mostly a property of the estate rather than of
 * the seed.
 *
 * It used to say the band could not on its own carry an attribute across the
 * thresholds in availability.ts. That stopped being true when those became a
 * test on the weakest entity rather than on a mean: the entity term is common
 * to every attribute at a period, so this factor is now precisely what
 * separates one attribute from another at the FULL_PRESENCE bar. That is the
 * intended behaviour — it is how "do we have this?" varies by attribute at
 * all — but it does mean the band is the sensitive number here, and widening
 * it moves seven-degree answers.
 */
export function coverageFactor(attributeId: string, entityId: string): number {
  const rng = createRng(`coverage:${attributeId}:${entityId}`)
  return FACTOR_FLOOR + rng() * (1 - FACTOR_FLOOR)
}

export interface CoverageRow {
  entityId: string
  entityName: string
  fraction: number
  historyMonths: number
  /**
   * Whether this row is a migration figure rather than a steady-state one —
   * `stillOnboarding`'s answer, carried on the row so that everything reading
   * coverage reads the same one. Deriving it here from `historyMonths` is what
   * put the availability answer and the sourcing screen at odds about the whole
   * of 2022: the months alone cannot see the edge of the record.
   */
  onboarding: boolean
}

export function coverageForAttribute(attributeId: string, period: Period): CoverageRow[] {
  const attribute = attributeById(attributeId)
  const derivedPenalty = attribute.derived ? DERIVED_PENALTY : 1
  const sourced = isSourced(attributeId)

  return entities
    .filter((entity) => deliversIn(entity, period))
    .map((entity) => {
      const delivery = deliveryFor(entity.id, period)
      /**
       * An attribute with no source registered is at zero everywhere, and the
       * entity rows still appear. They have to: the entity is delivering, it
       * is this field that is absent from what it sends, and dropping the
       * rows would say the opposite — that nobody was delivering at all.
       */
      const fraction = sourced
        ? (delivery?.completeness ?? 0) * coverageFactor(attributeId, entity.id) * derivedPenalty
        : 0

      return {
        entityId: entity.id,
        entityName: entity.name,
        fraction,
        historyMonths: historyDepth(entity, period),
        onboarding: stillOnboarding(entity, period),
      }
    })
}

export function overallCoverage(attributeId: string, period: Period): number {
  const rows = coverageForAttribute(attributeId, period)
  if (rows.length === 0) return 0
  return rows.reduce((total, row) => total + row.fraction, 0) / rows.length
}
