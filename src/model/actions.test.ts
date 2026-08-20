import { ACTIONS, actionById, actionsForBlock, actionsForTrigger } from './actions'
import { blocks } from './blocks'

/**
 * FIFTEEN, NOT SIXTEEN.
 *
 * Spec §5 gives four blocks their triggers, and Integration & Products gets
 * three of them rather than four: no capability in the catalogue answers *was
 * it built properly this month*, and an action with no agent behind it is
 * worse than no action at all. That absence is the finding the block exists to
 * make, so it is pinned here rather than left to be noticed.
 */
describe('the fifteen actions', () => {
  test('there are fifteen of them', () => {
    expect(ACTIONS).toHaveLength(15)
  })

  test('every block carries its own, and Integration carries three', () => {
    expect(actionsForBlock('requirements')).toHaveLength(4)
    expect(actionsForBlock('sourcing')).toHaveLength(4)
    expect(actionsForBlock('integration')).toHaveLength(3)
    expect(actionsForBlock('quality')).toHaveLength(4)
  })

  test('Integration has no Run, because nothing answers the question', () => {
    expect(actionsForBlock('integration').map((action) => action.trigger)).toEqual(['explore', 'change', 'prove'])
    expect(actionsForTrigger('run')).toHaveLength(3)
  })

  test('every block reaches every trigger exactly once, bar the one gap', () => {
    for (const block of blocks) {
      const triggers = actionsForBlock(block.id).map((action) => action.trigger)
      expect(new Set(triggers).size).toBe(triggers.length)
    }
  })

  test('each action names the work rather than saying Run', () => {
    for (const action of ACTIONS) {
      expect(action.button).not.toMatch(/^Run$/)
      expect(action.button.length).toBeGreaterThan(3)
    }
  })

  test('each action carries the question somebody arrives with, and what comes back', () => {
    for (const action of ACTIONS) {
      expect(action.question.length).toBeGreaterThan(10)
      expect(action.returns.length).toBeGreaterThan(10)
    }
  })

  /*
    The question is what a person arrives with; the button is the name of the
    work. A cell where the two are the same sentence has one of them written
    wrong — and on screen it prints the same words twice, one line apart.
  */
  test('the question and the button are not the same sentence', () => {
    for (const action of ACTIONS) expect(action.question).not.toBe(action.button)
  })

  test('ids are unique and resolvable', () => {
    expect(new Set(ACTIONS.map((action) => action.id)).size).toBe(ACTIONS.length)
    for (const action of ACTIONS) expect(actionById(action.id)).toBe(action)
  })

  test('an id nothing carries resolves to null rather than throwing', () => {
    expect(actionById('no-such-action')).toBeNull()
  })

  /**
   * The four that an existing screen already answers, and the eleven that
   * nothing does yet. A declaration claiming an answer that is not there would
   * be the environment promising a screen it cannot draw — the one
   * contradiction it cannot survive — so the claim is counted rather than
   * trusted.
   */
  test('an action either opens something that exists or says nothing opens it yet', () => {
    const answered = ACTIONS.filter((action) => action.answeredBy !== null)
    expect(answered).toHaveLength(4)
    expect(answered.map((action) => `${action.block}:${action.answeredBy}`).sort()).toEqual([
      'quality:prove',
      'quality:run',
      'requirements:change',
      'requirements:explore',
    ])
  })
})
