import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION } from './session'
import { CURRENT_PERIOD } from './periods'
import type { ActionInput, AgentAnswer } from './actions'
import { handedOn, runChain, type ChainAgent } from './chain'

/**
 * A CHAIN IS NOT A LIST OF AGENTS, AND THIS FILE IS WHERE THE DIFFERENCE IS
 * PINNED.
 *
 * Three claims separate the two, and all three are things a screen can be
 * built to fake. An agent takes its turn *after* the one before it and works on
 * what that one handed over — so the handover is real, is named, and is what
 * the next one actually reads. An agent whose work the chain has not created
 * any of does not run, and says which condition it is waiting on rather than
 * sitting there greyed out. And a person deciding between two agents changes
 * what the second one receives, or the decision was theatre.
 *
 * Everything below is built out of made-up agents rather than out of the eight,
 * for the reason the shell's own test uses a made-up action: the machinery has
 * to be right for a chain nobody has written yet. The eight are swept in
 * `situations/situations.test.ts`.
 */

const AT = CURRENT_PERIOD

function input(): ActionInput {
  return { answers: {}, estate: estateWith(EMPTY_SESSION), period: AT, subject: null }
}

/** An agent that answers with whatever it is told to, and hands on what it was given. */
function agent(capabilityId: string, answers: (given: string[]) => AgentAnswer, takesFrom?: string): ChainAgent {
  return {
    capabilityId,
    takesFrom: takesFrom === undefined ? undefined : [takesFrom],
    reads: 'the record',
    doing: 'reading',
    title: capabilityId,
    lead: 'A made-up step.',
    emptyBecause: 'Nothing came back.',
    answers: (given) =>
      answers(takesFrom === undefined ? [] : given.handed(takesFrom).items.map((item) => item.id)),
  }
}

describe('a chain runs its agents in turn', () => {
  test('each one answers, and every answer is filed under the agent that produced it', () => {
    const outcome = runChain(
      [
        agent('intake-agent', () => ({ found: 'two rows', rows: [row('a'), row('b')] })),
        agent('frim-bldm-proposal', () => ({ found: 'one row', rows: [row('c')] })),
      ],
      input(),
    )

    expect(Object.keys(outcome)).toEqual(['intake-agent', 'frim-bldm-proposal'])
    expect(outcome['intake-agent']?.rows).toHaveLength(2)
  })

  /**
   * THE HANDOVER IS WHAT MAKES IT A CHAIN RATHER THAN A LIST.
   *
   * The second agent is not merely drawn after the first: what it works on is
   * what the first handed it. A chain that computed both from the same input
   * and drew them in order would look identical on screen and would be a list.
   */
  test('the second works on what the first handed it, not on the estate at large', () => {
    const seen: string[][] = []

    runChain(
      [
        agent('intake-agent', () => ({
          found: 'two',
          rows: [row('a'), row('b')],
          hands: handedOn('requirements', ['verbal description'], [carrying('a'), carrying('b')]),
        })),
        agent(
          'frim-bldm-proposal',
          (given) => {
            seen.push(given)
            return { found: `${given.length} taken`, rows: given.map(row) }
          },
          'intake-agent',
        ),
      ],
      input(),
    )

    expect(seen).toEqual([['a', 'b']])
  })

  test('what was handed on names its fields, and every item carries one for each name', () => {
    const outcome = runChain(
      [
        agent('intake-agent', () => ({
          found: 'one',
          rows: [row('a')],
          hands: handedOn('requirements', ['verbal description', 'legal reference chain'], [carrying('a')]),
        })),
      ],
      input(),
    )

    const handed = outcome['intake-agent']?.hands
    expect(handed?.carries).toEqual(['verbal description', 'legal reference chain'])
    for (const item of handed?.items ?? []) {
      for (const name of handed?.carries ?? []) expect(Object.keys(item.says)).toContain(name)
    }
  })

  test('an agent that takes from a step that handed nothing on is handed an empty parcel rather than undefined', () => {
    const outcome = runChain(
      [
        agent('intake-agent', () => ({ found: 'nothing handed on', rows: [] })),
        agent('frim-bldm-proposal', (given) => ({ found: `${given.length}`, rows: [] }), 'intake-agent'),
      ],
      input(),
    )

    expect(outcome['frim-bldm-proposal']?.found).toBe('0')
  })
})

