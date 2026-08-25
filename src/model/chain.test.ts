import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION } from './session'
import { CURRENT_PERIOD } from './periods'
import type { ActionInput, ActionOutcome, AgentAnswer, ResultRow } from './actions'
import { bulkFaults, needsNobodyOn, wholeRows } from './actions'
import type { Proposal } from './proposals'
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

/**
 * THE SENTENCE THAT SETTLES THE REST, AND THE THREE THINGS THAT MAKE IT A LIE.
 *
 * §7's bulk row — *"19 rows refer to an existing term, are covered by a check
 * that already runs, and are present for every entity. Those rows need nothing
 * from you."* with a button that takes exactly those — is what makes a
 * thousand-row outcome workable. `OutcomeTable` has already taken the
 * arithmetic out of a declaration's hands: the criterion is declared, and the
 * count, the sentence's subject and the button's target are one derived set, so
 * it cannot say nineteen and take eighteen.
 *
 * What is left to get wrong is not a number. It is three things, and each of
 * them is a way of being *nearly* right:
 *
 * 1. **A row that needs nobody and still carries something to accept, on a
 *    block that has not said why.** That combination is a claim rather than a
 *    state — everywhere else here a row with nothing to settle carries no
 *    proposal at all — so a block making it has to say, in its own words, what
 *    makes those rows need nobody. And where it says it, there have to be rows
 *    it is true of, or the sentence is a caption over nothing.
 * 2. **A sentence that does not follow "N rows".** It is a predicate in the
 *    middle of somebody else's sentence, so a capital at the front or a stop at
 *    the end is a sentence the shell then writes twice over.
 * 3. **A block that is not the last one to come back.** This is the one that
 *    matters, and it is the one a careful author still gets wrong. §7's own
 *    criterion conjoins three different agents' findings — refers to an
 *    existing term · is covered by a check that already runs · is present for
 *    every entity — so no early block can evaluate it, and an early block that
 *    tries will sweep in rows the very next agent calls a conflict. *Those rows
 *    need nothing from you* has to still be true when the chain has finished,
 *    which it is only where nothing comes after.
 *
 * The last of the three is asserted twice on purpose: once as *nothing comes
 * back after it*, and once as *nothing after it raises a conflict, a gap or a
 * step nobody wrote down*. The second is the property the first exists to
 * guarantee, and stating it separately is what keeps it enforced if the first
 * is ever relaxed for a block that could genuinely prove its sweep is clean.
 */
