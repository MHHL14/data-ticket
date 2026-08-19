import { agreementFor, agreementInForceAsAt, standardAsAt } from '../model/agreements'
import { deliveryFor } from '../model/deliveries'
import { entities, entityById, deliversIn, historyDepth } from '../model/entities'
import { periodLabel, periods, periodIndex, type Period } from '../model/periods'

/**
 * What arrived, when, and how much of it — per entity per period, and then the
 * shape of it across the whole history.
 *
 * A single month answers "was this one late". Fifty-four months answer the
 * question a reporting calendar is actually run on: is this the same close
 * slipping every year, or was it once. Those two answers cost completely
 * different things — one is a conversation with an entity, the other is a
 * change to the calendar — and today nobody can tell them apart without going
 * back through four years of mail.
 *
 * THE PATTERN IS DERIVED FROM THE RUNS, NOT AUTHORED BESIDE THEM.
 *
 * Nothing in `deliveries.ts` says "the January problem". The detector below
 * reads the deliveries an entity has actually made and reports what recurs.
 * That distinction is the whole value: a pattern written down next to the data
 * is an assertion a reader has to take on trust, and a pattern found in the
 * data is one they can check by clicking through to the months it names.
 *
 * The detector is deliberately conservative in both directions. It will not
 * call two occurrences a pattern, because a pattern detector allowed to round
 * up is worse than none. And it never drops a late delivery on the floor: what
 * recurs is reported as a pattern, what does not is reported as isolated, and
 * between them they account for every late delivery in the record exactly once.
 */

export interface TimelinessRow {
  entityId: string
  period: Period
  /** Days past the deadline; zero when it arrived inside it. */
  daysLate: number
  onTime: boolean
  /** The fraction of what is in scope that actually arrived. */
  completeness: number
  /** What the agreement asked for, as at this period. */
  agreedCompleteness: number
  meetsStandard: boolean
  /** Working days after the close the agreement allows, as at this period. */
  deadlineDays: number
}

/**
 * One entity, one period — or null, because an entity that had not onboarded
 * did not deliver anything to be late about. A zero here would be a delivery
 * of nothing rather than the absence of one, and the two read identically on
 * a screen.
 */
export function timelinessFor(entityId: string, period: Period): TimelinessRow | null {
  const entity = entityById(entityId)
  if (!deliversIn(entity, period)) return null

  const delivery = deliveryFor(entityId, period)
  if (!delivery) return null

  const agreement = agreementFor(entityId)
  const standard = agreementInForceAsAt(agreement, period)
    ? standardAsAt(agreement, period)
    : { completenessStandard: agreement.completenessStandard, deadlineDays: agreement.deadlineDays }

  return {
    entityId,
    period,
    daysLate: delivery.daysLate,
    onTime: delivery.daysLate === 0,
    completeness: delivery.completeness,
    agreedCompleteness: standard.completenessStandard,
    meetsStandard: delivery.completeness >= standard.completenessStandard,
    deadlineDays: standard.deadlineDays,
  }
}

/** Every month the entity has delivered, up to and including the period. Empty before it onboarded. */
export function timelinessHistory(entityId: string, upTo: Period): TimelinessRow[] {
  const last = periodIndex(upTo)

  return periods
    .filter((period) => periodIndex(period) <= last)
    .map((period) => timelinessFor(entityId, period))
    .filter((row): row is TimelinessRow => row !== null)
}

/** The entities delivering less than they signed up to, as at the period. Counted, never stored. */
export function entitiesBelowStandard(period: Period): string[] {
  return entities
    .map((entity) => timelinessFor(entity.id, period))
    .filter((row): row is TimelinessRow => row !== null && !row.meetsStandard)
    .map((row) => row.entityId)
}

export type PatternKind =
  /** The same calendar month, late every time the entity delivered it. */
  | 'recurring-month'
  /** The same calendar quarter, slipping every year, with no single month behind it. */
  | 'recurring-quarter'
  /** Late, with nothing around it that recurs. */
  | 'isolated'

export interface LatenessPattern {
  entityId: string
  kind: PatternKind
  /** What was found, in one sentence. */
  what: string
  /** Every period it was found in, in order. */
  occurrences: Period[]
}

/**
 * Three is the floor for calling something recurring, and it is a judgement
 * rather than a statistic. Two late Januaries is a coincidence anybody in the
 * room can wave away, and rightly — the detector would be arguing from a pair.
 * Three is the point at which the person who runs that close stops arguing and
 * starts remembering why.
 */
const MIN_OCCURRENCES = 3

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function monthOf(period: Period): number {
  return Number(period.split('-')[1])
}

function yearOf(period: Period): number {
  return Number(period.split('-')[0])
}

function quarterOf(period: Period): number {
  return Math.ceil(monthOf(period) / 3)
}

/**
 * What recurs in one entity's history, and what is simply late.
 *
 * The month test runs first and the quarter test defers to it. A quarter that
 * slips because one month in it always slips is the same finding stated more
 * weakly, and reporting both would count one problem twice — which is how a
 * screen ends up claiming an estate has more wrong with it than it has.
 */
