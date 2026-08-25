import { periodIndex, periodLabel, periods, type Period } from './periods'

/**
 * HOW FAR BACK A CHANGE APPLIES, AND WHY IT IS A RULE RATHER THAN A FIELD.
 *
 * Two questions arrive together every time a report changes, and today both of
 * them are answered by whoever is holding the pen. *Does this apply from here
 * on, or do we have to restate?* And, once the answer is restate, *how far?*
 * The second is asked as though it were a judgement — six months, a year, back
 * to when it started — and it is not one; it is a table, and the table is read
 * off the frequency the report is filed on.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE FIRST QUESTION HAS A SHARP TEST
 * ─────────────────────────────────────────────────────────────────────────
 *
 * A changed input is a **change in estimate**, which is forward-looking —
 * *unless* it arises from correcting an error, which is not an estimate at all
 * and reaches back. In doubt it is treated as an estimate. Those three
 * sentences settle almost every case anybody actually brings.
 *
 * And one exception is self-executing, which is the branch worth reading
 * twice: where a Q&A declares the **earlier requirement** wrong, everything
 * filed under that requirement was filed correctly at the time, so the new
 * reading applies only forward from the publication date. It is unmistakably a
 * correction and it does not go back, which is exactly the case a room argues
 * about for an hour.
 *
 * **The question the dropdown asks is the question the test turns on.** It
 * would have been shorter to offer *prospective* and *retrospective* and let
 * somebody pick; that field would have been answered by whoever felt strongest
 * about the answer, and the reasoning would exist nowhere. What is asked is
 * where the change came from — a changed input, an error, a Q&A about the
 * earlier requirement, or *I am not sure* — and the direction falls out of it.
 * The fourth option is not a courtesy: an environment with no way to say *I do
 * not know* gets a guess recorded as a judgement.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE SECOND IS A TABLE, AND THE TABLE HAS NO BOTTOM ROW
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Annual 1 · half-yearly 2 · quarterly 4 · monthly at least 6 **plus** back to
 * the previous year-end. The first three are one year expressed three ways,
 * which is the tidy part; the monthly rule is two conditions, and which of them
 * bites turns on where in the calendar year the change starts. From June
 * onwards the year-end is the further of the two — six months back from June
 * stops in January and the previous December is seven back — and before June
 * the six-month floor is.
 *
 * And where the error touches only history older than a year there is **no
 * upper bound** — *"the obligation is not alleviated by the passage of time."*
 * That sentence is the reason this is not simply four numbers: a window that
 * quietly stopped at four quarters would be this environment inventing a
 * limitation period that the rules do not give it.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * NOTHING HERE READS THE ESTATE
 * ─────────────────────────────────────────────────────────────────────────
 *
 * These are rules out of the reporting framework rather than facts about this
 * bank, so they take the frequency and the two dates and nothing else. That is
 * what lets the same rule be read by a chain, by a test and — when somebody
 * disagrees with the answer in a room — by a finger on a table.
 */

/** Where the change came from, which is what the test branches on. */
export type Arising = 'changed-input' | 'error' | 'q-and-a-earlier-wrong' | 'unsure'

/**
 * The four, in the order the test reads them, with the wording a person picks
 * from. Each label says the branch rather than its conclusion, because a
 * dropdown offering the conclusion is a dropdown that gets answered by whoever
 * feels strongest about it.
 */
export const ARISINGS: readonly { id: Arising; label: string; detail: string }[] = [
  {
    id: 'changed-input',
    label: 'An input changed',
    detail: 'A rate, a parameter, a source figure — something that feeds the number is different from what it was.',
  },
  {
    id: 'error',
    label: 'We got it wrong',
    detail: 'What was filed was wrong when it was filed, on the requirement as it stood at the time.',
  },
  {
    id: 'q-and-a-earlier-wrong',
    label: 'A Q&A says the earlier requirement was wrong',
    detail: 'Not that we misapplied the requirement — that the requirement itself was wrong until it was corrected.',
  },
  { id: 'unsure', label: 'I am not sure', detail: 'Which is an answer, and the test has a branch for it.' },
]

export type Direction = 'prospective' | 'retrospective'

/** How far back, where anything goes back at all. */
export interface LookBack {
  /**
   * How many of this report's own reporting periods have to be restated, out
   * of the table — or null where there is no upper bound at all.
   */
  reportingPeriods: number | null
  /** The earliest month restated, or null where the window has no bottom. */
  earliest: Period | null
  /** What decided it, naming the frequency it was read off. */
  says: string
}

export interface Retrospection {
  direction: Direction
  /** Which branch of the test decided it, in the words of the test. */
  because: string
  /** The month a forward-looking change takes effect from. */
  from: Period
  /** Null where nothing is restated, which is every prospective answer. */
  lookBack: LookBack | null
}

/**
 * The frequencies the table names, and what each is worth in reporting periods.
 *
 * *Continuous* is not one of them and is not forced into one either: a report
 * filed continuously has no reporting period to count, so the environment says
 * the frequency is off the table and applies the shortest interval it does
 * name, which is the strictest of the four rather than the nearest. It says
 * that in its own sentence rather than opening with *Monthly filing* and
 * correcting itself afterwards — see `lookBackWindow`.
 */
const ON_THE_TABLE: Record<string, number> = {
  Annual: 1,
  'Half-yearly': 2,
  Quarterly: 4,
}

/** How many months one reporting period of this frequency covers. */
const MONTHS_PER_PERIOD: Record<string, number> = {
  Annual: 12,
  'Half-yearly': 6,
  Quarterly: 3,
}

/** The monthly floor, before the year-end rule is applied on top of it. */
const MONTHLY_FLOOR = 6

