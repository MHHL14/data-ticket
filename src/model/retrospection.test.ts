import { CURRENT_PERIOD, periodIndex, periods } from './periods'
import { ARISINGS, lookBackWindow, retrospection, type Arising } from './retrospection'

/**
 * THE TWO RULES §6.2 CARRIES, PINNED AS RULES RATHER THAN AS SENTENCES.
 *
 * Both of them are arguments somebody will make in a room, and both are the
 * kind of thing a screen can be made to *say* without anything underneath it
 * being true. So what is checked here is the behaviour: which way a change
 * applies, and how far back it reaches — never the wording that reports either.
 */

const AT = CURRENT_PERIOD
const FROM = periods[periodIndex(AT) - 3]!

describe('a changed input is a change in estimate, unless it corrects an error', () => {
  test('a changed input applies forward', () => {
    const answer = retrospection({ arising: 'changed-input', cadence: 'Quarterly', from: FROM, period: AT })

    expect(answer.direction).toBe('prospective')
    expect(answer.lookBack).toBeNull()
  })

  test('correcting an error applies back', () => {
    const answer = retrospection({ arising: 'error', cadence: 'Quarterly', from: FROM, period: AT })

    expect(answer.direction).toBe('retrospective')
    expect(answer.lookBack).not.toBeNull()
  })

  /**
   * The half of the test that decides what the environment does with a shrug,
   * and the half a form would otherwise leave to the person least able to
   * answer it. In doubt it is an estimate, which is forward-looking.
   */
  test('in doubt it is treated as an estimate, and an estimate is forward-looking', () => {
    const answer = retrospection({ arising: 'unsure', cadence: 'Quarterly', from: FROM, period: AT })

    expect(answer.direction).toBe('prospective')
    expect(answer.lookBack).toBeNull()
  })

  /**
   * THE ONE EXCEPTION THAT IS SELF-EXECUTING.
   *
   * Where a Q&A declares the *earlier requirement* wrong, what was filed under
   * it was filed correctly at the time. It applies only forward, from the
   * publication date — which is the one branch of this test that does not go
   * back even though it is unmistakably a correction.
   */
  test('a Q&A declaring the earlier requirement wrong applies only forward, from the publication date', () => {
    const answer = retrospection({ arising: 'q-and-a-earlier-wrong', cadence: 'Monthly', from: FROM, period: AT })

    expect(answer.direction).toBe('prospective')
    expect(answer.lookBack).toBeNull()
    expect(answer.from).toBe(FROM)
  })

  test('every branch of the test says which branch it took', () => {
    for (const arising of ARISINGS) {
      const answer = retrospection({ arising: arising.id, cadence: 'Monthly', from: FROM, period: AT })
      expect(answer.because.trim()).not.toBe('')
    }
  })

  test('the four the dropdown offers are the four the test branches on', () => {
    const offered = ARISINGS.map((entry) => entry.id).sort()
    const branched: Arising[] = ['changed-input', 'error', 'q-and-a-earlier-wrong', 'unsure']
    expect(offered).toEqual([...branched].sort())
  })
})

/**
 * THE WINDOW IS A TABLE AND NOT A CHOICE.
 *
 * §6.2 gives it as four rows: annual 1 · half-yearly 2 · quarterly 4 · monthly
 * at least 6 plus back to the previous year-end. Nothing anywhere in this
 * environment offers a person a number to type here, and the test that keeps
 * that true is this one — the window is a function of the frequency the report
 * is filed on, and of nothing else the person supplies.
 */
