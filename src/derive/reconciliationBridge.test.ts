import { estateWith } from './withSession'
import { EMPTY_SESSION } from '../model/session'
import { CURRENT_PERIOD, periodIndex, periods, type Period } from '../model/periods'
import { useCaseById } from '../model/useCases'
import { entities } from '../model/entities'
import { recordsInScope } from '../model/dqRuns'
import { toleranceFrom } from '../model/bridge'
import { bridgeFor, closeOf, knownAxes, type BridgeAsked } from './reconciliationBridge'

/**
 * THE BRIDGE OVER THE ESTATE.
 *
 * The arithmetic is pinned in `model/bridge.test.ts`. What is pinned here is
 * the part that reads registers: which close each report is struck on, what
 * each of them counts at it, and that the causes somebody expected are sized
 * out of the estate rather than out of a table somebody typed.
 */

const AT = CURRENT_PERIOD
const EXACT = toleranceFrom('exact', '')
const PERIMETER = entities.map((entity) => entity.id)

/** A monthly return and an annual one, so the two are struck on different closes. */
const MONTHLY = 'anacredit'
const ANNUAL = 'stress-test'
const QUARTERLY = 'corep-credit'

/** A term both the monthly and the annual return ask for. */
const SHARED = 'days-past-due'

function ask(over: Partial<BridgeAsked> = {}): BridgeAsked {
  return {
    left: MONTHLY,
    right: ANNUAL,
    termId: SHARED,
    period: AT,
    perimeter: PERIMETER,
    expected: [],
    own: null,
    tolerance: EXACT,
    ...over,
  }
}

const estate = estateWith(EMPTY_SESSION)

describe('each report is struck on its own close', () => {
  test('a monthly return strikes on the month asked about and an annual one on the last December', () => {
    expect(closeOf(MONTHLY, AT)).toBe(AT)
    expect(closeOf(ANNUAL, AT)).toBe('2025-12')
  })

  test('a quarterly return strikes on the last quarter end at or before it', () => {
    expect(closeOf(QUARTERLY, '2026-05' as Period)).toBe('2026-03')
    expect(closeOf(QUARTERLY, '2026-06' as Period)).toBe('2026-06')
  })

  /** The close is never after the date asked about, whatever the cadence. */
  test('no report is struck on a close later than the date asked about', () => {
    for (const period of ['2022-01', '2023-07', '2026-05', AT] as Period[]) {
      for (const useCaseId of [MONTHLY, QUARTERLY, ANNUAL]) {
        const close = closeOf(useCaseId, period)
        if (close === null) continue
        expect(periodIndex(close), `${useCaseId} at ${period}`).toBeLessThanOrEqual(periodIndex(period))
      }
    }
  })

  /**
   * AND EVERY CLOSE IT ANSWERS IS ONE THE REPORT ACTUALLY FILES ON.
   *
   * It used to clamp to the earliest month the record holds, so an annual
   * return asked about in June 2022 came back struck on January 2022 — a month
   * it does not file on — and the bridge went on to say so in as many words.
   * The property, not the constant: whatever comes back is a close of that
   * cadence, or nothing at all.
   */
  test('an annual return asked about before the record has a December answers nothing', () => {
    expect(closeOf(ANNUAL, '2022-06' as Period)).toBeNull()
  })

  test('every close it does answer is one that cadence files on', () => {
    for (const period of periods) {
      for (const useCaseId of [MONTHLY, QUARTERLY, ANNUAL]) {
        const close = closeOf(useCaseId, period)
        if (close === null) continue

        const month = Number(close.split('-')[1])
        const cadence = useCaseById(useCaseId).cadence

        if (cadence === 'Quarterly') expect(month % 3, `${useCaseId} at ${period}`).toBe(0)
        if (cadence === 'Annual') expect(month, `${useCaseId} at ${period}`).toBe(12)
      }
    }
  })

  /** And a report whose close is behind the record counts nothing, and says so rather than reporting nought. */
  test('a report struck behind the record is not a report that counted nothing', () => {
    const built = bridgeFor(estate, ask({ period: '2022-06' as Period, expected: ['reference-date'] }))

    expect(built.right.close).toBeNull()
    expect(built.right.counted).toBe(0)
    expect(built.bridge.drivers[0]!.says).toContain('does not reach back')
  })
})

