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
