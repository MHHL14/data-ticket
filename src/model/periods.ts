/**
 * Fifty-four month-ends, January 2022 through June 2026. History is what makes
 * this an environment rather than a snapshot: it is what lets the period switch
 * recompute the estate as at an earlier date, what dates definition drift, and
 * what makes reproducing a past figure a button instead of a promise.
 *
 * A period is a plain 'YYYY-MM' string so it sorts lexicographically and can go
 * straight into a URL without encoding.
 */
export type Period = string

const FIRST_YEAR = 2022
const FIRST_MONTH = 1
const LAST_YEAR = 2026
const LAST_MONTH = 6

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function build(): Period[] {
  const result: Period[] = []
  let year = FIRST_YEAR
  let month = FIRST_MONTH

  while (year < LAST_YEAR || (year === LAST_YEAR && month <= LAST_MONTH)) {
    result.push(`${year}-${String(month).padStart(2, '0')}`)
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }

  return result
}

export const periods: readonly Period[] = build()

/**
 * Built once, because periodIndex is called inside per-period generation loops
 * and again on every coverage lookup at render time; a linear scan there costs
 * roughly five times what a map lookup does over a couple of million calls.
 */
const INDEX_BY_PERIOD: ReadonlyMap<Period, number> = new Map(periods.map((period, index) => [period, index]))

/**
 * June 2026, while the calendar outside says August. That gap is deliberate:
 * reporting data for a month closes well after the month itself does, so the
 * most recent period anyone can actually report on is always a couple of months
 * behind today. An estate whose latest period were the current calendar month
 * would be claiming a close that has not happened.
 */
export const CURRENT_PERIOD: Period = periods[periods.length - 1]!

export function periodIndex(period: Period): number {
  return INDEX_BY_PERIOD.get(period) ?? -1
}

/**
 * ALREADY TRUE WHEN THE RECORD OPENS.
 *
 * The record begins in January 2022. The bank does not. Most of what it
 * describes — that a loan has a gross carrying amount, that a counterparty has
 * a sector, what "days past due" counts — was settled decades before anybody
 * started keeping this particular record, and a model with nowhere to say so
 * has to date those concepts inside the window. It did, and the result was a
 * lexicon that read "In approval" for every one of its 192 terms in January
 * 2022, above a coverage column reading 80–90 per cent: the screen stating
 * that data was flowing while nobody had yet agreed what any of it meant.
 *
 * This is the same edge-of-the-record mistake the delivery ramp made one layer
 * up, where onboarding was applied to two entities that never onboarded.
 *
 * A NAMED MARKER RATHER THAN A DATE BEFORE THE RANGE. The natural expression
 * is a month earlier than the first — '2021-12' — and it is the wrong one
 * twice over. It states something the record does not know (these terms were
 * not settled in December 2021; they were settled at some point nobody here
 * recorded), and periodIndex answers -1 for it, which is the identical answer
 * it gives for '', for '2030-01' and for a typo. A model in which "in force
 * since long before this record began" and "somebody mistyped the month" are
 * the same value cannot catch the second — so the marker is its own value,
 * every comparison goes through recordIndex, and recordIndex refuses anything
 * that is neither a period nor the marker.
 */
export const IN_FORCE_AT_OPEN = 'in-force-at-open'

/** A period in the record, or the marker for something older than the record. */
export type RecordDate = Period | typeof IN_FORCE_AT_OPEN

/**
 * Where a record date sits on the timeline.
 *
 * The marker answers 0 — no later than the first period, which is what "was
 * already true when this opened" means to every comparison the model makes.
 * It deliberately does not answer -1: see IN_FORCE_AT_OPEN above.
 */
export function recordIndex(date: RecordDate): number {
  if (date === IN_FORCE_AT_OPEN) return 0

  const index = periodIndex(date)
  if (index === -1) throw new Error(`${date} is neither a period in the record nor the in-force marker`)
  return index
}

/** Whether something dated `date` had already happened as at `period`. */
export function inForceAsAt(date: RecordDate, period: Period): boolean {
  return recordIndex(date) <= periodIndex(period)
}

/**
 * What a record date is called on screen. The marker has to reach a reader as
 * a sentence rather than as its own identifier — a screen that prints
 * "in-force-at-open" beside a definition has leaked the model into the view.
 */
export function recordDateLabel(date: RecordDate): string {
  return date === IN_FORCE_AT_OPEN ? 'before this record opens' : periodLabel(date)
}

/** Whether the string names one of the periods in range. */
export function isPeriod(value: string): boolean {
  return periodIndex(value) !== -1
}

/** No call sites yet: the reporting-period views in a later plan need this. */
export function periodsUpTo(period: Period): Period[] {
  const index = periodIndex(period)
  return index === -1 ? [] : periods.slice(0, index + 1)
}

export function periodLabel(period: Period): string {
  // Anything that is not a period has no month name to render, and composing
  // one anyway would put the word "undefined" on screen.
  if (!isPeriod(period)) return period

  const [year, month] = period.split('-')
  return `${MONTH_NAMES[Number(month) - 1]} ${year}`
}

/** No call sites yet: the reporting-period views in a later plan need this. */
export function isQuarterEnd(period: Period): boolean {
  return Number(period.split('-')[1]) % 3 === 0
}
