import { entities, deliversIn, historyDepth } from '../model/entities'
import { deliveryFor } from '../model/deliveries'
import { attributeById } from '../model/attributes'
import type { Period } from '../model/periods'

/**
 * Coverage is not stored anywhere. It is the entity's delivery completeness
 * for that month, adjusted for whether the attribute is derived — a derived
 * attribute can only be as complete as the inputs behind it, which is exactly
 * why derived attributes are where coverage quietly erodes. Nobody writes down
 * that erosion; it falls out of counting, and it moves the moment a delivery
 * or an onboarding date does.
 */

export interface CoverageRow {
  entityId: string
  entityName: string
  fraction: number
  historyMonths: number
}

export function coverageForAttribute(attributeId: string, period: Period): CoverageRow[] {
  const attribute = attributeById(attributeId)
  const derivedPenalty = attribute.derived ? 0.92 : 1

  return entities
    .filter((entity) => deliversIn(entity, period))
    .map((entity) => {
      const delivery = deliveryFor(entity.id, period)
      return {
        entityId: entity.id,
        entityName: entity.name,
        fraction: (delivery?.completeness ?? 0) * derivedPenalty,
        historyMonths: historyDepth(entity, period),
      }
    })
}

export function overallCoverage(attributeId: string, period: Period): number {
  const rows = coverageForAttribute(attributeId, period)
  if (rows.length === 0) return 0
  return rows.reduce((total, row) => total + row.fraction, 0) / rows.length
}
