import { entities, deliversIn, historyDepth, stillOnboarding } from '../model/entities'
import { deliveryFor } from '../model/deliveries'
import { attributeById } from '../model/attributes'
import { isSourced } from '../model/sources'
import { createRng } from '../model/rng'
import type { AssumedCoverage } from '../model/session'
import type { DeliveringEntity } from '../model/types'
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

/**
 * WHAT AN ADJUSTED ASSUMPTION DOES TO A DELIVERY.
 *
 * The coverage each entity delivers is one of the estate's stated assumptions,
 * and it is adjustable: somebody who thinks a figure is wrong sets it to what
 * they believe and everything counted from it recounts. What arrives here is
 * the level they set — the share of the book they believe that entity
 * delivers — and what comes out is a factor applied to every month of that
 * entity's history.
 *
 * A factor, not a replacement, and the difference is the whole of the design.
 * The record's series carries an onboarding ramp, symmetric noise and ten late
 * deliveries, and every one of those is a finding somewhere else in this
 * environment. Overwriting the series with a flat number would silently repair
 * all of them — the reader who set one figure would find, three screens away,
 * that an entity had stopped being late. Scaling moves the level and leaves the
 * shape exactly where it was.
 *
 * An entity whose record target is nought cannot be scaled, and answers 1: the
 * adjustment has nothing to act on, and dividing by it would produce an
 * infinity that would arrive on screen as a percentage.
 */
function assumedFactor(entity: DeliveringEntity, assumed: AssumedCoverage | undefined): number {
  const believed = assumed?.[entity.id]
  if (believed === undefined || entity.targetCoverage <= 0) return 1
  return believed / entity.targetCoverage
}

/**
 * THE POPULATION A COVERAGE ANSWER IS AN ANSWER ABOUT.
 *
 * `within` is the entities the question was asked over. Absent, it is every
 * entity delivering at that period, which is what every screen reading the
 * estate as a whole means. Given, it is exactly those and nothing else —
 * including, at the limit, none of them, which is a real answer rather than a
 * mistake: two entity lists that do not overlap have no population between
 * them, and quietly widening back to the estate would be the fault this
 * argument exists to remove.
 *
 * It matters because coverage is settled on the *weakest* entity in scope. An
 * answer counted over five entities when somebody asked about two is not
 * approximately right, it is an answer about a different bank — and the design
 * says the perimeter is the one thing no supervisory package can tell you.
 */
export function coverageForAttribute(
  attributeId: string,
  period: Period,
  assumed?: AssumedCoverage,
  within?: readonly string[],
): CoverageRow[] {
  const attribute = attributeById(attributeId)
  const derivedPenalty = attribute.derived ? DERIVED_PENALTY : 1
  const sourced = isSourced(attributeId)

  return entities
    .filter((entity) => deliversIn(entity, period))
    .filter((entity) => within === undefined || within.includes(entity.id))
    .map((entity) => {
      const delivery = deliveryFor(entity.id, period)
      const believed = assumedFactor(entity, assumed)
      /**
       * An attribute with no source registered is at zero everywhere, and the
       * entity rows still appear. They have to: the entity is delivering, it
       * is this field that is absent from what it sends, and dropping the
       * rows would say the opposite — that nobody was delivering at all.
       */
      const fraction = sourced
        ? /*
            Clamped, because the number came from a person. A visitor who sets
            an entity that signed for a third of its book to nine tenths has
            tripled every month of its history, and a cell reading 214% would
            be this environment's arithmetic visibly failing on the one screen
            arguing that it holds.
          */
          Math.min(
            1,
            (delivery?.completeness ?? 0) * believed * coverageFactor(attributeId, entity.id) * derivedPenalty,
          )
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

export function overallCoverage(attributeId: string, period: Period, assumed?: AssumedCoverage): number {
  const rows = coverageForAttribute(attributeId, period, assumed)
  if (rows.length === 0) return 0
  return rows.reduce((total, row) => total + row.fraction, 0) / rows.length
}