describe('the look-back window comes from the reporting frequency', () => {
  test('the table is the table', () => {
    expect(lookBackWindow('Annual', FROM, AT).reportingPeriods).toBe(1)
    expect(lookBackWindow('Half-yearly', FROM, AT).reportingPeriods).toBe(2)
    expect(lookBackWindow('Quarterly', FROM, AT).reportingPeriods).toBe(4)
    expect(lookBackWindow('Monthly', FROM, AT).reportingPeriods).toBeGreaterThanOrEqual(6)
  })

  /** Four quarters, two half-years and one year are all one year, which is the point of the table. */
  test('the three longer frequencies each reach back a year', () => {
    for (const cadence of ['Annual', 'Half-yearly', 'Quarterly']) {
      const window = lookBackWindow(cadence, FROM, AT)
      expect(periodIndex(FROM) - periodIndex(window.earliest!)).toBe(11)
    }
  })

  /**
   * The monthly rule has two halves and the year-end is the one that bites from
   * June onwards: six months back from June 2026 stops in January, and the
   * previous year-end is December 2025, which is seven.
   */
  test('monthly reaches back to the previous year-end where six months does not', () => {
    const june = '2026-06'
    const window = lookBackWindow('Monthly', june, june)

    expect(window.reportingPeriods).toBe(7)
    expect(window.earliest).toBe('2025-12')
  })

  test('and six months where that is the further of the two', () => {
    const march = '2026-03'
    const window = lookBackWindow('Monthly', march, march)

    expect(window.reportingPeriods).toBe(6)
    expect(window.earliest).toBe('2025-10')
  })

  /**
   * *"The obligation is not alleviated by the passage of time."* Where the
   * error touches only history older than a year there is no upper bound, and
   * a window that quietly stopped at four quarters would be the environment
   * inventing a limitation period.
   */
  test('an error reaching only history older than a year has no upper bound', () => {
    const longAgo = periods[periodIndex(AT) - 20]!
    const window = lookBackWindow('Quarterly', longAgo, AT)

    expect(window.reportingPeriods).toBeNull()
    expect(window.earliest).toBeNull()
    expect(window.says).toContain('not alleviated by the passage of time')
  })

  test('a frequency the table does not name is said to be off the table rather than answered from nothing', () => {
    const window = lookBackWindow('Continuous', FROM, AT)

    expect(window.reportingPeriods).toBeGreaterThanOrEqual(6)
    expect(window.says).toContain('Continuous')
    /* And it is not told it files monthly on the way to being told it does not. */
    expect(window.says).not.toContain('Monthly filing')
  })

  /**
   * THE YEAR-END CAN BE A MONTH THIS RECORD DOES NOT HOLD.
   *
   * March 2022 is three months into a record that opens in January 2022, and
   * its previous year-end is December 2021 — outside it. Asking the record for
   * that month's index returns the not-found sentinel, and carried into a
   * subtraction it made the window nine months long and named January 2022 as
   * the previous year-end.
   */
  test('a change early in the record gets the window the rule gives, not one the sentinel invented', () => {
    const window = lookBackWindow('Monthly', '2022-03', '2022-03')

    /* March is the third month, so December is four back — and the six-month floor is further. */
    expect(window.reportingPeriods).toBe(6)
    expect(window.says).not.toContain('9 months')
  })

  /**
   * AND WHERE THE RECORD IS SHORTER THAN THE WINDOW, THE WINDOW STANDS.
   *
   * The obligation is what it is. What the environment may not do is quietly
   * reduce it to what it happens to hold — nor name a month that describes a
   * different window from the count beside it, which is what clamping only one
   * of the two produced.
   */
  test('a window longer than the record says so rather than shrinking', () => {
    const window = lookBackWindow('Quarterly', '2022-02', '2022-02')

    expect(window.reportingPeriods).toBe(4)
    expect(window.earliest).toBe('2022-01')
    expect(window.says).toContain('opens at')
  })

  /** Nothing here reads an answer a person typed: the window takes the frequency and the dates, and no fourth thing. */
  test('the window is settled before the window is asked about', () => {
    const one = lookBackWindow('Quarterly', FROM, AT)
    const again = lookBackWindow('Quarterly', FROM, AT)
    expect(again).toEqual(one)
  })
})
