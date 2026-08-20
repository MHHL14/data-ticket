import { dqRules, ruleById, type DQRule } from './dqRules'
import { attributeById } from './attributes'
import { isSourced } from './sources'
import { entities, deliversIn, entityById } from './entities'
import { deliveryFor } from './deliveries'
import { agreementFor, standardAsAt } from './agreements'
import { BOOK_GROWTH_PER_MONTH } from './rebuilds'
import { inForceAsAt, periodIndex, periods, type Period } from './periods'
import { createRng } from './rng'
import { coverageForAttribute } from '../derive/coverage'

/**
 * EVERY RULE, EVERY MONTH, AGAINST WHAT ACTUALLY ARRIVED.
 *
 * A rule runs per period against the deliveries of that period and reports one
 * of three things: it passed, it deviated on a stated number of records, or it
 * did not run at all. One row per rule per entity, because a check that reads
 * six books produces six answers and reporting them as one would hide the only
 * thing worth knowing — which entity it failed at.
 *
 * **Nothing here invents a scar.** Every deviation in this file is a
 * consequence of something the rest of the estate already holds, and each one
 * disappears if you take its cause away.
 *
 * A check that asks whether a value is the one in force at the close deviates
 * in the month that entity's delivery arrived late. The estate already carries
 * ten late deliveries — the January close that runs into one entity every
 * year, the fourth quarter that slips at another, the two days in June 2026 —
 * and this is what they look like from the quality side. Set `daysLate` to
 * zero and the deviation is gone.
 *
 * A check on whether two fields agree deviates where an entity delivered less
 * than its agreement asked for. That is what a migrated book looks like: dates
 * assembled from two systems do not line up, and the entity this bites hardest
 * is the one the sourcing block already shows delivering under half of what it
 * signed for. Nothing in this file names it.
 *
 * A check that a field is populated deviates where the coverage of that
 * attribute at that entity falls under the bar the rule states. Coverage is
 * not recomputed here — it is read from the one function the whole environment
 * counts it with, which is why this model imports a derivation rather than
 * doing the arithmetic again. A second definition of coverage is exactly the
 * failure this project has already found five times.
 *
 * A check on whether an appraised value moved believably deviates in the
 * fourth quarter, every year, because that is when the revaluation runs. That
 * one event is already in the record from the other side: it is what holds one
 * entity's feed at a different month of each fourth quarter, which is why the
 * timeliness detector reports a quarter there and no month.
 *
 * And one rule has never run at all, because no register was ever registered
 * for the attribute it guards. Not a status written on the rule: `isSourced`
 * answers it, and registering a source starts the runs.
 */

export type RunOutcome = 'passed' | 'deviated' | 'not-run'

export interface DQRun {
  ruleId: string
  entityId: string
  period: Period
  outcome: RunOutcome
  /** The records the check read. Zero where it did not run. */
  recordsChecked: number
  /** The records that failed it. Zero unless it deviated. */
  recordsDeviating: number
  /** Why it deviated, or why it did not run. Empty for an ordinary pass. */
  note: string
}

/**
 * THE BOOK EACH ENTITY DELIVERS, AT THE OPEN.
 *
 * An assumption, and the only one in this file: nothing else in the estate
 * says how large each entity's book is, and a deviation count means nothing
 * without a volume behind it. The ladder is the relative one the rest of the
 * environment already implies — the main bank an order of magnitude above the
 * rest, the two newest entities small — and every figure derived from it is a
 * count of records rather than a claim about the bank.
 */
const BOOK_AT_OPEN: Record<string, number> = {
  mainbank: 1_840_000,
  ics: 410_000,
  new10: 37_000,
  neuflize: 94_000,
  aahg: 138_000,
  clearing: 22_000,
}

/** The fourth quarter, when the collateral revaluation runs across the whole book. */
const REVALUATION_QUARTER = 4

/**
 * The attribute the revaluation moves. Named rather than inferred, because
 * what a year-end revaluation reprices is collateral and nothing else — and a
 * generator that spread it across every plausibility check would be reporting
 * an estate-wide event that never happened.
 */
const REVALUED_ATTRIBUTE_ID = 'collateral-value'

/** The dull deviations. Low enough to read as texture, high enough that a clean column means something. */
const ORDINARY_DEVIATION_RATE = 0.012

/** How stale a late delivery leaves the values a currency check reads. */
const STALE_BASE_SHARE = 0.08
const STALE_SHARE_PER_DAY = 0.05