describe('what each report counts', () => {
  test('the two figures are populations in records, counted over the perimeter', () => {
    const built = bridgeFor(estate, ask())

    expect(built.left.close).toBe(AT)
    expect(built.right.close).toBe('2025-12')
    expect(built.sameClose).toBe(false)
    expect(built.left.counted).toBeGreaterThan(0)
    expect(built.right.counted).toBeGreaterThan(0)
    expect(built.bridge.difference).toBe(built.left.counted - built.right.counted)
  })

  /**
   * THE PERIMETER NARROWS THE FIGURE, WHICH IS WHAT MAKES IT THIS BANK'S.
   *
   * A population counted over five entities when somebody registered two is a
   * population of a different bank. Pinned as an ordering rather than against a
   * constant, because the books grow and the constant would have to be chased.
   */
  test('a narrower perimeter counts a smaller population', () => {
    const whole = bridgeFor(estate, ask())
    const two = bridgeFor(estate, ask({ perimeter: ['mainbank', 'ics'] }))

    expect(two.left.counted).toBeLessThan(whole.left.counted)
  })

  /**
   * AND IT IS THE RECORDS THAT CARRY THE DATUM, NOT THE RECORDS THAT EXIST.
   *
   * A population counted on the size of the book alone claims every row carries
   * the datum, which is the one thing coverage exists to say is not true. Pinned
   * against the book rather than against a constant: whatever the books grow to,
   * what a report can count of a term is less than all of it.
   */
  test('the population is the records carrying the datum, not the whole book', () => {
    const built = bridgeFor(estate, ask())
    const book = built.left.entityIds.reduce(
      (total, entityId) => total + recordsInScope(entityId, built.left.close!),
      0,
    )

    expect(built.left.attributeIds).toHaveLength(1)
    expect(built.left.counted).toBeLessThan(book)
  })

  test('a perimeter of nothing counts nothing, rather than falling back to the estate', () => {
    const none = bridgeFor(estate, ask({ perimeter: [] }))

    expect(none.left.counted).toBe(0)
    expect(none.right.counted).toBe(0)
  })
})

describe('the causes somebody expected are what the bridge is built out of', () => {
  test('expecting nothing names nothing, and the residual is the whole difference', () => {
    const built = bridgeFor(estate, ask())

    expect(built.bridge.drivers).toHaveLength(0)
    expect(built.bridge.residual).toBe(built.bridge.difference)
    expect(built.bridge.ending).toBe('unexplained')
  })

  /**
   * AND THE THREE THE REGISTERS REACH ACCOUNT FOR ALL OF IT.
   *
   * Not a coincidence and not a claim about banking: both figures were counted
   * out of one estate, so what the close, the reporting unit and the population
   * are worth is the whole of what separates them. It is pinned because it is
   * the thing that makes *explained* an ending somebody can reach at all — and
   * because a fourth axis quietly acquiring a figure would break it here rather
   * than on a screen.
   */
  test('expecting the three the registers reach closes the bridge exactly', () => {
    const built = bridgeFor(
      estate,
      ask({ expected: ['reference-date', 'reporting-unit', 'population'] }),
    )

    expect(built.bridge.drivers).toHaveLength(3)
    expect(built.bridge.residual).toBe(0)
    expect(built.bridge.ending).toBe('explained')
  })

  test('expecting two of the three leaves the third as an unexplained remainder', () => {
    const built = bridgeFor(estate, ask({ expected: ['reporting-unit', 'population'] }))

    expect(built.bridge.residual).not.toBe(0)
    expect(built.bridge.ending).toBe('unexplained')
  })

  /**
   * A cause the registers cannot measure stands in the bridge and moves
   * nothing. That is the answer rather than a shortfall in it, and it is the
   * distinction between a residual somebody can act on and one they distrust.
   */
  test('expecting a cause nothing here can size leaves the residual where it was', () => {
    const without = bridgeFor(estate, ask({ expected: ['reference-date'] }))
    const with_ = bridgeFor(estate, ask({ expected: ['reference-date', 'netting', 'valuation'] }))

    expect(with_.bridge.residual).toBe(without.bridge.residual)
    expect(with_.bridge.unquantified.map((driver) => driver.axisId)).toEqual(['valuation', 'netting'])
  })

  test('the drivers come back in the spine’s order, not in the order they were ticked', () => {
    const built = bridgeFor(estate, ask({ expected: ['reference-date', 'population', 'reporting-unit'] }))

    expect(built.bridge.drivers.map((driver) => driver.axisId)).toEqual([
      'reporting-unit',
      'population',
      'reference-date',
    ])
  })

  test('an axis nobody declared is not a cause', () => {
    expect(knownAxes(['reference-date', 'no-such-axis'])).toEqual(['reference-date'])
  })

  /**
   * AND EVERY DRIVER SAYS SOMETHING, INCLUDING THE ONES WORTH NOTHING.
   *
   * *The reporting unit accounts for nothing* is a finding — you expected it
   * and it was not at work — and an empty cell would have read as the
   * environment failing to answer.
   */
  test('a cause that turns out to be worth nothing still says so', () => {
    const built = bridgeFor(estate, ask({ right: 'cre-loan-tape', expected: ['reference-date'] }))

    expect(built.sameClose).toBe(true)
    expect(built.bridge.drivers[0]!.amount).toBe(0)
    expect(built.bridge.drivers[0]!.says.trim()).not.toBe('')
  })
})

