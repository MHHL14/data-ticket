import { againstTheMedian, queueAgeing } from './ageing'
import { estateWith } from './withSession'
import { EMPTY_SESSION, serialiseSession, withDecision, withDemand, type Session } from '../model/session'
import { decide } from '../model/proposals'
import { CURRENT_PERIOD, periodIndex, periodLabel, periods, type Period } from '../model/periods'
import type { RaisedDemand } from '../model/demand'

/**
 * A QUEUE THAT AGES SILENTLY IS A LIST; ONE THAT AGES VISIBLY IS AN AGENDA.
 *
 * The whole argument this environment makes about lead time lives in the
 * handover, and a queue that shows what is on a desk without showing how long
 * it has been there reports the handover while hiding the cost of it. Four
 * things three days old and one thing fourteen months old are completely
 * different situations, and a flat list says the same thing about both.
 *
 * **Age is counted, never stored**, on exactly the rule every other figure here
 * follows: what is kept is the month something was raised in, and the wait is
 * the distance from there to the month the queue is being read at. A stored age
 * would be right on the afternoon it was written and wrong every month
 * afterwards — and it would be wrong *silently*, which in a queue whose whole
 * purpose is to show what has been forgotten is the worst possible failure.
 *
 * **The median is counted too**, over the queue actually being shown rather
 * than over a figure somebody typed. It is what turns *eight months* from a
 * number into a judgement: eight months against a median of seven is a normal
 * approval, and eight against a median of one is something that has been
 * dropped.
 */

const AT = CURRENT_PERIOD

/** A month a given number of closes before the one the queue is read at. */
function monthsBefore(count: number): Period {
  return periods[periodIndex(AT) - count]!
}

function demand(): RaisedDemand {
  return {
    id: 'user-1',
    name: 'Internal credit risk MI — concentration and early warning',
    kind: 'internal',
    cadence: 'Monthly',
    granularity: 'Portfolio',
    purpose: 'Steering the book against the concentration limits, monthly.',
    wording: 'A monthly view of default status and collateral value across the book, with days past due behind it.',
    basis: [
      { kind: 'policy', id: 'credit-risk-definitions-policy', articleId: 'credit-risk-definitions-policy:cl-5-1' },
    ],
    inheritsFrom: null,
    scope: { entityIds: ['mainbank'], portfolioIds: ['commercial-real-estate'], fromPeriod: '2026-01' },
    imported: null,
    added: ['protection-type'],
    raisedAt: AT,
  }
}

describe('how long something has waited', () => {
  test('is the distance from the month it was raised to the month it is read at', () => {
    const ageing = queueAgeing(
      [
        { id: 'a', raisedAt: monthsBefore(0) },
        { id: 'b', raisedAt: monthsBefore(3) },
        { id: 'c', raisedAt: monthsBefore(14) },
      ],
      AT,
    )

    expect(ageing.waited).toEqual({ a: 0, b: 3, c: 14 })
  })

  /**
   * NOTHING IS STORED, AND THIS IS HOW YOU CAN TELL.
   *
   * The same queue read at two months answers two different ages, from the same
   * entries, with nothing written down in between. An implementation that kept
   * a number would have to answer the same thing twice.
   */
  test('the same entry read at two months has two ages, and the entries never changed', () => {
    const entries = [{ id: 'a', raisedAt: monthsBefore(6) }]

    expect(queueAgeing(entries, AT).waited.a).toBe(6)
    expect(queueAgeing(entries, monthsBefore(4)).waited.a).toBe(2)
    expect(entries).toEqual([{ id: 'a', raisedAt: monthsBefore(6) }])
  })

  /** A thing raised after the month being read is not waiting yet, and is not aged negatively either. */
  test('something raised later than the month being read has waited no time at all', () => {
    expect(queueAgeing([{ id: 'a', raisedAt: AT }], monthsBefore(5)).waited.a).toBe(0)
  })
})

