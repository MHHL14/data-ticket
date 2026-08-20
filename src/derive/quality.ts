import { deviationsIn, runsIn, runsForRule, type DQRun } from '../model/dqRuns'
import { isGuardedAsAt, ruleById, rulesForAttributeAsAt, type RuleCategory } from '../model/dqRules'
import { attributeById } from '../model/attributes'
import { controlsAsAt, controlsForAttribute } from '../model/controls'
import { packFor } from '../model/evidence'
import { chainTo } from '../model/transformations'
import { useCasesForAttribute } from '../model/requirements'
import { periodIndex, type Period } from '../model/periods'
import { consumersServed, productHolding } from './build'

/**
 * WHAT PASSED, WHAT DID NOT, AND WHO IS DOWNSTREAM OF THE DIFFERENCE.
 *
 * Nothing here is stored. The pass rate is counted off the runs of the period
 * every time it is asked for, which is the only way a period switch can be
 * believed — and the entity split adds up to the estate figure because it is
 * one population counted two ways rather than two populations.
 *
 * **The estate-wide pass rate is an average over six books in wildly different
 * health, and on its own it is close to useless.** Two entities are mid
 * migration and fail most of what runs against them; the other four are fine.
 * A single figure is true of nobody, which is why `qualityForEntity` exists
 * beside it and why any screen showing one without the other is misleading by
 * omission rather than by arithmetic.
 *
 * **Who is downstream is walked, not asserted.** The chain from an attribute
 * to a consumer already exists in the integration block: the product that
 * publishes the attribute, the consumer data sets drawn from it, the consumers
 * those sets were built for. This derivation asks that chain rather than
 * reading the requirement register and calling the answer the same thing —
 * because they are not the same answer. Ten consumers ask for days past due;
 * three of them have a data set built for them. The other seven take an
 * extract, which is a different sentence, a different risk, and kept in its
 * own field so that nobody can print one and mean the other.
 *
 * The walked answer is also not a subset of the register, which is the part
 * that surprises people: a consumer data set carries a whole product, so it
 * delivers attributes to consumers that never requested them. An impact
 * analysis run off the requirement register therefore tells the wrong people —
 * it misses everybody a data set carries it to by default, and it warns
 * everybody who asked and never got a built path.
 */

export interface QualitySummary {
  period: Period
  /** Runs that actually ran: passed plus deviated, and never the not-run. */
  checked: number
  passed: number
  deviated: number
  /** Checks that could not run — no feed behind them, or a book that was not there. */
  notRun: number
  /** Passed over checked. Zero where nothing ran, which is not the same as nothing failing. */
  passRate: number
}

function summarise(period: Period, runs: DQRun[]): QualitySummary {
  const passed = runs.filter((run) => run.outcome === 'passed').length
  const deviated = runs.filter((run) => run.outcome === 'deviated').length
  const notRun = runs.filter((run) => run.outcome === 'not-run').length
  const checked = passed + deviated

  return {
    period,
    checked,
    passed,
    deviated,
    notRun,
    passRate: checked === 0 ? 0 : passed / checked,
  }
}

export function qualityAsAt(period: Period): QualitySummary {
  return summarise(period, runsIn(period))
}

/**
 * The same figure for one entity. An entity that was not delivering answers
 * zero checked rather than a pass rate of nothing: a book that was not there
 * did not pass.
 */
export function qualityForEntity(entityId: string, period: Period): QualitySummary {
  return summarise(
    period,
    runsIn(period).filter((run) => run.entityId === entityId),
  )
}

export interface Deviation {
  ruleId: string
  attributeId: string
  entityId: string
  period: Period
  category: RuleCategory
  recordsChecked: number
  recordsDeviating: number
  note: string
  /**
   * The first month of the unbroken run of deviations this one belongs to.
   * Walked back through the runs: a deviation that has been there for a year
   * and one that started this month are different problems, and only one of
   * them is news.
   */
  deviatingSince: Period
  /** The consumers a built data set actually carries this to. */
  consumers: string[]
  /**
   * The consumers that asked for the attribute and have no data set behind
   * them. They are downstream of this too — through an extract nobody
   * models — and printing them as served would claim a chain that is not
   * there.
   */
  takingAnExtract: string[]
}

/** The month this rule started deviating at this entity, walking back while it kept doing so. */
function deviatingSince(run: DQRun): Period {
  const history = runsForRule(run.ruleId)
    .filter((candidate) => candidate.entityId === run.entityId)
    .sort((left, right) => periodIndex(left.period) - periodIndex(right.period))

  const at = history.findIndex((candidate) => candidate.period === run.period)
  let start = at

  while (start > 0 && history[start - 1]!.outcome === 'deviated') start -= 1

  return history[start]?.period ?? run.period
}

function toDeviation(run: DQRun): Deviation {
  const rule = ruleById(run.ruleId)
  const product = productHolding(rule.attributeId)
  const served = product === null ? [] : consumersServed(product.id, run.period)
  const asking = useCasesForAttribute(rule.attributeId, run.period)

  return {
    ruleId: run.ruleId,
    attributeId: rule.attributeId,
    entityId: run.entityId,
    period: run.period,
    category: rule.category,
    recordsChecked: run.recordsChecked,
    recordsDeviating: run.recordsDeviating,
    note: run.note,
    deviatingSince: deviatingSince(run),
    consumers: served,
    takingAnExtract: asking.filter((useCaseId) => !served.includes(useCaseId)),
  }
}