export function latenessPatterns(entityId: string, upTo: Period): LatenessPattern[] {
  const history = timelinessHistory(entityId, upTo)
  const late = history.filter((row) => row.daysLate > 0)
  if (late.length === 0) return []

  const entityName = entityById(entityId).name
  const found: LatenessPattern[] = []
  const accounted = new Set<Period>()

  for (let month = 1; month <= 12; month += 1) {
    const delivered = history.filter((row) => monthOf(row.period) === month)
    if (delivered.length < MIN_OCCURRENCES) continue
    if (!delivered.every((row) => row.daysLate > 0)) continue

    const occurrences = delivered.map((row) => row.period)
    for (const period of occurrences) accounted.add(period)

    found.push({
      entityId,
      kind: 'recurring-month',
      what: `Every one of the ${occurrences.length} ${MONTH_NAMES[month - 1]} deliveries ${entityName} has made arrived late. Nothing in the record says why.`,
      occurrences,
    })
  }

  for (let quarter = 1; quarter <= 4; quarter += 1) {
    const delivered = history.filter((row) => quarterOf(row.period) === quarter)
    const years = [...new Set(delivered.map((row) => yearOf(row.period)))]
    if (years.length < MIN_OCCURRENCES) continue
    if (!years.every((year) => delivered.some((row) => yearOf(row.period) === year && row.daysLate > 0))) continue

    const occurrences = delivered.filter((row) => row.daysLate > 0).map((row) => row.period)
    // Already explained, and more precisely, by the month test above.
    if (occurrences.every((period) => accounted.has(period))) continue

    const months = new Set(occurrences.map((period) => monthOf(period)))
    for (const period of occurrences) accounted.add(period)

    found.push({
      entityId,
      kind: 'recurring-quarter',
      what: `Q${quarter} has slipped in every one of the ${years.length} years ${entityName} has delivered it, in ${months.size} different months — so nothing at month level shows it.`,
      occurrences,
    })
  }

  const isolated = late.filter((row) => !accounted.has(row.period)).map((row) => row.period)
  if (isolated.length > 0) {
    found.push({
      entityId,
      kind: 'isolated',
      what:
        isolated.length === 1
          ? `One late delivery, ${periodLabel(isolated[0]!)}, with nothing before or after it that looks like it.`
          : `${isolated.length} late deliveries with nothing recurring behind them: ${isolated.map(periodLabel).join(', ')}.`,
      occurrences: isolated,
    })
  }

  return found
}

/** Every pattern across the six entities, as at the period. */
export function estateLatenessPatterns(upTo: Period): LatenessPattern[] {
  return entities.flatMap((entity) => latenessPatterns(entity.id, upTo))
}

/**
 * IS THE SERIES LONG ENOUGH TO MODEL ON?
 *
 * Three of the ten consumers develop on history rather than on a position:
 * the PD model, the LGD/EAD models and the validation that backtests them.
 * What they ask for is five years of consistent observations, and the two
 * numbers below are that requirement split into the two questions a model
 * team actually asks in that order.
 *
 * MODEL_TARGET_MONTHS is the five years. No entity in this record reaches it,
 * because the record itself is 54 months deep — which is a fact about the
 * record and not about the bank, and stating it is honest where quietly
 * lowering the bar to something everybody clears would not be.
 *
 * MODEL_MINIMUM_MONTHS is the floor beneath which an entity cannot be in the
 * development sample at all. Three years is the shortest window the modelling
 * standards in this trade accept for a rating model, and it is the line that
 * separates *wait a while longer* from *exclude it and say so in the model
 * documentation*. Those are different decisions with different costs, which is
 * the whole reason the two thresholds are not one.
 *
 * Both are compared against the entity's own history at the chosen period, so
 * this moves as onboarding recedes: an entity that is out of the sample today
 * is in it in two years, and the environment can show which month that happens
 * in rather than asserting a verdict that never changes.
 */
export const MODEL_TARGET_MONTHS = 60
export const MODEL_MINIMUM_MONTHS = 36

export interface ModelHistoryVerdict {
  entityId: string
  /** Months delivered as at the period. Zero before it onboarded. */
  months: number
  /** Whether it can be in a model development sample at all. */
  supportsSample: boolean
  /** Months short of the floor; zero once it clears it. */
  shortOfMinimum: number
  /** Months short of the five years, which every entity in this record still is. */
  shortOfTarget: number
}

export function modelHistory(entityId: string, period: Period): ModelHistoryVerdict {
  const months = historyDepth(entityById(entityId), period)

  return {
    entityId,
    months,
    supportsSample: months >= MODEL_MINIMUM_MONTHS,
    shortOfMinimum: Math.max(0, MODEL_MINIMUM_MONTHS - months),
    shortOfTarget: Math.max(0, MODEL_TARGET_MONTHS - months),
  }
}

/**
 * The entities delivering at this period whose series is too short to model
 * on. Live entities only: an entity that had not onboarded is not short of
 * history, it is absent, and reporting the two as one thing would put four
 * years of phantom findings in front of a reader.
 */
export function entitiesShortOfModelHistory(period: Period): ModelHistoryVerdict[] {
  return entities
    .filter((entity) => deliversIn(entity, period))
    .map((entity) => modelHistory(entity.id, period))
    .filter((verdict) => !verdict.supportsSample)
}