describe('against the median', () => {
  test('the median is counted over the queue being shown', () => {
    const odd = queueAgeing(
      [
        { id: 'a', raisedAt: monthsBefore(1) },
        { id: 'b', raisedAt: monthsBefore(4) },
        { id: 'c', raisedAt: monthsBefore(12) },
      ],
      AT,
    )
    expect(odd.median).toBe(4)

    /* Even, so the two in the middle. A median that quietly took one of them would flatter half the queue. */
    const even = queueAgeing(
      [
        { id: 'a', raisedAt: monthsBefore(1) },
        { id: 'b', raisedAt: monthsBefore(3) },
        { id: 'c', raisedAt: monthsBefore(5) },
        { id: 'd', raisedAt: monthsBefore(11) },
      ],
      AT,
    )
    expect(even.median).toBe(4)
  })

  test('it moves when the queue does, because it is not a constant anybody typed', () => {
    const short = queueAgeing([{ id: 'a', raisedAt: monthsBefore(1) }], AT)
    const long = queueAgeing(
      [
        { id: 'a', raisedAt: monthsBefore(1) },
        { id: 'b', raisedAt: monthsBefore(20) },
        { id: 'c', raisedAt: monthsBefore(22) },
      ],
      AT,
    )

    expect(short.median).toBe(1)
    expect(long.median).toBe(20)
  })

  /**
   * A QUEUE OF ONE HAS A MEDIAN, AND SAYING SO IS USELESS.
   *
   * It is that one thing, so *exactly the median* and *the longest wait here*
   * are both true and neither tells a reader anything — printed together they
   * read as a screen that has not noticed how much is on it. Found in a browser
   * on a session with a single handover, which is the ordinary state right after
   * somebody's first decision and therefore the state most visitors see first.
   */
  test('a queue of one says so rather than comparing it with itself', () => {
    const ageing = queueAgeing([{ id: 'a', raisedAt: monthsBefore(24) }], AT)

    expect(ageing.sole).toBe(true)
    expect(ageing.says).toBe(`One thing is on a desk as at ${periodLabel(AT)}, and it has been there 24 months.`)
    expect(ageing.says).not.toContain('median')
    expect(againstTheMedian(24, 24, true)).toBe('Waiting 24 months, and it is the only thing on this queue.')
  })

  test('a queue of more than one is compared with its own middle', () => {
    const ageing = queueAgeing([{ id: 'a', raisedAt: monthsBefore(2) }, { id: 'b', raisedAt: monthsBefore(8) }], AT)

    expect(ageing.sole).toBe(false)
    expect(againstTheMedian(2, ageing.median, ageing.sole)).toContain('less than the median')
  })

  test('the longest wait is named, because that is the one somebody has to answer for', () => {
    const ageing = queueAgeing(
      [
        { id: 'a', raisedAt: monthsBefore(2) },
        { id: 'b', raisedAt: monthsBefore(17) },
      ],
      AT,
    )

    expect(ageing.longest).toBe(17)
    expect(ageing.says).toContain('17')
    expect(ageing.says).toContain('median')
  })
})

describe('an empty queue', () => {
  test('says so rather than reporting a median of nothing', () => {
    const ageing = queueAgeing([], AT)

    expect(ageing.empty).toBe(true)
    expect(ageing.median).toBe(0)
    expect(ageing.longest).toBe(0)
    expect(ageing.says).toContain(periodLabel(AT))
    expect(ageing.says.toLowerCase()).toContain('nothing')
  })
})

describe('the queue this environment actually composes', () => {
  /** Everything a decision hands on, from every door, dated so it can age. */
  function afterDeciding(): Session {
    const estate = estateWith(EMPTY_SESSION)
    const session = withDemand(EMPTY_SESSION, demand())
    const deviation = estate.deviationProposals(AT)[0]!

    return withDecision(session, decide(deviation, 'accept', {}, AT))
  }

  test('every entry on it carries the month it was raised in, so all of it can be aged', () => {
    const waiting = estateWith(afterDeciding()).waitingOn(AT)

    expect(waiting.length).toBeGreaterThan(0)
    for (const entry of waiting) expect(periods).toContain(entry.raisedAt)
  })

  /**
   * And every entry says what cannot move until it does. A queue that reports
   * only what is waiting reports a cost with no consequence attached to it,
   * which is exactly how these things come to sit for a year.
   */
  test('every entry says what waits on it', () => {
    for (const entry of estateWith(afterDeciding()).waitingOn(AT)) {
      expect(entry.blocking.trim(), `${entry.id} says nothing about what waits on it`).not.toBe('')
    }
  })

  test('the age is nowhere in the file, because there is nothing to write down', () => {
    expect(serialiseSession(afterDeciding())).not.toContain('waited')
  })
})
