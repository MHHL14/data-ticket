import { standingOf, wholeRows, needsNobodyOn, type ActionOutcome, type ResultRow } from './actions'
import type { Decision, Proposal } from './proposals'
import { CURRENT_PERIOD } from './periods'

/**
 * ONE ROW PER THING, CARRYING WHAT EVERY AGENT SAID ABOUT IT.
 *
 * §7 asks for the whole judgement per row — term · basis · critical · quality ·
 * availability · decision, at a glance and without clicking — and those five
 * dimensions are the findings of four different agents. So the table is one
 * table per *chain*, each agent filling its own columns, and the join that
 * makes that possible is what this file pins.
 *
 * **The key is not invented here.** A chain already passes a parcel from one
 * agent to the next, and every item in it is identified by what the estate
 * calls it — a requirement, an attribute, a control. A row says which of those
 * things it is about, and that is the join: identity on an id the chain was
 * already carrying, never a match on a name or a prefix.
 *
 * **And an empty cell is a claim.** Three of them, and they are not the same
 * thing: a row somebody turned down never reached the agents after it, an
 * agent that stood down behind its condition read nothing at all, and an agent
 * that ran may simply have had nothing to say about one row. Drawn as a blank
 * they read identically, so the join settles which of them it is and the table
 * says it.
 */

const AT = CURRENT_PERIOD

describe('the whole judgement on one row', () => {
  test('one row per thing, and every agent’s finding reaches its own place on it', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('a', ['Default status']), about('b', ['Collateral value'])] },
      'frim-bldm-proposal': { rows: [about('a', ['Agreed']), about('b', ['Proposed'])] },
    }

    const rows = wholeRows(chain(), outcome, () => null)

    expect(rows.map((row) => row.about)).toEqual(['a', 'b'])
    expect(rows[0]?.said.map((said) => said.row?.cells?.[0])).toEqual(['Default status', 'Agreed'])
    expect(rows[1]?.said.map((said) => said.row?.cells?.[0])).toEqual(['Collateral value', 'Proposed'])
  })

  /** The order of the table is the order the chain made the things in, before the sort. */
  test('the things are the ones the first agent came back with, in its order', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('b', ['B']), about('a', ['A'])] },
      'frim-bldm-proposal': { rows: [about('a', ['A again'])] },
    }

    expect(wholeRows(chain(), outcome, () => null).map((row) => row.about)).toEqual(['b', 'a'])
  })

  /**
   * AND A THING THAT ONLY A LATER AGENT KNOWS ABOUT STILL GETS A ROW.
   *
   * No chain does this — an agent works on what it was handed — but a row with
   * nowhere to be is a finding that vanishes, and vanishing quietly is the one
   * behaviour this table may not have.
   */
  test('a thing no earlier agent named still gets a row of its own', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('a', ['A'])] },
      'frim-bldm-proposal': { rows: [about('a', ['A']), about('z', ['Z'])] },
    }

    expect(wholeRows(chain(), outcome, () => null).map((row) => row.about)).toEqual(['a', 'z'])
  })
})

