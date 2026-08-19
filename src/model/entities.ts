import type { DeliveringEntity } from './types'
import { periodIndex, type Period } from './periods'

/**
 * The six entities delivering through the standard source feed. Their onboarding
 * dates carry real weight: they are why coverage differs between entities, and
 * why two of them cannot support a model that needs five years of consistent
 * observations. That is not a flaw in the dataset — it is exactly where model
 * teams get stuck, and the environment computes it rather than asserting it.
 */
export const entities: readonly DeliveringEntity[] = [
  { id: 'mainbank', name: 'Mainbank', onboardedAt: '2022-01', targetCoverage: 0.98 },
  { id: 'ics', name: 'ICS', onboardedAt: '2022-01', targetCoverage: 0.94 },
  { id: 'new10', name: 'New10', onboardedAt: '2022-07', targetCoverage: 0.91 },
  { id: 'neuflize', name: 'Neuflize', onboardedAt: '2023-01', targetCoverage: 0.88 },
  { id: 'aahg', name: 'AAHG', onboardedAt: '2025-10', targetCoverage: 0.41 },
  { id: 'clearing', name: 'Clearing', onboardedAt: '2026-01', targetCoverage: 0.33 },
]

export function entityById(id: string): DeliveringEntity {
  const entity = entities.find((candidate) => candidate.id === id)
  if (!entity) throw new Error(`Unknown entity: ${id}`)
  return entity
}

export function deliversIn(entity: DeliveringEntity, period: Period): boolean {
  return periodIndex(period) >= periodIndex(entity.onboardedAt)
}

/** How many months this entity has delivered, as at the given period. */
export function historyDepth(entity: DeliveringEntity, period: Period): number {
  const start = periodIndex(entity.onboardedAt)
  const now = periodIndex(period)
  return now < start ? 0 : now - start + 1
}
