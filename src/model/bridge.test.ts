import {
  AXES,
  AXIS_GROUPS,
  axisById,
  bridgeOf,
  toleranceFrom,
  type Driver,
} from './bridge'

/**
 * THE BRIDGE, AS ARITHMETIC RATHER THAN AS A SENTENCE.
 *
 * Everything here is a property of the numbers. What the reconciliation
 * situation puts on a screen is pinned in `situations/arguments.test.ts`,
 * against the estate; what is pinned here is the thing that must be true of
 * every bridge anybody ever builds, including one built out of causes nobody in
 * this project has thought of yet.
 */

const EXACT = toleranceFrom('exact', '')

function driver(id: string, amount: number | null): Driver {
  return { axisId: id, label: id, amount, says: 'because' }
}

describe('the spine of causes', () => {
  test('every axis sits in one of the six groups the design names, and no id is written twice', () => {
    const groups = AXIS_GROUPS.map((group) => group.id)
    expect(groups).toHaveLength(6)

    for (const axis of AXES) expect(groups).toContain(axis.group)
    expect(new Set(AXES.map((axis) => axis.id)).size).toBe(AXES.length)
  })

  /**
   * The count is read off the list rather than written into it. The design says
   * *fourteen* and then enumerates more than fourteen; a constant repeating the
   * word would have the environment printing a figure that disagrees with the
   * list beside it, which is the one failure it cannot survive.
   */
  test('every group has at least one axis, and every axis has words a person can choose from', () => {
    for (const group of AXIS_GROUPS) {
      expect(AXES.filter((axis) => axis.group === group.id).length, group.id).toBeGreaterThan(0)
    }

    for (const axis of AXES) {
      expect(axis.label.trim(), axis.id).not.toBe('')
      expect(axis.detail.trim(), axis.id).not.toBe('')
    }
  })

  /**
   * AND THE LIST IS EXTENSIBLE, WHICH THE SUPERVISOR'S OWN TEMPLATE PRESCRIBES.
   *
   * The row headings are *provided for illustrative purposes only and should be
   * adapted by the bank*, so a cause somebody names themselves is not an escape
   * hatch — it is the expected path, and it has to reach the arithmetic on the
   * same terms as an axis off the spine.
   */
  /**
   * WHICH OF THEM THIS ENVIRONMENT CAN ACTUALLY PUT A FIGURE AGAINST.
   *
   * Written out rather than counted, because it is a claim about what has been
   * built and not a property of the list: three of them resolve to registers
   * this estate holds, and the rest are real causes of real differences that
   * nothing here can size. A fourth appearing in this line means somebody built
   * the register that measures it; one disappearing means a register was taken
   * away and every bridge underneath it got quieter. Both are things a reader
   * of this diff has to be made to notice.
   */
  test('exactly the three axes the registers reach carry a figure, and the rest say why not', () => {
    expect(AXES.filter((axis) => axis.uncounted === null).map((axis) => axis.id)).toEqual([
      'reporting-unit',
      'population',
      'reference-date',
    ])

    for (const axis of AXES) {
      if (axis.uncounted !== null) expect(axis.uncounted.trim(), axis.id).not.toBe('')
    }
  })

  test('an axis can be looked up, and a name nobody declared answers nothing', () => {
    expect(axisById(AXES[0]!.id)).toBe(AXES[0])
    expect(axisById('no-such-axis')).toBeNull()
  })
})

