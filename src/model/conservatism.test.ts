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

/** The three kinds of consumer that turn a figure into a capital number. */
const QUANTIFIES = ['capital', 'model', 'scenario']

const CAPITAL = useCases.filter((useCase) => useCase.kind === 'capital').map((useCase) => useCase.id)
const MODEL = useCases.filter((useCase) => useCase.kind === 'model').map((useCase) => useCase.id)
const NEITHER = useCases.filter((useCase) => !QUANTIFIES.includes(useCase.kind)).map((useCase) => useCase.id)

describe('which consumers a margin of conservatism can land in', () => {
  test('the capital returns, the models and the scenario run carry one, and nothing else does', () => {
    const quantifying = useCases.filter((useCase) => QUANTIFIES.includes(useCase.kind))

    expect(quantifying.length).toBeGreaterThan(0)
    expect(NEITHER.length).toBeGreaterThan(0)

    for (const useCase of quantifying) expect(bearsARiskQuantification(useCase.id), useCase.id).toBe(true)
    for (const id of NEITHER) expect(bearsARiskQuantification(id), id).toBe(false)
  })

  /**
   * The one line somebody could reasonably draw elsewhere, so it is drawn on
   * purpose: validation is where a margin gets challenged rather than where it
   * is held, and the conservatism answering a validation finding is added in
   * the model — which is on the list already.
   */
  test('model validation is not one of them', () => {
    for (const useCase of useCases.filter((one) => one.kind === 'model-governance')) {
      expect(bearsARiskQuantification(useCase.id), useCase.id).toBe(false)
    }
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

  /**
   * A datum nothing carries anywhere and a datum carried only to consumers that
   * quantify nothing cost the same today and for different reasons. The line in
   * the row is the same because the cost is; the argument behind it is not.
   */
  test('a datum nothing carries anywhere is a different argument from one nothing quantifies', () => {
    const nowhere = costOfLeavingOpen([], [])
    const carried = costOfLeavingOpen([NEITHER[0]!], [])

    expect(nowhere.downstream).toHaveLength(0)
    expect(nowhere.says.trim()).not.toBe('')
    expect(nowhere.detail).not.toBe(carried.detail)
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
    expect(costOfLeavingOpen([CAPITAL[0]!], []).detail).toContain('no capital model')
  })

  /**
   * THE LINE IN THE ROW IS ONE LINE.
   *
   * It is drawn beside the row's name on a table that reaches a thousand rows,
   * so a paragraph there is a paragraph nobody reads. The argument goes behind
   * the click, where an argument has somewhere to be.
   */
  test('what is drawn in the row is one line, and the argument is behind it', () => {
    for (const cost of [costOfLeavingOpen([CAPITAL[0]!], [MODEL[0]!]), costOfLeavingOpen([], [])]) {
      expect(cost.says.length).toBeLessThan(120)
      expect(cost.says.split('. ')).toHaveLength(1)
      expect(cost.detail.length).toBeGreaterThan(cost.says.length)
    }
  })

  /** And the consumers it reaches are named where an argument can hold them. */
  test('the detail names what is downstream', () => {
    const cost = costOfLeavingOpen([CAPITAL[0]!], [])
    expect(cost.detail).toContain(useCases.find((one) => one.id === CAPITAL[0])!.name)
  })

  test('a consumer named twice is downstream once', () => {
    expect(costOfLeavingOpen([CAPITAL[0]!], [CAPITAL[0]!]).downstream).toEqual([CAPITAL[0]])
  })
})
