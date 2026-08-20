import type { Period } from '../model/periods'

/**
 * A MEMO SCOPED TO ONE READING OF THE ESTATE.
 *
 * `withSession.ts` says, in its own words, that the session layer must not
 * cache a figure — every number here is counted at the moment it is shown, and
 * a layer that memoised results would be the first place that stopped being
 * true. That warning is right about what it was warning against, and this file
 * is the narrow case it does not cover, so it is worth being precise about the
 * difference rather than quietly widening the rule.
 *
 * **What is forbidden is a figure that outlives the thing it was counted from.**
 * A memo held at module level would do exactly that: a visitor approves a term,
 * the estate is rebuilt, and a stale entry answers the next screen with the
 * figure from before the decision. That is the contradiction the whole
 * environment is built to avoid, arriving through a door nobody is watching.
 *
 * **What is allowed is not counting the same thing twice inside one reading.**
 * A memo built by `estateWith` lives on the estate object, and the estate
 * object is rebuilt whenever the session changes — see `SessionContext`, where
 * it is memoised on the session and on nothing else. So an entry cannot survive
 * a decision: the decision throws the whole estate away, memo and all. Within
 * one reading the underlying functions are pure, deterministic and given the
 * same arguments, so the memo can only ever return what a second call would
 * have returned. `periodCache.test.ts` asserts that against the uncached path
 * rather than assuming it.
 *
 * **Why this exists at all**, since the honest answer to "is it fast enough"
 * was yes before it did. The measurement that justified it is narrow and
 * specific: the requirements table calls three derivations *per row* over two
 * hundred rows, and counts the conflict set twice per render — which made it
 * the one screen measurably slower than its neighbours at the same row count
 * (11.4 ms per period switch against 4.7 ms for a table of 183 rows). Nothing
 * else in the environment was memoised, because nothing else measured as
 * needing it.
 *
 * **Results are frozen**, and that is the load-bearing half. The moment two
 * callers share one array, a caller that sorts it where it stands reorders what
 * the next one sees. That bug does not exist until something is memoised, and
 * the memo is therefore the right place to make it impossible rather than the
 * right place to be careful. It caught one such call site the day it was
 * written.
 */

/** Frozen where it is an array, so a caller cannot reorder what the next one reads. */
function settled<T>(value: T): T {
  return Array.isArray(value) ? (Object.freeze(value) as T) : value
}

/** A derivation of the period alone, counted once per period per reading. */
export function byPeriod<T>(compute: (period: Period) => T): (period: Period) => T {
  const seen = new Map<Period, T>()

  return (period) => {
    if (seen.has(period)) return seen.get(period)!
    const answer = settled(compute(period))
    seen.set(period, answer)
    return answer
  }
}

/**
 * A derivation of one object at one period — the shape every per-row figure in
 * this environment takes.
 *
 * Two maps rather than one keyed on a joined string, because an id and a period
 * concatenated with a separator is a key that two different pairs can collide
 * on the day somebody's id contains the separator, and a collision here is the
 * cache answering about the wrong object.
 */
export function byIdAndPeriod<T>(
  compute: (id: string, period: Period) => T,
): (id: string, period: Period) => T {
  const seen = new Map<Period, Map<string, T>>()

  return (id, period) => {
    let atPeriod = seen.get(period)
    if (atPeriod === undefined) {
      atPeriod = new Map<string, T>()
      seen.set(period, atPeriod)
    }

    if (atPeriod.has(id)) return atPeriod.get(id)!
    const answer = settled(compute(id, period))
    atPeriod.set(id, answer)
    return answer
  }
}