/** Whether the year-end collateral revaluation runs in this period. */
export function inRevaluationWindow(period: Period): boolean {
  return Math.ceil(Number(period.split('-')[1]) / 3) === REVALUATION_QUARTER
}

/**
 * The records a check reads at this entity in this period — the book, grown at
 * the same rate the rebuild durations grow at, because it is the same book
 * growing. Zero before the entity onboarded: a check against a book that is
 * not there read nothing, which is not the same as reading nothing wrong.
 */
export function recordsInScope(entityId: string, period: Period): number {
  const entity = entityById(entityId)
  if (!deliversIn(entity, period)) return 0

  const book = BOOK_AT_OPEN[entityId] ?? 0
  return Math.round(book * (1 + BOOK_GROWTH_PER_MONTH * periodIndex(period)))
}

/**
 * How much of this rule's population a delivery shortfall actually touches.
 * Seeded from the rule, so the same rule always answers the same and two
 * checks on one attribute do not report identical counts — which is what
 * would give the whole column away as generated.
 */
function sensitivityOf(rule: DQRule): number {
  return 0.05 + createRng(`dq-sensitivity:${rule.id}`)() * 0.35
}

/**
 * Coverage of one attribute at one entity, read from the single function the
 * environment counts coverage with. Cached per attribute and period because
 * this is asked once per rule per entity per month and the underlying call
 * builds a row per entity every time.
 */
const COVERAGE_CACHE = new Map<string, Map<string, number>>()

function coverageOf(attributeId: string, entityId: string, period: Period): number {
  const key = `${attributeId}:${period}`
  let byEntity = COVERAGE_CACHE.get(key)

  if (byEntity === undefined) {
    byEntity = new Map(coverageForAttribute(attributeId, period).map((row) => [row.entityId, row.fraction]))
    COVERAGE_CACHE.set(key, byEntity)
  }

  return byEntity.get(entityId) ?? 0
}

interface Verdict {
  share: number
  note: string
}

const CLEAN: Verdict = { share: 0, note: '' }

/**
 * What this check found at this entity this month. One function, five
 * categories, and every branch reaching outside this file for its cause.
 */
function verdictFor(rule: DQRule, entityId: string, period: Period, coverage: number): Verdict {
  const delivery = deliveryFor(entityId, period)
  if (delivery === null) return CLEAN

  const entityName = entityById(entityId).name

  switch (rule.category) {
    case 'completeness': {
      const bar = rule.threshold ?? 0
      if (coverage >= bar) return CLEAN
      return {
        share: 1 - coverage,
        // To one decimal, because two figures that round to the same whole
        // number read as a check failing itself.
        note: `${(coverage * 100).toFixed(1)} per cent of the records in scope carry a value, against the ${(bar * 100).toFixed(1)} per cent this check asks for.`,
      }
    }

    case 'consistency': {
      const standard = standardAsAt(agreementFor(entityId), period)
      const shortfall = standard.completenessStandard - delivery.completeness
      if (shortfall <= 0) return CLEAN
      return {
        share: shortfall * sensitivityOf(rule),
        note: `${entityName} delivered ${Math.round(delivery.completeness * 100)} per cent of what the agreement asks for this month, and what did not arrive is what this check compares against.`,
      }
    }

    case 'timeliness': {
      if (delivery.daysLate === 0) return CLEAN
      return {
        share: STALE_BASE_SHARE + STALE_SHARE_PER_DAY * delivery.daysLate,
        note: `The ${entityName} delivery arrived ${delivery.daysLate} ${delivery.daysLate === 1 ? 'day' : 'days'} late, so what this check read was the position before the close rather than at it.`,
      }
    }

    case 'plausibility': {
      if (rule.attributeId !== REVALUED_ATTRIBUTE_ID || !inRevaluationWindow(period)) return CLEAN
      return {
        share: 0.05 + createRng(`dq-revaluation:${rule.id}:${entityId}:${period}`)() * 0.15,
        note: 'The year-end revaluation repriced the book, so appraised values moved by more than this check allows between two closes. It happens every fourth quarter and nothing in the record explains it as anything else.',
      }
    }

    case 'validity':
      return CLEAN
  }
}