describe('the sentence that settles the rest', () => {
  /** A row that needs nobody and still carries something to accept — the combination the whole guard is about. */
  function settled(id: string) {
    return { ...row(id), standing: 'ready' as const, proposal: proposal(id) }
  }

  function chainOf(...answers: AgentAnswer[]): { agents: { capabilityId: string }[]; outcome: ActionOutcome } {
    const names = ['intake-agent', 'frim-bldm-proposal', 'control-quality-requirements', 'availability-readiness']
    const outcome: ActionOutcome = {}
    answers.forEach((answer, at) => {
      outcome[names[at]!] = answer
    })
    return { agents: answers.map((_, at) => ({ capabilityId: names[at]! })), outcome }
  }

  test('a block whose rows need nobody and still propose has to say what makes them need nobody', () => {
    const { agents, outcome } = chainOf({ rows: [settled('a'), settled('b')] })

    expect(bulkFaults({ agents }, outcome)).toEqual([
      'intake-agent — 2 rows need nobody and still carry something to accept, and the block has not said what makes them need nobody.',
    ])
  })

  test('and where it says it, there have to be rows it is true of', () => {
    const { agents, outcome } = chainOf({ bulk: 'refer to a term already in force', rows: [settled('a'), row('b')] })

    expect(bulkFaults({ agents }, outcome)).toEqual([
      'intake-agent — says what makes rows need nobody, and 1 row is one of them. A bulk of one is a longer way to open that row.',
    ])
  })

  test('the sentence is a predicate in the middle of another one, not a sentence of its own', () => {
    const { agents, outcome } = chainOf({
      bulk: 'Refer to a term already in force.',
      rows: [settled('a'), settled('b')],
    })

    expect(bulkFaults({ agents }, outcome)).toEqual([
      'intake-agent — the bulk sentence starts with a capital, and it follows “2 rows”.',
      'intake-agent — the bulk sentence ends with a stop, and the shell writes one after it.',
    ])
  })

  /**
   * THE ONE THE LAST ATTEMPT GOT RIGHT BY REFUSING TO WRITE IT.
   *
   * An intake that swept in *rows that refer to a term the lexicon already
   * holds* would have taken two rows the very next agent names as creating a
   * fourth definition of default status. Nothing about the sentence was wrong;
   * the block it was on was.
   */
  test('a block that is not the last to come back may not carry it', () => {
    const { agents, outcome } = chainOf(
      { bulk: 'refer to a term already in force', rows: [settled('a'), settled('b')] },
      { rows: [row('a')] },
    )

    expect(bulkFaults({ agents }, outcome)).toEqual([
      'intake-agent — carries the bulk sentence, and frim-bldm-proposal comes back with 1 row after it.',
    ])
  })

  test('and it is the raising of a conflict, a gap or a missing step that the rule is protecting', () => {
    const { agents, outcome } = chainOf(
      { bulk: 'refer to a term already in force', rows: [settled('a'), settled('b')] },
      { rows: [{ ...row('a'), standing: 'conflict' as const }] },
    )

    expect(bulkFaults({ agents }, outcome)).toContain(
      'intake-agent — carries the bulk sentence, and frim-bldm-proposal raises a conflict after it.',
    )
  })

  test('an agent that stood down after it is not an agent that came back', () => {
    const { agents, outcome } = chainOf(
      { bulk: 'refer to a term already in force', rows: [settled('a'), settled('b')] },
      { rows: [], waiting: 'Runs only where something came through — nothing did.' },
    )

    expect(bulkFaults({ agents }, outcome)).toEqual([])
  })

  /** And the membership itself, which the guard and the screen both read and neither writes twice. */
  test('a row that needs nobody is one that still carries something to accept', () => {
    const swept = (rows: ResultRow[]) =>
      wholeRows([{ key: 'intake-agent' }], { 'intake-agent': { rows } }, () => null).filter(needsNobodyOn)

    expect(swept([settled('a')])).toHaveLength(1)
    expect(swept([row('a')])).toHaveLength(0)
  })
})

/**
 * AND THE SAME SENTENCE ON A CHAIN, WHERE IT IS FINALLY WRITABLE.
 *
 * The three faults above were all shaped by one constraint: on a table per
 * agent, the block that has something to accept and the block that knows
 * whether it is safe are never the same block. §7's criterion conjoins three
 * agents' findings, so it could only ever be evaluated where the chain had
 * finished — and where the chain has finished there is nothing left to accept.
 *
 * One table per chain dissolves that, and moves the sentence with it: it is
 * declared on the chain, evaluated across the whole row, and what is left to
 * get wrong is a shorter list. A block claiming it is one agent speaking for
 * the three after it. A chain with rows that need nobody and nothing said about
 * why is the same claim-without-words the block rule catches. And a criterion
 * whose author did not know what the agents after the proposal would say comes
 * out as a count: the rows the sentence is true of are the rows nobody
 * objected to, so an objection downstream shrinks the sweep rather than being
 * argued with.
 */