describe('an agent that runs only under a condition', () => {
  /** A chain whose second agent runs only where the first handed it something. */
  function conditional(handOver: number): ChainAgent[] {
    return [
      agent('availability-readiness', () => ({
        found: `${handOver} gaps`,
        rows: [],
        hands: handedOn('attributes availability could not answer for', ['the attribute'], Array.from({ length: handOver }, (_, at) => carrying(`gap-${at}`))),
      })),
      {
        ...agent('golden-source', (given) => ({ found: `${given.length}`, rows: given.map(row) }), 'availability-readiness'),
        runsWhen: {
          only: 'Runs only for what availability cannot answer at home',
          needed: (given) => given.handed('availability-readiness').items.length > 0,
          otherwise: (given) =>
            `Availability answered all ${given.handed('availability-readiness').carries.length === 0 ? 0 : handOver} of them at home, so there is nothing to go looking for.`,
        },
      },
    ]
  }

  test('runs when there is something for it to do', () => {
    const outcome = runChain(conditional(2), input())

    expect(outcome['golden-source']?.waiting).toBeUndefined()
    expect(outcome['golden-source']?.rows).toHaveLength(2)
  })

  /**
   * AND WHEN THERE IS NOT, IT SAYS WHICH CONDITION IT IS WAITING ON.
   *
   * The waiting state is the argument for the whole design: the agent that
   * costs the most runs only where the one before it could not answer, which
   * is what makes it affordable. A dimmed circle with no reason on it would be
   * decoration; the reason has to be the condition, and the condition has to
   * have been evaluated against what actually came back.
   */
  test('and where there is not, it does not run, returns nothing, and states the condition', () => {
    const outcome = runChain(conditional(0), input())

    expect(outcome['golden-source']?.rows).toEqual([])
    expect(outcome['golden-source']?.found).toBeUndefined()
    expect(outcome['golden-source']?.waiting).toContain('Runs only for what availability cannot answer at home')
    expect(outcome['golden-source']?.waiting).toContain('nothing to go looking for')
  })

  test('the condition is on the answer whether or not it held, because it is what the agent is for', () => {
    expect(runChain(conditional(2), input())['golden-source']?.condition).toBe(
      'Runs only for what availability cannot answer at home',
    )
    expect(runChain(conditional(0), input())['golden-source']?.condition).toBe(
      'Runs only for what availability cannot answer at home',
    )
  })

  test('an agent that did not run hands nothing on, so the one after it waits too', () => {
    const outcome = runChain(
      [
        ...conditional(0),
        {
          ...agent('sourcing-agreement-consistency', () => ({ found: 'ran', rows: [] }), 'golden-source'),
          runsWhen: {
            only: 'Runs only where a register was named',
            needed: (given) => given.handed('golden-source').items.length > 0,
            otherwise: () => 'No register was named, so there is no agreement to amend.',
          },
        },
      ],
      input(),
    )

    expect(outcome['sourcing-agreement-consistency']?.waiting).toContain('Runs only where a register was named')
  })
})

/**
 * A DECISION BETWEEN TWO AGENTS CHANGES WHAT THE NEXT ONE RECEIVES.
 *
 * Not "is recorded", and not "is shown beside it". The handover is read off the
 * rows *and* off what the person did with them, so a row somebody turned down
 * does not reach the agent after it — which is the whole of what deciding
 * between agents means. Here the decision is faked at the level the chain sees
 * it: what the giver hands on is a function of the estate, and the estate is
 * where a decision lives.
 */
describe('deciding between two agents', () => {
  function chain(rejected: readonly string[]): ChainAgent[] {
    return [
      {
        ...agent('intake-agent', () => ({ found: 'two', rows: [row('a'), row('b')] })),
        answers: () => ({
          found: 'two requirements',
          rows: [row('a'), row('b')],
          hands: handedOn(
            'requirements',
            ['verbal description'],
            [carrying('a'), carrying('b')].filter((item) => !rejected.includes(item.id)),
          ),
        }),
      },
      agent('frim-bldm-proposal', (given) => ({ found: `${given.length} taken`, rows: given.map(row) }), 'intake-agent'),
    ]
  }

  test('a row nobody turned down reaches the next agent', () => {
    expect(runChain(chain([]), input())['frim-bldm-proposal']?.found).toBe('2 taken')
  })

  test('a row that was turned down does not', () => {
    expect(runChain(chain(['b']), input())['frim-bldm-proposal']?.found).toBe('1 taken')
  })
})

function row(id: string) {
  return { id, says: `row ${id}`, proposal: null, notes: [] }
}

function carrying(id: string) {
  return { id, says: { 'verbal description': `what ${id} says`, 'legal reference chain': `clause for ${id}`, 'the attribute': id } }
}