describe('the bridge sums to the difference', () => {
  /**
   * THE ONE INVARIANT, AND IT HOLDS WHATEVER IS PUT IN.
   *
   * A bridge whose parts do not add to the gap they are explaining is not a
   * weaker bridge, it is a different number presented as this one. Checked over
   * a spread of shapes rather than on one example, because the way this breaks
   * is a driver that is counted twice or one that is quietly dropped.
   */
  test.each([
    [1000, 400, [driver('a', 300), driver('b', 300)]],
    [1000, 400, []],
    [400, 1000, [driver('a', -600)]],
    [0, 0, []],
    [1000, 1000, [driver('a', 200), driver('b', -200)]],
    [1000, 400, [driver('a', 600), driver('b', null)]],
  ])('%i to %i', (from, to, drivers) => {
    const bridge = bridgeOf(from, to, drivers, EXACT)
    const quantified = drivers.reduce((total, one) => total + (one.amount ?? 0), 0)

    expect(bridge.difference).toBe(from - to)
    expect(quantified + bridge.residual).toBe(bridge.difference)
  })

  test('a cause with no figure against it leaves the residual exactly where it was', () => {
    const withOne = bridgeOf(1000, 400, [driver('a', 300), driver('b', null)], EXACT)
    const without = bridgeOf(1000, 400, [driver('a', 300)], EXACT)

    expect(withOne.residual).toBe(without.residual)
    expect(withOne.unquantified.map((one) => one.axisId)).toEqual(['b'])
    expect(without.unquantified).toHaveLength(0)
  })
})

describe('a residual of nothing and an unexplained remainder are different endings', () => {
  test('a difference that is wholly named ends explained, and one that is not does not', () => {
    const named = bridgeOf(1000, 400, [driver('a', 600)], EXACT)
    const partly = bridgeOf(1000, 400, [driver('a', 500)], EXACT)

    expect(named.residual).toBe(0)
    expect(named.ending).toBe('explained')
    expect(partly.residual).toBe(100)
    expect(partly.ending).toBe('unexplained')
  })

  /**
   * Two figures that already agree are not a bridge that was explained — nobody
   * explained anything. The distinction is worth holding because the two read
   * identically as *residual nil* and mean opposite things about the work.
   */
  test('two figures that already agree end with nothing to explain', () => {
    expect(bridgeOf(1000, 1000, [], EXACT).ending).toBe('nothing-to-explain')
    expect(bridgeOf(1000, 400, [driver('a', 600)], EXACT).ending).not.toBe('nothing-to-explain')
  })

  test('a remainder inside the band is neither explained nor unexplained', () => {
    const band = toleranceFrom('declared-precision', 'thousands')
    expect(bridgeOf(1000, 400, [driver('a', 500)], band).ending).toBe('within-tolerance')
    expect(bridgeOf(1_000_000, 400, [driver('a', 500)], band).ending).toBe('unexplained')
  })
})

describe('the band a difference is judged inside comes from the declared precision', () => {
  /**
   * §9'S TRAP, AS ARITHMETIC.
   *
   * Declaring more precision than you hold manufactures failures: the band
   * narrows and differences that were always there start arriving as breaks.
   * Pinned as an ordering rather than as three constants, so that changing what
   * a thousand is worth cannot make the claim stop being made.
   */
  test('the finer the precision declared, the narrower the band', () => {
    const units = toleranceFrom('declared-precision', 'units').width
    const thousands = toleranceFrom('declared-precision', 'thousands').width
    const millions = toleranceFrom('declared-precision', 'millions').width

    expect(units).toBeLessThan(thousands)
    expect(thousands).toBeLessThan(millions)
  })

  test('the same remainder is a break at the unit and inside the band at the million', () => {
    const remainder = [driver('a', 0)]

    expect(bridgeOf(4_000, 0, remainder, toleranceFrom('declared-precision', 'units')).withinTolerance).toBe(false)
    expect(bridgeOf(4_000, 0, remainder, toleranceFrom('declared-precision', 'millions')).withinTolerance).toBe(true)
  })

  test('exact is a band of nothing, and it says so', () => {
    expect(EXACT.width).toBe(0)
    expect(EXACT.says.trim()).not.toBe('')
    expect(bridgeOf(1, 0, [], EXACT).withinTolerance).toBe(false)
  })

  /** A precision nobody registered cannot narrow anything, so it does not pretend to. */
  test('an unregistered precision falls back to exact rather than to a band nobody chose', () => {
    expect(toleranceFrom('declared-precision', '').width).toBe(0)
  })
})
