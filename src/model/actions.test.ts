import { ACTIONS, actionById, actionsForBlock, actionsForTrigger, actionsRunning, soloActionsFor } from './actions'
import { agents } from './agents'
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

/**
 * WHICH OF THE TWELVE CAN BE SET GOING ON ITS OWN, AND THE THREE ANSWERS THE
 * QUESTION ACTUALLY HAS.
 *
 * The agent list is a door for somebody who has already decided which single
 * piece of work they want doing, and what it should open is an action in which
 * that agent is the whole of the work. Asking the fifteen that question turns
 * out to give three different answers rather than a yes and a no, and none of
 * the three may be smoothed into either of the others:
 *
 * - a handful have exactly one action that runs them alone, and that is the
 *   destination;
 * - one has *two*, which is not a destination but is not a gap either;
 * - most appear only where other agents run beside them, and one appears in no
 *   declared action at all.
 *
 * These are pinned as counts rather than as lists of ids, so that an action
 * gaining or losing an agent shows up here as a number that moved. The screen
 * reads the same two functions, which is what stops it saying a row opens
 * something the declarations do not.
 */
describe('running one agent on its own', () => {
  test('an agent runs alone only where the action it is in runs nothing else', () => {
    for (const action of soloActionsFor('dq-monitoring')) {
      expect(action.runs?.agents).toHaveLength(1)
    }
    expect(soloActionsFor('dq-monitoring').map((action) => action.id)).toEqual(['run-the-checks'])
  })

  test('three of the twelve have exactly one action of their own, and one has two', () => {
    const alone = agents().map((agent) => soloActionsFor(agent.id).length)

    expect(alone.filter((count) => count === 1)).toHaveLength(3)
    expect(alone.filter((count) => count > 1)).toHaveLength(1)
  })

  /**
   * THE ONE WITH TWO IS NOT TIE-BROKEN, HERE OR ANYWHERE.
   *
   * `model/agents.ts` sets out at length what a tie-break costs when a heading
   * is chosen by whichever block came first in a list. A destination chosen the
   * same way would be worse, because it would actually run something. So the
   * function hands back both and the screen offers both.
   */
  test('the one with two hands back both rather than picking one', () => {
    expect(soloActionsFor('lineage-qa').map((action) => action.id)).toEqual([
      'explain-this-transformation',
      'show-the-build-chain',
    ])
  })

  /**
   * EIGHT ROWS THAT GO NOWHERE, AND THE TWO REASONS ARE DIFFERENT REASONS.
   *
   * Seven of the twelve are run by an action and never alone — the intake
   * agent has one action and it runs four agents, and there is no smaller
   * question in this environment to hand it. The eighth is the sourcing impact
   * agent, which appears in no declared action at all, and that is the
   * capability whose blast radius depends on lineage work nobody selected. A
   * screen that drew those two the same way would hide the second inside the
   * first.
   */
  test('seven run only alongside others, and one is in no action at all', () => {
    const stranded = agents().filter((agent) => soloActionsFor(agent.id).length === 0)

    expect(stranded.filter((agent) => actionsRunning(agent.id).length > 0)).toHaveLength(7)
    expect(stranded.filter((agent) => actionsRunning(agent.id).length === 0).map((agent) => agent.id)).toEqual([
      'impact-of-sourcing-change',
    ])
  })

  /** And the workflow is not an agent, so nothing here is claiming a row for it. */
  test('the integrated workflow is never offered as something to run on its own', () => {
    expect(soloActionsFor('one-integrated-workflow')).toEqual([])
  })
})