describe('why a cell is empty', () => {
  /**
   * THE HANDOVER RULE, SHOWN RATHER THAN STATED.
   *
   * *What you turn down does not reach the agents after this one.* A rejected
   * row's later columns are empty, and the emptiness is the rule working — so
   * each of them says which it is.
   */
  test('a row that was turned down says so in every column after the one that proposed it', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('a', ['A'], proposal('p-a')), about('b', ['B'], proposal('p-b'))] },
      'frim-bldm-proposal': { rows: [about('b', ['B'])] },
    }

    const rows = wholeRows(chain(), outcome, (id) => (id === 'p-a' ? rejected('p-a') : null))

    expect(rows[0]?.said[1]?.silence).toBe('turned-down')
    expect(rows[1]?.said[1]?.silence).toBeNull()
  })

  test('an agent that stood down behind its condition leaves its column saying that, not blank', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('a', ['A'])] },
      'frim-bldm-proposal': {
        rows: [],
        condition: 'Runs only for what availability cannot answer at home',
        waiting: 'Runs only for what availability cannot answer at home — availability answered all 2 at home.',
      },
    }

    expect(wholeRows(chain(), outcome, () => null)[0]?.said[1]?.silence).toBe('stood-down')
  })

  /**
   * AND THE THIRD, WHICH IS NEITHER OF THE OTHER TWO. An agent that ran, and
   * was handed this row, and had nothing to say about it.
   */
  test('an agent that ran and said nothing about a row says that', () => {
    const outcome: ActionOutcome = {
      'intake-agent': {
        rows: [about('a', ['A']), about('b', ['B'])],
        hands: {
          of: 'requirements',
          carries: ['the term'],
          items: [
            { id: 'a', says: { 'the term': 'A' } },
            { id: 'b', says: { 'the term': 'B' } },
          ],
        },
      },
      'frim-bldm-proposal': { rows: [about('a', ['A'])] },
    }

    expect(wholeRows(chain(), outcome, () => null)[1]?.said[1]?.silence).toBe('nothing-to-say')
  })

  /**
   * AND THE FOURTH, WHICH IS THE CHAIN'S PROUDEST BEHAVIOUR RATHER THAN A GAP.
   *
   * *Runs only for what availability cannot answer at home* is not only a
   * reason an agent does not start; it is a reason a row does not reach one
   * that did. Everything the store could answer at home stops at the first
   * agent, and the columns after it are empty for exactly the rows that needed
   * nothing further.
   */
  test('a row an earlier agent did not hand on says that rather than reading as a gap', () => {
    const outcome: ActionOutcome = {
      'intake-agent': {
        rows: [about('a', ['A']), about('b', ['B'])],
        hands: { of: 'gaps', carries: ['the attribute'], items: [{ id: 'b', says: { 'the attribute': 'B' } }] },
      },
      'frim-bldm-proposal': { rows: [about('b', ['B'])] },
    }

    const rows = wholeRows(chain(), outcome, () => null)
    expect(rows[0]?.said[1]?.silence).toBe('not-handed-on')
    expect(rows[1]?.said[1]?.silence).toBeNull()
  })
})

describe('what a whole row still needs', () => {
  test('it is the worst of what any agent said about it, so a conflict at the back sorts the row to the front', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('a', ['A'], proposal('p-a'))] },
      'frim-bldm-proposal': { rows: [{ ...about('a', ['A']), standing: 'conflict' as const }] },
    }

    expect(wholeRows(chain(), outcome, () => null)[0]?.standing).toBe('conflict')
  })

  test('and a row every agent is content with is ready', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('a', ['A'])] },
      'frim-bldm-proposal': { rows: [about('a', ['A'])] },
    }

    expect(wholeRows(chain(), outcome, () => null)[0]?.standing).toBe('ready')
  })

  test('a decided row needs nobody, whatever the agent said when it arrived', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('a', ['A'], proposal('p-a'))] },
      'frim-bldm-proposal': { rows: [about('a', ['A'])] },
    }

    expect(wholeRows(chain(), outcome, () => accepted('p-a'))[0]?.standing).toBe('ready')
  })
})

/**
 * THE ROWS THE SENTENCE AT THE TOP IS ABOUT.
 *
 * §7's criterion conjoins three different agents' findings, which is why it
 * could never be evaluated on one agent's block. On a whole row all three are
 * present, so the test is simply that every agent is content and something is
 * still there to accept.
 */