/**
 * WHETHER THE ERROR IS OLD ENOUGH THAT NOTHING BOUNDS IT.
 *
 * Twelve months, read between the month the change takes effect from and the
 * month somebody is standing in. An error that only reaches history older than
 * a year is the case the sentence about the passage of time is written for, and
 * it is the case where a table would otherwise give a comfortable answer.
 */
function onlyOldHistory(from: Period, period: Period): boolean {
  const at = periodIndex(period)
  const starts = periodIndex(from)
  if (at === -1 || starts === -1) return false
  return at - starts > 12
}

/**
 * HOW MANY MONTHS BACK TO THE PREVIOUS YEAR-END, COUNTED FROM THE MONTH ITSELF.
 *
 * Arithmetic rather than a lookup, and that is not a shortcut: the previous
 * year-end can be a month outside this record, and asking the record for its
 * index returns the not-found sentinel — which, carried into a subtraction,
 * turned March 2022 into a nine-month window ending at January 2022, presented
 * as *the previous year-end*. The number of months from last December through
 * a month is the month's own number plus one, and that is true whether or not
 * the record happens to hold December.
 */
function monthsBackToTheYearEnd(from: Period): number {
  const [, month = ''] = from.split('-')
  const which = Number(month)
  return Number.isFinite(which) && which >= 1 && which <= 12 ? which + 1 : MONTHLY_FLOOR
}

/**
 * THE WINDOW, OUT OF THE FREQUENCY AND THE TWO DATES.
 *
 * Exported on its own because it is the half of §6.2 that gets argued about,
 * and a rule somebody can call, print and check line by line is worth more in
 * that argument than the same rule folded inside a chain.
 */
export function lookBackWindow(cadence: string, from: Period, period: Period): LookBack {
  if (onlyOldHistory(from, period)) {
    return {
      reportingPeriods: null,
      earliest: null,
      says: `The error reaches only history older than a year, so there is no upper bound on the window: the obligation is not alleviated by the passage of time.`,
    }
  }

  const named = ON_THE_TABLE[cadence]

  /*
    THE MONTHLY RULE, WHICH IS TWO CONDITIONS AND NOT ONE.

    At least six months, *and* back to the previous year-end. From June onwards
    the year-end is the further of the two — six back from June stops in
    January, and December is seven back — and before June the six-month floor
    is. A rule that only counted six would stop inside the year it was supposed
    to close.
  */
  const months = named !== undefined ? named * MONTHS_PER_PERIOD[cadence]! : Math.max(MONTHLY_FLOOR, monthsBackToTheYearEnd(from))
  const earliest = back(from, months)

  /*
    AND WHERE THE RECORD ITSELF IS SHORTER THAN THE WINDOW, THE WINDOW STANDS
    AND THE RECORD SAYS SO.

    The obligation is what it is; what this environment can show is bounded by
    what it holds. Clamping the figure to what is on file would have been the
    record quietly reducing an obligation, and clamping only the month — which
    is what happened — left the count and the month it named describing two
    different windows.
  */
  const at = periodIndex(from)
  const reaches = at === -1 ? months : at - periodIndex(earliest) + 1
  const truncated =
    reaches >= months
      ? ''
      : ` This record opens at ${periodLabel(periods[0]!)}, so it holds ${reaches} of ${named === undefined ? `those ${months} months` : `the ${months} months those cover`}.`

  const how =
    named !== undefined
      ? `${cadence} filing, so ${named} reporting ${named === 1 ? 'period' : 'periods'} back to ${periodLabel(earliest)}`
      : cadence === 'Monthly'
        ? `Monthly filing, so at least six months and back to the previous year-end — ${months} months, to ${periodLabel(earliest)}`
        : `${cadence} filing is not one of the four frequencies the table names, so the shortest interval it does name applies: at least six months and back to the previous year-end — ${months} months, to ${periodLabel(earliest)}`

  return {
    reportingPeriods: named ?? months,
    earliest,
    says: `${how} — read off the frequency this report is filed on rather than chosen.${truncated}`,
  }
}

/** The month `months` reporting months earlier, counting the month itself as the first. */
function back(from: Period, months: number): Period {
  const at = periodIndex(from)
  if (at === -1) return from
  return periods[Math.max(0, at - (months - 1))]!
}

/**
 * THE WHOLE OF §6.2'S DECISION, IN ONE ANSWER.
 *
 * The direction, the branch it came from, and — only where something is
 * actually restated — the window. A prospective answer carries no window at
 * all rather than a window of nought periods: nought would draw a row on a
 * screen saying that no months are being restated, which is a sentence about
 * nothing.
 */
export function retrospection(input: {
  arising: Arising
  cadence: string
  from: Period
  period: Period
}): Retrospection {
  const { arising, cadence, from, period } = input

  if (arising === 'q-and-a-earlier-wrong') {
    return {
      direction: 'prospective',
      because:
        'A Q&A declaring the earlier requirement wrong applies only forward, from the publication date: what was filed under the earlier requirement was filed correctly at the time.',
      from,
      lookBack: null,
    }
  }

  if (arising === 'error') {
    return {
      direction: 'retrospective',
      because:
        'It arises from correcting an error rather than from a changed input, and an error is not an estimate — so it reaches back.',
      from,
      lookBack: lookBackWindow(cadence, from, period),
    }
  }

  return {
    direction: 'prospective',
    because:
      arising === 'unsure'
        ? 'In doubt a change is treated as a change in estimate, and an estimate is forward-looking.'
        : 'A changed input is a change in estimate, and a change in estimate is forward-looking.',
    from,
    lookBack: null,
  }
}
