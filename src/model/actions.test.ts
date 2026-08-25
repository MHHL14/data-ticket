import { ACTIONS, actionById, actionsForBlock, actionsForTrigger } from './actions'
import { blocks } from './blocks'
import { capabilities } from './capabilities'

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

/**
 * A BLOCK WITH NO AGENT BEHIND IT, AND THE THREE THINGS THAT MAKE IT HONEST
 * RATHER THAN DECORATIVE.
 *
 * The catalogue was cut to the thirteen the owners selected, and a dropped
 * capability takes its questions with it rather than having them re-homed onto
 * whichever survivor is nearest — because the count of declared places is the
 * whole mechanism by which this environment shows what the selection cost, and
 * a re-homed question leaves that count exactly where it was.
 *
 * Four screens already make that move in prose. `ActionCounted` is the same
 * move inside an action, for the case where an action has two halves and only
 * one of them was bought: the rows stay on the screen, because a reader still
 * needs them, and the attribution goes. What is pinned here is the claim rather
 * than the wording — a counted block may not be keyed as though a capability
 * produced it, it has to say that nothing on the selected list answers it, and
 * it may not name a capability while saying so. A block that named one would be
 * this environment quietly handing the question back to a survivor in prose,
 * which is the thing the drop rule exists to prevent.
 */
describe('a result block with nobody behind it', () => {
  const declarations = ACTIONS.flatMap((action) =>
    action.runs === undefined ? [] : (action.runs.counted ?? []).map((counted) => ({ action, counted })),
  )

  test('at least one action has one, or this vocabulary is unused', () => {
    expect(declarations.length).toBeGreaterThan(0)
  })

  test('is keyed apart from every capability, and from the agents of its own action', () => {
    for (const { action, counted } of declarations) {
      expect(capabilities.some((capability) => capability.id === counted.id)).toBe(false)
      expect(action.runs!.agents.map((agent) => agent.capabilityId)).not.toContain(counted.id)
    }
  })

  test('says nothing on the selected list answers it, and names no capability while saying so', () => {
    for (const { counted } of declarations) {
      expect(counted.unanswered).toMatch(/nothing on the selected list/i)
      for (const capability of capabilities) expect(counted.unanswered).not.toContain(capability.name)
    }
  })

  test('carries the words the shell draws it from, none of them empty', () => {
    for (const { counted } of declarations) {
      for (const said of [counted.title, counted.reads, counted.lead, counted.emptyBecause]) {
        expect(said.trim()).not.toBe('')
      }
    }
  })
})