describe('the rows a bulk sentence may sweep', () => {
  test('a row every agent is content with, still carrying something to accept', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('a', ['A'], proposal('p-a'))] },
      'frim-bldm-proposal': { rows: [about('a', ['A'])] },
    }

    expect(needsNobodyOn(wholeRows(chain(), outcome, () => null)[0]!)).toBe(true)
  })

  test('not a row with nothing to accept, because there is nothing for the button to take', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('a', ['A'])] },
      'frim-bldm-proposal': { rows: [about('a', ['A'])] },
    }

    expect(needsNobodyOn(wholeRows(chain(), outcome, () => null)[0]!)).toBe(false)
  })

  test('not a row a later agent is not content with', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('a', ['A'], proposal('p-a'))] },
      'frim-bldm-proposal': { rows: [{ ...about('a', ['A']), standing: 'sourcing' as const }] },
    }

    expect(needsNobodyOn(wholeRows(chain(), outcome, () => null)[0]!)).toBe(false)
  })

  /**
   * AND NOT A ROW AN AGENT NEVER SAW, HOWEVER CONTENT THE REST OF THEM ARE.
   *
   * *Those rows need nothing from you* over a row availability was never handed
   * is a promise made out of an absence: three quarters of a judgement read as
   * a whole one because the missing quarter is drawn as a blank. The criterion
   * §7 gives conjoins three agents' findings, so a row missing one of them
   * cannot meet it — and the sweep declines it here rather than in a guard
   * beside it, so that the screen and the guard cannot come to differ about
   * which rows a click settles.
   */
  test('not a row an agent never saw, whatever the agents that did see it said', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('a', ['A'], proposal('p-a'))] },
      'frim-bldm-proposal': { rows: [] },
    }

    expect(needsNobodyOn(wholeRows(chain(), outcome, () => null)[0]!)).toBe(false)
  })

  test('and not a row already decided', () => {
    const outcome: ActionOutcome = {
      'intake-agent': { rows: [about('a', ['A'], proposal('p-a'))] },
      'frim-bldm-proposal': { rows: [about('a', ['A'])] },
    }

    expect(needsNobodyOn(wholeRows(chain(), outcome, () => accepted('p-a'))[0]!)).toBe(false)
  })
})

/**
 * AND THE FIFTEEN, WHICH ARE NOT CHAINS AND STILL DRAW THROUGH THIS.
 *
 * A block that predates the chains says nothing about what its rows are about,
 * and one of them is a chain of one: the join hands back its rows in its own
 * order, keyed by the row's own id, and the table it feeds is the table it drew
 * before.
 */
describe('a block that is not a chain', () => {
  test('its rows come back as they went in, keyed by themselves', () => {
    const rows = wholeRows(
      [{ key: 'intake-agent' }],
      { 'intake-agent': { rows: [plain('r-1'), plain('r-2')] } },
      () => null,
    )

    expect(rows.map((row) => row.about)).toEqual(['r-1', 'r-2'])
    expect(rows[0]?.said).toHaveLength(1)
    expect(rows[0]?.standing).toBe(standingOf(plain('r-1'), false))
  })
})

/* --------------------------------------------------------------- fixtures */

/** Two agents, the second taking from the first — the smallest thing that is a chain. */
function chain() {
  return [{ key: 'intake-agent' }, { key: 'frim-bldm-proposal', takesFrom: ['intake-agent'] }]
}

/** A row of a chain: it says which thing it is about. */
function about(thing: string, cells: readonly string[], carries: Proposal | null = null): ResultRow {
  return { id: `${thing}-row`, about: thing, says: `About ${thing}.`, cells, proposal: carries, notes: [] }
}

/** A row of one of the fifteen: it says nothing about what it is about, because there is no chain to be about. */
function plain(id: string): ResultRow {
  return { id, says: `Row ${id}.`, proposal: null, notes: [] }
}

function proposal(id: string): Proposal {
  return {
    id,
    proposes: `Take ${id}.`,
    basis: [],
    confidence: { level: 'high', because: 'Made up.' },
    openQuestion: null,
    wouldChange: { hinges: 'Nothing.', otherwise: 'Nothing.', turnsOn: 'made-up' },
    settles: { question: 'what this is', desk: 'nobody' },
    effect: { kind: 'approve-term', termId: id },
  }
}

function accepted(proposalId: string): Decision {
  return {
    proposalId,
    action: 'accept',
    period: AT,
    effect: { kind: 'approve-term', termId: proposalId },
    proposed: `Take ${proposalId}.`,
  }
}

function rejected(proposalId: string): Decision {
  return { ...accepted(proposalId), action: 'reject', reason: 'Already covered.' }
}
