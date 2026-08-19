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

/**
 * An entity inside its first twelve months has not completed a full annual
 * reporting cycle: what it sends are migration figures rather than steady-state
 * ones, and they say more about the onboarding programme than about the data.
 * Twelve months is where that line sits, and it is the line the seven-degree
 * answer judges on.
 */
export const STEADY_STATE_MONTHS = 12

/**
 * Whether this entity onboarded inside the record at all.
 *
 * The record opens in its first period with two entities already delivering:
 * they did not onboard into it, they were there when it began. Every rule that
 * has to tell the two apart — the onboarding ramp in the deliveries, who counts
 * as still onboarding, how many entities joined across the history — asks this
 * one question, and it was written out separately in each of those places.
 */
export function joinedDuringTheRecord(entity: DeliveringEntity): boolean {
  return periodIndex(entity.onboardedAt) > 0
}

/**
 * STILL ONBOARDING, OR SIMPLY EARLY IN THE RECORD.
 *
 * THIS IS A PROPERTY OF AN ENTITY AND A PERIOD, WHICH IS WHY IT LIVES HERE AND
 * NOT IN EITHER SCREEN THAT ASKS.
 *
 * Two screens ask it. The sourcing screen prints who is in steady state and who
 * is still onboarding; every attribute drawer prints the same word again, one
 * click away, in the line that says which entities the availability answer was
 * decided on. They computed it separately and disagreed for the whole of 2022 —
 * the sourcing screen applied the clause below and the availability basis did
 * not — so a visitor could hold open one screen saying "2 are in steady state,
 * every figure below is a steady-state figure" and another naming nobody as
 * onboarding while judging on entities it had just excluded as migration cases.
 *
 * THE CLAUSE. Two entities were already delivering when this record opened: it
 * begins in January 2022, it does not begin with them arriving. You cannot
 * onboard before the record starts, so an entity delivering from the first
 * period is at steady state from the first period. Judged on the twelve months
 * alone the screen read "0 in steady state, 2 still onboarding — migration
 * figures rather than steady-state ones" directly above deliveries of 96% and
 * 93%. It is the same edge-of-the-record mistake the delivery generator made
 * when it ramped entities that never onboarded, and it is corrected the same
 * way.
 *
 * An entity that has not onboarded at all answers false: it is absent, not
 * onboarding, and reporting the two as one thing would put four years of
 * phantom onboarding in front of a reader.
 */
export function stillOnboarding(entity: DeliveringEntity, period: Period): boolean {
  if (!deliversIn(entity, period)) return false
  if (!joinedDuringTheRecord(entity)) return false
  return historyDepth(entity, period) < STEADY_STATE_MONTHS
}