describe('the sentence that settles the rest, on a chain', () => {
  const ABOUT = { column: 'Datum', name: (id: string) => `Datum ${id}` }

  /** A row of a chain: it says which thing it is about, and it carries something to accept. */
  function offers(about: string) {
    return { ...row(`${about}-offered`), about, proposal: proposal(about) }
  }

  /** A row of a chain that reports rather than proposes, and is content. */
  function reports(about: string) {
    return { ...row(`${about}-reported`), about }
  }

  function chainOf(
    bulk: string | undefined,
    ...answers: AgentAnswer[]
  ): { runs: Parameters<typeof bulkFaults>[0]; outcome: ActionOutcome } {
    const names = ['intake-agent', 'frim-bldm-proposal', 'availability-readiness']
    const outcome: ActionOutcome = {}
    answers.forEach((answer, at) => {
      outcome[names[at]!] = answer
    })

    return {
      runs: {
        about: ABOUT,
        bulk,
        agents: answers.map((_, at) => ({
          capabilityId: names[at]!,
          takesFrom: at === 0 ? undefined : [names[at - 1]!],
        })),
      },
      outcome,
    }
  }

  /** What the first agent hands on, so that a row missing later reads as *nothing to say* rather than as *never sent*. */
  function handing(...ids: string[]) {
    return handedOn('requirements', ['the attribute'], ids.map(carrying))
  }

  test('a chain whose rows need nobody has to say what makes them need nobody', () => {
    const { runs, outcome } = chainOf(
      undefined,
      { rows: [offers('a'), offers('b')], hands: handing('a', 'b') },
      { rows: [reports('a'), reports('b')] },
    )

    expect(bulkFaults(runs, outcome)).toEqual([
      'the chain — 2 rows need nobody and still carry something to accept, and it has not said what makes them need nobody.',
    ])
  })

  test('and where it says it, nothing is wrong with it', () => {
    const { runs, outcome } = chainOf(
      'refer to a term already in force',
      { rows: [offers('a'), offers('b')], hands: handing('a', 'b') },
      { rows: [reports('a'), reports('b')] },
    )

    expect(bulkFaults(runs, outcome)).toEqual([])
  })

  /**
   * THE ONE THE PER-BLOCK RULE WAS STANDING IN FOR.
   *
   * An author who writes *refer to a term already in force* over rows the
   * mapping agent then calls a conflict has not written a sentence that is
   * nearly true; they have written one that is true of fewer rows than they
   * think. The sweep is taken after every agent has spoken, so the conflict
   * takes its row out — and what the author sees is the count.
   */
  /** What the sentence would sweep, read the one way the screen and the guard both read it. */
  function sweeps(...answers: AgentAnswer[]): string[] {
    const { runs, outcome } = chainOf('refer to a term already in force', ...answers)
    return wholeRows(
      runs.agents.map((agent) => ({ key: agent.capabilityId, takesFrom: agent.takesFrom })),
      outcome,
      () => null,
    )
      .filter(needsNobodyOn)
      .map((entry) => entry.about)
  }

  test('a conflict raised two agents later takes its row out of the sweep', () => {
    expect(
      sweeps(
        { rows: [offers('a'), offers('b')], hands: handing('a', 'b') },
        { rows: [reports('a'), { ...reports('b'), standing: 'conflict' as const }] },
      ),
    ).toEqual(['a'])
  })

  test('and so does a warning, which changes no standing and is still somebody saying something', () => {
    expect(
      sweeps(
        { rows: [offers('a'), offers('b')], hands: handing('a', 'b') },
        {
          rows: [
            reports('a'),
            { ...reports('b'), notes: [{ tone: 'warn' as const, says: 'A critical element with nothing over it.' }] },
          ],
        },
      ),
    ).toEqual(['a'])
  })

  /**
   * AND SO DOES AN AGENT THAT NEVER SAW IT.
   *
   * A row that reached three of four agents has three quarters of a judgement
   * on it, and the criterion conjoins all four. *Those rows need nothing from
   * you* over a row availability was never handed is a promise made out of an
   * absence.
   */
  test('a row the last agent was never handed is not swept, however content the rest are', () => {
    expect(
      sweeps({ rows: [offers('a'), offers('b')], hands: handing('a') }, { rows: [reports('a')] }),
    ).toEqual(['a'])
  })

  test('a block of a chain may not carry the sentence, because the row is not its to speak for', () => {
    const { runs, outcome } = chainOf(
      'refer to a term already in force',
      { rows: [offers('a'), offers('b')], hands: handing('a', 'b'), bulk: 'refer to a term already in force' },
      { rows: [reports('a'), reports('b')] },
    )

    expect(bulkFaults(runs, outcome)).toContain(
      'intake-agent — says what makes rows need nobody, and it is the chain that carries that sentence.',
    )
  })

  test('the sentence is a predicate in the middle of another one, not a sentence of its own', () => {
    const { runs, outcome } = chainOf(
      'Refer to a term already in force.',
      { rows: [offers('a'), offers('b')], hands: handing('a', 'b') },
      { rows: [reports('a'), reports('b')] },
    )

    expect(bulkFaults(runs, outcome)).toEqual([
      'the chain — the bulk sentence starts with a capital, and it follows “2 rows”.',
      'the chain — the bulk sentence ends with a stop, and the shell writes one after it.',
    ])
  })
})

function proposal(id: string): Proposal {
  return {
    id,
    proposes: `Take ${id}.`,
    basis: [],
    confidence: { level: 'high', because: 'Made up.' },
    openQuestion: 'Nothing.',
    wouldChange: { hinges: 'Nothing.', otherwise: 'Nothing.', turnsOn: 'made-up' },
    settles: { question: 'what this is', desk: 'nobody' },
    effect: { kind: 'approve-term', termId: id },
  }
}
