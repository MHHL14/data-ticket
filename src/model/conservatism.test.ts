import { bearsARiskQuantification, costOfLeavingOpen } from './conservatism'
import { useCases } from './useCases'

/**
 * WHAT AN UNRESOLVED DEVIATION COSTS, AS A PROPERTY OF WHAT IS DOWNSTREAM.
 *
 * The claim §6.5 makes is that an open item costs **capital, not effort** — it
 * is to be addressed in the risk quantification by an additional margin of
 * conservatism. That is only a real claim if the environment can say *which*
 * quantification, and can say nothing where nothing downstream carries one. A
 * sentence that appeared against every deviation regardless would be copy.
 */

const CAPITAL = useCases.filter((useCase) => useCase.kind === 'capital').map((useCase) => useCase.id)
const MODEL = useCases.filter((useCase) => useCase.kind === 'model').map((useCase) => useCase.id)
const NEITHER = useCases
  .filter((useCase) => useCase.kind !== 'capital' && useCase.kind !== 'model')
  .map((useCase) => useCase.id)

describe('which consumers a margin of conservatism can land in', () => {
  test('the capital returns and the models carry a risk quantification, and nothing else does', () => {
    expect(CAPITAL.length + MODEL.length).toBeGreaterThan(0)
    expect(NEITHER.length).toBeGreaterThan(0)

    for (const id of [...CAPITAL, ...MODEL]) expect(bearsARiskQuantification(id), id).toBe(true)
    for (const id of NEITHER) expect(bearsARiskQuantification(id), id).toBe(false)
  })

  test('a consumer nobody has heard of carries none', () => {
    expect(bearsARiskQuantification('no-such-report')).toBe(false)
  })
})

describe('what leaving one open costs', () => {
  test('it names the quantifications the datum actually reaches', () => {
    const cost = costOfLeavingOpen([CAPITAL[0]!], [MODEL[0]!])

    expect(cost.quantifications).toContain(CAPITAL[0])
    expect(cost.quantifications).toContain(MODEL[0])
    expect(cost.downstream).toHaveLength(2)
  })

  /**
   * The counted half. A deviation on a datum that reaches two risk
   * quantifications and one that reaches none are different findings, and the
   * sentence has to move between them or it is decoration.
   */
  test('a datum that reaches no risk quantification says so rather than saying the same thing', () => {
    const reaches = costOfLeavingOpen([CAPITAL[0]!], [])
    const does_not = costOfLeavingOpen([NEITHER[0]!], [])

    expect(does_not.quantifications).toHaveLength(0)
    expect(does_not.says).not.toBe(reaches.says)
  })

  test('a datum nothing carries anywhere says that, and not that it is free', () => {
    const nowhere = costOfLeavingOpen([], [])

    expect(nowhere.downstream).toHaveLength(0)
    expect(nowhere.says.trim()).not.toBe('')
    expect(nowhere.says).not.toBe(costOfLeavingOpen([NEITHER[0]!], []).says)
  })

  /**
   * AND THE COST IS IN CAPITAL, NOT IN EFFORT.
   *
   * The one thing about this sentence that has to be true whatever is
   * downstream: what an open item costs is an addition to the risk
   * quantification, and never *somebody has to look at it*.
   */
  test('the consequence is always a margin of conservatism in the risk quantification', () => {
    for (const cost of [
      costOfLeavingOpen([CAPITAL[0]!], []),
      costOfLeavingOpen([NEITHER[0]!], []),
      costOfLeavingOpen([], []),
    ]) {
      expect(cost.says.toLowerCase()).toContain('margin of conservatism')
    }
  })

  /**
   * And what nothing here can say is said. There is no capital model in this
   * environment, so the size of that margin is not a figure it may print —
   * printing one would be exactly the claim §9 forbids.
   */
  test('and it says plainly that nothing here sizes the margin', () => {
    expect(costOfLeavingOpen([CAPITAL[0]!], []).cannotSay.trim()).not.toBe('')
  })

  test('a consumer named twice is downstream once', () => {
    expect(costOfLeavingOpen([CAPITAL[0]!], [CAPITAL[0]!]).downstream).toEqual([CAPITAL[0]])
  })
})