describe('naming a cause of your own is an ordinary path', () => {
  test('a named cause with a figure moves the residual by exactly that figure', () => {
    const without = bridgeFor(estate, ask({ expected: ['reference-date'] }))
    const with_ = bridgeFor(
      estate,
      ask({ expected: ['reference-date'], own: { label: 'Manual top-up booked in the annual pack', amount: 5_000 } }),
    )

    expect(with_.bridge.residual).toBe(without.bridge.residual - 5_000)
    expect(with_.bridge.drivers.at(-1)!.named).toBe(true)
  })

  test('a named cause with no figure stands in the bridge and moves nothing', () => {
    const without = bridgeFor(estate, ask({ expected: ['reference-date'] }))
    const with_ = bridgeFor(
      estate,
      ask({ expected: ['reference-date'], own: { label: 'Something we do by hand', amount: null } }),
    )

    expect(with_.bridge.residual).toBe(without.bridge.residual)
    expect(with_.bridge.unquantified.map((driver) => driver.label)).toEqual(['Something we do by hand'])
  })

  test('a cause named in no words at all is not a cause', () => {
    const built = bridgeFor(estate, ask({ own: { label: '   ', amount: 5_000 } }))

    expect(built.bridge.drivers).toHaveLength(0)
  })

  /** And it can close a bridge the spine cannot: the whole point of the template being adaptable. */
  test('a named cause can carry a bridge the spine leaves open all the way to nil', () => {
    const open = bridgeFor(estate, ask({ expected: ['reference-date'] }))
    const closed = bridgeFor(
      estate,
      ask({
        expected: ['reference-date'],
        own: { label: 'Our own reconciling item', amount: open.bridge.residual },
      }),
    )

    expect(closed.bridge.residual).toBe(0)
    expect(closed.bridge.ending).toBe('explained')
  })
})

describe('the band the residual is judged inside is the declared precision', () => {
  /**
   * §9's trap, over the estate rather than over three numbers. The same
   * remainder is a break at the unit and invisible at the million, and the bank
   * chose which by answering a dropdown that looks like a formatting question.
   */
  test('the same remainder is a break at the unit and inside the band at the million', () => {
    const expected = ['reporting-unit', 'population']

    const fine = bridgeFor(estate, ask({ expected, tolerance: toleranceFrom('declared-precision', 'units') }))
    const coarse = bridgeFor(estate, ask({ expected, tolerance: toleranceFrom('declared-precision', 'millions') }))

    expect(fine.bridge.residual).toBe(coarse.bridge.residual)
    expect(Math.abs(fine.bridge.residual)).toBeGreaterThan(0)
    expect(fine.bridge.withinTolerance).toBe(false)
    expect(coarse.bridge.withinTolerance).toBe(true)
  })
})
