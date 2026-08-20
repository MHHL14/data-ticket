import { periodIndex, periodLabel, type Period } from '../model/periods'

/**
 * A QUEUE THAT AGES SILENTLY IS A LIST; ONE THAT AGES VISIBLY IS AN AGENDA.
 *
 * Everything this environment argues about lead time lives in the handover —
 * the moment a piece of work leaves an agent and lands on a person — and a
 * queue that shows what is on a desk without showing how long it has been there
 * reports the handover while hiding its cost. Four things three days old and
 * one thing fourteen months old are entirely different situations, and a flat
 * list says exactly the same thing about both.
 *
 * **Age is counted, never stored.** What is kept is the month something was
 * raised in; the wait is the distance from there to the month the queue is
 * being read at. A stored age would be right on the afternoon somebody wrote it
 * and wrong every month after — silently, in the one place whose entire purpose
 * is to show what has been forgotten.
 *
 * **The median is counted over the queue being shown**, not typed as a target.
 * It is what turns *eight months* from a number into a judgement: eight against
 * a median of seven is an ordinary approval, and eight against a median of one
 * is something that has been dropped.
 */

/** Anything that can be aged: an identity and the month it was raised in. */
export interface Raised {
  id: string
  raisedAt: Period
}

export interface QueueAgeing {
  /** Months waited per entry, counted at the month the queue is read at. */
  waited: Record<string, number>
  /** The middle of the queue, counted. Halfway between the two middles where the queue is even. */
  median: number
  /** The longest wait on any desk, which is the one somebody has to answer for. */
  longest: number
  /** Whether there is a queue at all. Absence is a state, not a blank. */
  empty: boolean
  /**
   * WHETHER THERE IS ONLY ONE THING ON IT.
   *
   * A queue of one has a median, and it is that one thing — so *exactly the
   * median of this queue* and *the longest wait here* are both true and both
   * useless, and printed together they read as a screen that has not noticed
   * how much is on it. Found in a browser on a session with a single handover,
   * which is the ordinary state after somebody's first decision and therefore
   * the state most visitors see first.
   */
  sole: boolean
  /** The sentence above the list. */
  says: string
}

/**
 * The middle value, or halfway between the two middles.
 *
 * The average of the pair rather than the lower of them, because taking one
 * would flatter half of an even queue by the size of the gap — and in a queue
 * with two things and a fourteen-month spread that is the whole finding.
 */
export function median(values: readonly number[]): number {
  if (values.length === 0) return 0

  const sorted = [...values].sort((left, right) => left - right)
  const middle = Math.floor(sorted.length / 2)

  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}

/**
 * How long each thing on a queue has waited, and how the queue as a whole
 * stands.
 *
 * Something raised in a month after the one being read has waited no time at
 * all rather than a negative number of months. A visitor walking back through
 * the record should not be shown a thing that has been waiting minus four
 * months, and clamping is honest here in a way it usually is not: it has not
 * been raised yet, so its wait is nought.
 */
export function queueAgeing(entries: readonly Raised[], period: Period): QueueAgeing {
  const now = periodIndex(period)
  const waited: Record<string, number> = {}

  for (const entry of entries) {
    waited[entry.id] = Math.max(0, now - periodIndex(entry.raisedAt))
  }

  const all = Object.values(waited)
  const middle = median(all)
  const longest = all.length === 0 ? 0 : Math.max(...all)

  return {
    waited,
    median: middle,
    longest,
    empty: entries.length === 0,
    sole: entries.length === 1,
    says:
      entries.length === 0
        ? `Nothing is waiting on anybody as at ${periodLabel(period)}, so there is no queue to age.`
        : entries.length === 1
          ? `One thing is on a desk as at ${periodLabel(period)}, and it has been there ${monthsIn(longest)}.`
          : `${entries.length} things are on a desk as at ${periodLabel(period)}. ${
              longest === 0
                ? 'All of it was raised this month, so none of it has waited yet.'
                : `The median has been there ${monthsIn(middle)}; the longest, ${monthsIn(longest)}.`
            }`,
  }
}

/** Months in words, keeping a half month a half month rather than rounding it away. */
export function monthsIn(months: number): string {
  if (months === 0) return 'less than a month'
  const written = Number.isInteger(months) ? `${months}` : months.toFixed(1)
  return `${written} ${months === 1 ? 'month' : 'months'}`
}

/**
 * Where one wait stands against the queue's own middle, in words.
 *
 * Said rather than drawn, because the comparison is the point: a number on its
 * own asks a reader to hold the median in their head and do the subtraction,
 * and nobody does.
 *
 * On a queue of one there is nothing to compare it with, and saying it is
 * exactly the median would be arithmetically true and read as though the screen
 * had not noticed there was only one. So it says that instead.
 */
export function againstTheMedian(waited: number, middle: number, sole = false): string {
  if (sole) return `Waiting ${monthsIn(waited)}, and it is the only thing on this queue.`
  if (waited === middle) return `Waiting ${monthsIn(waited)} — exactly the median of this queue.`
  if (waited > middle) {
    return `Waiting ${monthsIn(waited)} — ${monthsIn(waited - middle)} longer than the median of this queue.`
  }
  return `Waiting ${monthsIn(waited)} — ${monthsIn(middle - waited)} less than the median of this queue.`
}