function build(): DQRun[] {
  const result: DQRun[] = []

  for (const period of periods) {
    const live = entities.filter((entity) => deliversIn(entity, period))

    for (const rule of dqRules) {
      if (!inForceAsAt(rule.inForceFrom, period)) continue

      const fed = isSourced(rule.attributeId)

      for (const entity of live) {
        if (!fed) {
          result.push({
            ruleId: rule.id,
            entityId: entity.id,
            period,
            outcome: 'not-run',
            recordsChecked: 0,
            recordsDeviating: 0,
            note: `No register is registered to deliver ${attributeById(rule.attributeId).name.toLowerCase()}, so this check has never had anything to read.`,
          })
          continue
        }

        const coverage = coverageOf(rule.attributeId, entity.id, period)
        const inScope = recordsInScope(entity.id, period)
        /**
         * A completeness check reads the whole population, because what it is
         * looking for is the records that are not there. Every other check can
         * only read the records that carry a value at all.
         */
        const recordsChecked =
          rule.category === 'completeness' ? inScope : Math.round(inScope * coverage)

        const verdict = verdictFor(rule, entity.id, period, coverage)
        const rng = createRng(`dq-run:${rule.id}:${entity.id}:${period}`)

        const ordinary =
          verdict.share === 0 && rng() < ORDINARY_DEVIATION_RATE
            ? {
                share: 0.0005 + rng() * 0.01,
                note: 'A handful of records failed the check and were corrected by hand the following month. Nothing in the record says what they had in common.',
              }
            : verdict

        const recordsDeviating = Math.min(recordsChecked, Math.round(recordsChecked * ordinary.share))

        result.push({
          ruleId: rule.id,
          entityId: entity.id,
          period,
          outcome: recordsDeviating > 0 ? 'deviated' : 'passed',
          recordsChecked,
          recordsDeviating,
          note: recordsDeviating > 0 ? ordinary.note : '',
        })
      }
    }
  }

  return result
}

export const dqRuns: readonly DQRun[] = build()

const BY_PERIOD: ReadonlyMap<Period, DQRun[]> = (() => {
  const byPeriod = new Map<Period, DQRun[]>()
  for (const run of dqRuns) {
    const existing = byPeriod.get(run.period)
    if (existing) existing.push(run)
    else byPeriod.set(run.period, [run])
  }
  return byPeriod
})()

const BY_RULE: ReadonlyMap<string, DQRun[]> = (() => {
  const byRule = new Map<string, DQRun[]>()
  for (const run of dqRuns) {
    const existing = byRule.get(run.ruleId)
    if (existing) existing.push(run)
    else byRule.set(run.ruleId, [run])
  }
  return byRule
})()

export function runsIn(period: Period): DQRun[] {
  return BY_PERIOD.get(period) ?? []
}

export function runsForRule(ruleId: string): DQRun[] {
  return BY_RULE.get(ruleId) ?? []
}

export function runsForAttribute(attributeId: string, period: Period): DQRun[] {
  return runsIn(period).filter((run) => ruleById(run.ruleId).attributeId === attributeId)
}

/**
 * One run, asked for by name.
 *
 * A rule and an entity that never met — the entity had not onboarded, or the
 * rule was not yet in force — answer not-run rather than nothing, because the
 * question "did this check pass at this entity in January 2022" has an answer
 * and it is not silence. It is emphatically not a pass: reporting one would be
 * the environment claiming four clean years from a book that was not there.
 */
export function runFor(ruleId: string, entityId: string, period: Period): DQRun {
  const found = runsIn(period).find((run) => run.ruleId === ruleId && run.entityId === entityId)
  if (found) return found

  const rule = ruleById(ruleId)
  const live = deliversIn(entityById(entityId), period)

  return {
    ruleId,
    entityId,
    period,
    outcome: 'not-run',
    recordsChecked: 0,
    recordsDeviating: 0,
    note: live
      ? 'The rule was not yet in force this month, so nothing ran.'
      : `${entityById(entityId).name} was not delivering this month, so there was nothing for this check to read.`,
  }
}

/** The runs of the period that found something. Counted, never stored. */
export function deviationsIn(period: Period): DQRun[] {
  return runsIn(period).filter((run) => run.outcome === 'deviated')
}

/** The runs of the period that did not happen at all, whichever way they did not. */
export function notRunIn(period: Period): DQRun[] {
  return runsIn(period).filter((run) => run.outcome === 'not-run')
}

/** Every month this rule has deviated at this entity, in order. */
export function deviationHistory(ruleId: string, entityId: string): DQRun[] {
  return runsForRule(ruleId).filter((run) => run.entityId === entityId && run.outcome === 'deviated')
}