/** Everything the period's checks found, with what is downstream of each. */
export function openDeviations(period: Period): Deviation[] {
  return deviationsIn(period).map(toDeviation)
}

export function deviationsForAttribute(attributeId: string, period: Period): Deviation[] {
  return deviationsIn(period)
    .filter((run) => ruleById(run.ruleId).attributeId === attributeId)
    .map(toDeviation)
}

/**
 * The deviations to look at first: the ones with the most records behind them.
 * Not a severity score — nothing in this estate assigns severities, and
 * inventing one would be the environment deciding something a person has to.
 */
export function worstDeviations(period: Period, count = 10): Deviation[] {
  return openDeviations(period)
    .sort((left, right) => right.recordsDeviating - left.recordsDeviating)
    .slice(0, count)
}

/**
 * The deviations that have been there since before the period. What makes this
 * worth counting separately is that nothing in the estate ever closes one: a
 * check that has deviated every month for two years reads exactly like one
 * that deviated this morning on every screen that shows only the current
 * month.
 */
export function standingDeviations(period: Period): Deviation[] {
  return openDeviations(period).filter((deviation) => deviation.deviatingSince !== period)
}

/**
 * CAN WE TRUST IT, AND CAN WE PROVE IT — FOR ANY SET OF ATTRIBUTES, FROM ONE
 * FUNCTION.
 *
 * Five drawers ask this question about overlapping sets of the same attributes:
 * one attribute in the requirements block, the attributes a register is the
 * record for in sourcing, the attributes a product publishes and the ones a
 * step produces in integration, and the whole month in quality. Each of them
 * used to say, in its own words, that no quality rule was modelled in this
 * environment — which was true, and stopped being true, and would have gone on
 * being said in four places at once.
 *
 * Composing the answer in each drawer would have been the same mistake wearing
 * a different hat: four counts of one population, agreeing until the first time
 * anybody changed a rule. So there is one function, five readers, and a visitor
 * who opens an attribute, the register it comes from and the product it lands
 * in gets three views of one arithmetic rather than three arithmetics.
 *
 * The chain figure deliberately reaches for the integration block's own
 * function rather than the lineage graph's: whether a product's chain can be
 * read end to end is a figure that block already prints, and counting it a
 * second way here is exactly the failure this file exists not to repeat.
 */
export interface AssuranceSummary {
  attributes: number
  critical: number
  /** Attributes with at least one check in force at the period. */
  guarded: number
  /** Critical elements with nothing standing over them. */
  uncovered: number
  /** Checks in force over these attributes at the period. */
  rules: number
  /** What those checks found this month, across every entity. */
  deviations: number
  /** Controls standing over these attributes at the period. */
  controls: number
  /** Of those controls, the ones with an assembled pack for this month. */
  evidenced: number
  /** The products publishing these attributes whose chain nobody can read end to end. */
  chainsUnreadable: number
  /** How many products publish them at all — the denominator for the figure above. */
  chains: number
}

export function assuranceOf(attributeIds: readonly string[], period: Period): AssuranceSummary {
  const unique = [...new Set(attributeIds)]
  const standing = new Set(controlsAsAt(period).map((control) => control.id))

  const controls = unique.flatMap((attributeId) =>
    controlsForAttribute(attributeId).filter((control) => standing.has(control.id)),
  )

  const products = [
    ...new Set(
      unique
        .map((attributeId) => productHolding(attributeId))
        .filter((product): product is NonNullable<typeof product> => product !== null)
        .map((product) => product.id),
    ),
  ]

  return {
    attributes: unique.length,
    critical: unique.filter((attributeId) => attributeById(attributeId).cde).length,
    guarded: unique.filter((attributeId) => isGuardedAsAt(attributeId, period)).length,
    uncovered: unique.filter(
      (attributeId) => attributeById(attributeId).cde && controlsForAttribute(attributeId).length === 0,
    ).length,
    rules: unique.reduce((total, attributeId) => total + rulesForAttributeAsAt(attributeId, period).length, 0),
    deviations: unique.reduce((total, attributeId) => total + deviationsForAttribute(attributeId, period).length, 0),
    controls: controls.length,
    evidenced: controls.filter((control) => packFor(control.id, period) !== null).length,
    chains: products.length,
    chainsUnreadable: products.filter((productId) => !chainTo(productId, period).documented).length,
  }
}

/** The attributes the period's deviations sit on, most-affected first. */
export function attributesDeviating(period: Period): { attributeId: string; deviations: number; records: number }[] {
  const byAttribute = new Map<string, { attributeId: string; deviations: number; records: number }>()

  for (const run of deviationsIn(period)) {
    const attributeId = ruleById(run.ruleId).attributeId
    const existing = byAttribute.get(attributeId) ?? { attributeId, deviations: 0, records: 0 }
    existing.deviations += 1
    existing.records += run.recordsDeviating
    byAttribute.set(attributeId, existing)
  }

  return [...byAttribute.values()].sort((left, right) => right.records - left.records)
}
