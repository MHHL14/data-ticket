import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { OutcomeTable } from './OutcomeTable'
import { SessionProvider } from './SessionContext'
import { CURRENT_PERIOD } from '../model/periods'
import type { AgentAnswer, ResultRow } from '../model/actions'
import type { Proposal } from '../model/proposals'

/**
 * AN OUTCOME AT THE SIZE THESE LISTS ACTUALLY REACH.
 *
 * A stack of cards is a fine way to show four suggestions and an unusable way
 * to show a thousand. Everything pinned below is a property of *scale*: that
 * the counters over the table are counted rather than written, that the
 * sentence offering to settle nineteen rows at once settles exactly nineteen,
 * that the sort puts the rows that cost something to ignore at the top, and
 * that a decided row stops asking.
 *
 * **Nothing in `OutcomeTable` knows which action produced it**, and that is the
 * property the whole file leans on: every block below is invented here, none of
 * the fifteen is imported, and the table draws all of them from the declaration
 * alone. If a real outcome ever seems to need a branch in the component, what
 * is wrong is the declaration.
 */

/* ------------------------------------------------------- a made-up outcome */

function proposal(id: string): Proposal {
  return {
    id,
    proposes: `Take ${id} into this answer.`,
    basis: [{ what: 'Where it came from', detail: 'A row invented by this test and nothing else.' }],
    confidence: { level: 'medium', because: 'Half the estate leans on it and half does not.' },
    openQuestion: null,
    wouldChange: {
      hinges: 'Half the estate leans on it and the other half has never heard of it.',
      otherwise: 'Had nothing been leaning on it, this test would have proposed something else.',
      turnsOn: 'term:default-status',
    },
    settles: { question: 'a question this environment has never been asked', desk: 'somebody made up' },
    effect: { kind: 'approve-term', termId: 'default-status' },
  }
}

/** A row that needs nothing, so that the bulk sentence has something to be about. */
function readyRow(n: number): ResultRow {
  return {
    id: `ready-${n}`,
    says: `Row ${n} is already settled by everything around it.`,
    cells: [`Term ${n}`, 'Clause 5.1', 'Critical', 'Two checks stand over it', 'Usable tomorrow'],
    standing: 'ready',
    proposal: proposal(`made-up:ready-${n}`),
    notes: [],
  }
}

const CONFLICT: ResultRow = {
  id: 'conflicted',
  says: 'Default status would carry a fourth reading from June 2026.',
  cells: ['Default status', 'Clause 5.1', 'Critical', 'One check stands over it', 'Usable tomorrow'],
  proposal: proposal('made-up:conflicted'),
  resolves: [
    { label: 'Follow the group definition', takes: 'adjust', records: 'Follows the reading already in force.' },
    { label: 'Keep mine', takes: 'accept' },
  ],
  notes: [
    {
      tone: 'conflict',
      says: 'You have just created the fourth definition of default status.',
      detail: 'Since March 2024, and two reports stop reconciling.',
      table: {
        caption: 'Readings in force',
        head: ['Whose reading', 'Since'],
        rows: [['The lexicon', 'before this record opens']],
      },
    },
  ],
}

const NEEDS_SOURCING: ResultRow = {
  id: 'unsourced',
  says: 'Collateral value is not delivered for two of the entities in scope.',
  cells: ['Collateral value', 'Article 14', 'Critical', 'No check stands over it', 'Nothing delivers it'],
  standing: 'sourcing',
  proposal: proposal('made-up:unsourced'),
  notes: [],
}

const UNCITED: ResultRow = {
  id: 'uncited',
  says: 'Days past due rests on your own words rather than on a clause.',
  cells: ['Days past due', 'Your own words', 'Not critical', 'One check stands over it', 'Usable tomorrow'],
  standing: 'uncited',
  proposal: proposal('made-up:uncited'),
  notes: [],
}

const NEEDS_A_DECISION: ResultRow = {
  id: 'undecided',
  says: 'Exposure class is proposed and nobody has agreed it.',
  cells: ['Exposure class', 'Clause 5.1', 'Not critical', 'One check stands over it', 'Usable tomorrow'],
  /*
    Said rather than left to be derived, because on this block the two readings
    part company. A row's *standing* is what it still needs and derives to
    "needs a decision" from the proposal alone; whether the block is **content**
    with it — the question the bulk sentence turns on — is what the block said
    beyond proposing. This block is not content with this row, and the way to
    say so is to say so.
  */
  standing: 'decide',
  proposal: proposal('made-up:undecided'),
  notes: [],
}

const COLUMNS = ['Term', 'Basis', 'Critical', 'Quality', 'Availability']

/** Four exceptions and three rows that need nobody. */
const ANSWER: AgentAnswer = {
  columns: COLUMNS,
  tabs: ['conflict', 'sourcing', 'uncited', 'decide', 'ready'],
  bulk: 'refer to an existing term, are covered by a check that already runs, and are present for every entity',
  rows: [readyRow(1), NEEDS_A_DECISION, readyRow(2), CONFLICT, readyRow(3), UNCITED, NEEDS_SOURCING],
}

function show(answer: AgentAnswer = ANSWER) {
  const user = userEvent.setup()
  const { container } = render(
    <SessionProvider storage={null}>
      <OutcomeTable
        id="made-up"
        blocks={[{ key: 'made-up', by: 'A made-up agent', says: 'What the agent says' }]}
        outcome={{ 'made-up': answer }}
        bulk={answer.bulk}
        label="What it found"
        period={CURRENT_PERIOD}
      />
    </SessionProvider>,
  )
  return { user, container }
}

/** The rows of the table, in the order they are drawn, ignoring the bulk row and any opened reasoning. */
function drawn(): HTMLElement[] {
  return screen.getAllByRole('row').filter((row) => row.hasAttribute('data-row-standing'))
}

function tab(name: RegExp | string) {
  return screen.getByRole('tab', { name })
}

/* ------------------------------------------------------------------ tabs */

describe('the tabs over the table', () => {
  test('count the rows under them, and the counts are the rows', () => {
    show()

    expect(tab(/^All/)).toHaveTextContent('All 7')
    expect(tab(/^Conflicts/)).toHaveTextContent('Conflicts 1')
    expect(tab(/^Needs sourcing/)).toHaveTextContent('Needs sourcing 1')
    expect(tab(/^No citation/)).toHaveTextContent('No citation 1')
    expect(tab(/^Needs a decision/)).toHaveTextContent('Needs a decision 1')
    expect(tab(/^Ready/)).toHaveTextContent('Ready 3')
  })

  test('every row is counted under exactly one of them, so the parts are the whole', () => {
    show()

    const parts = ['Conflicts', 'Needs sourcing', 'No citation', 'Needs a decision', 'Ready']
      .map((name) => Number((tab(new RegExp(`^${name}`)).textContent ?? '').match(/(\d+)$/)![1]))
      .reduce((total, count) => total + count, 0)

    expect(parts).toBe(ANSWER.rows.length)
  })

  test('choosing one filters the table to exactly those rows', async () => {
    const { user } = show()

    expect(drawn()).toHaveLength(7)

    await user.click(tab(/^Conflicts/))
    expect(drawn()).toHaveLength(1)
    expect(drawn()[0]).toHaveTextContent('Default status')

    await user.click(tab(/^Ready/))
    expect(drawn()).toHaveLength(3)
  })

  test('a tab a block declares is drawn at nought, because nought is an answer', () => {
    show({ ...ANSWER, rows: [readyRow(1)] })

    expect(tab(/^Conflicts/)).toHaveTextContent('Conflicts 0')
  })

  test('and a tab that could never apply to this block is not drawn at all', () => {
    /* A delivery either turned up or did not; there is no citation to be missing. */
    show({ tabs: ['decide', 'ready'], rows: [readyRow(1), NEEDS_A_DECISION] })

    expect(screen.queryByRole('tab', { name: /^No citation/ })).toBeNull()
    expect(screen.queryByRole('tab', { name: /^Conflicts/ })).toBeNull()
  })

  test('a block with only one kind of row draws no tabs, because one tab is not a choice', () => {
    show({ rows: [readyRow(1), readyRow(2)] })

    expect(screen.queryByRole('tablist')).toBeNull()
    expect(drawn()).toHaveLength(2)
  })

  test('the tab strip is a tablist, walked with the arrow keys', async () => {
    const { user } = show()

    await user.click(tab(/^All/))
    await user.keyboard('{ArrowRight}')

    expect(tab(/^Conflicts/)).toHaveFocus()
    expect(tab(/^Conflicts/)).toHaveAttribute('aria-selected', 'true')
    expect(tab(/^All/)).toHaveAttribute('aria-selected', 'false')
  })
})

/* ------------------------------------------------------------- the bulk row */

describe('the row at the top that settles the rest', () => {
  test('states its criterion and the count in one sentence', () => {
    show()

    const bulk = screen.getByTestId('outcome-bulk-made-up')
    expect(bulk).toHaveTextContent('3 rows refer to an existing term')
    expect(bulk).toHaveTextContent('are present for every entity')
    expect(bulk).toHaveTextContent('Those rows need nothing from you')
    expect(within(bulk).getByRole('button', { name: 'Accept all 3' })).toBeInTheDocument()
  })

  test('applies to exactly the rows it names, and to no others', async () => {
    const { user } = show()

    await user.click(screen.getByRole('button', { name: 'Accept all 3' }))

    /* The three it named are settled. */
    for (const n of [1, 2, 3]) {
      expect(screen.getByTestId(`outcome-decision-ready-${n}`)).toHaveTextContent('You accepted this')
    }
    /* And nothing else was touched — the four exceptions still ask. */
    for (const id of ['conflicted', 'unsourced', 'uncited', 'undecided']) {
      expect(screen.getByTestId(`outcome-decision-${id}`)).not.toHaveTextContent('You accepted this')
    }
  })

  test('the count it offers is the count it takes, whatever has already been settled', async () => {
    const { user } = show()

    /* Settle one of the three by hand, and the offer has to fall to two. */
    await user.click(within(screen.getByTestId('outcome-row-ready-1')).getByRole('button', { name: 'Term 1' }))
    await user.click(within(screen.getByTestId('outcome-reasoning-ready-1')).getByRole('button', { name: 'Accept' }))

    expect(screen.getByRole('button', { name: 'Accept all 2' })).toBeInTheDocument()
  })

  test('goes away once there is nothing left for it to settle', async () => {
    const { user } = show()

    await user.click(screen.getByRole('button', { name: 'Accept all 3' }))

    expect(screen.queryByTestId('outcome-bulk-made-up')).toBeNull()
  })

  test('is only offered where the block said why those rows need nobody', () => {
    show({ ...ANSWER, bulk: undefined })

    expect(screen.queryByTestId('outcome-bulk-made-up')).toBeNull()
  })

  test('and is not offered for a single row, which is not a bulk of anything', () => {
    show({ ...ANSWER, rows: [readyRow(1), CONFLICT] })

    expect(screen.queryByTestId('outcome-bulk-made-up')).toBeNull()
  })

  test('names only what the open tab is showing, so it is true about what is in front of you', async () => {
    const { user } = show()

    await user.click(tab(/^Conflicts/))
    expect(screen.queryByTestId('outcome-bulk-made-up')).toBeNull()

    await user.click(tab(/^Ready/))
    expect(screen.getByTestId('outcome-bulk-made-up')).toHaveTextContent('3 rows')
  })
})

/* ------------------------------------------------------------------ sorting */

describe('the order the rows come in', () => {
  test('puts what needs you first and what needs nobody last', () => {
    show()

    expect(drawn().map((row) => row.getAttribute('data-row-standing'))).toEqual([
      'conflict',
      'sourcing',
      'uncited',
      'decide',
      'ready',
      'ready',
      'ready',
    ])
  })

  test('and a row settled by hand falls to the bottom, because it stops needing anybody', async () => {
    const { user } = show()

    await user.click(within(screen.getByTestId('outcome-row-conflicted')).getByRole('button', { name: 'Keep mine' }))

    expect(drawn()[0]).not.toHaveAttribute('data-row-standing', 'conflict')
    expect(tab(/^Conflicts/)).toHaveTextContent('Conflicts 0')
  })

  test('within one standing it keeps the order the agent returned them in', () => {
    show()

    const ready = drawn().filter((row) => row.getAttribute('data-row-standing') === 'ready')
    expect(ready.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Term 1'),
      expect.stringContaining('Term 2'),
      expect.stringContaining('Term 3'),
    ])
  })
})

/* ------------------------------------------------------- the judgement per row */

describe('what one row shows without being opened', () => {
  test('the whole judgement, one cell per column the block declared', () => {
    show()

    for (const heading of COLUMNS) expect(screen.getByRole('columnheader', { name: heading })).toBeInTheDocument()

    const row = screen.getByTestId('outcome-row-conflicted')
    for (const cell of CONFLICT.cells!) expect(row).toHaveTextContent(cell)
  })

  test('a block with no columns of its own is one column, holding what the agent said', () => {
    show({ rows: [{ id: 'plain', says: 'One line and nothing else.', proposal: null, notes: [] }] })

    expect(screen.getByRole('columnheader', { name: 'What the agent says' })).toBeInTheDocument()
    expect(screen.getByTestId('outcome-row-plain')).toHaveTextContent('One line and nothing else.')
  })

  test('the finding a note carries, but not the reasoning under it', () => {
    show()

    const row = screen.getByTestId('outcome-row-conflicted')
    expect(row).toHaveTextContent('You have just created the fourth definition of default status.')
    /* The dated argument is behind the click; it is not what a table is for. */
    expect(row).not.toHaveTextContent('two reports stop reconciling')
    expect(within(row).queryByRole('table')).toBeNull()
  })
})

/* ---------------------------------------------------- opening a row */

describe('clicking a row', () => {
  test('opens the full reasoning, and says that it has', async () => {
    const { user } = show()

    const opener = within(screen.getByTestId('outcome-row-conflicted')).getByRole('button', { name: /Default status/ })
    expect(opener).toHaveAttribute('aria-expanded', 'false')

    await user.click(opener)

    expect(opener).toHaveAttribute('aria-expanded', 'true')
    const reasoning = screen.getByTestId('outcome-reasoning-conflicted')
    expect(reasoning).toHaveTextContent('two reports stop reconciling')
    expect(within(reasoning).getByRole('table', { name: 'Readings in force' })).toBeInTheDocument()
  })

  test('brings the proposal, its basis and what was decided before it within reach', async () => {
    const { user } = show()

    await user.click(within(screen.getByTestId('outcome-row-undecided')).getByRole('button', { name: /Exposure class/ }))

    const reasoning = screen.getByTestId('outcome-reasoning-undecided')
    expect(within(reasoning).getByTestId('proposal-made-up:undecided')).toBeInTheDocument()
    expect(within(reasoning).getByTestId('proposal-counterfactual')).toBeInTheDocument()
    /* Precedent stays reachable from the row: it is the compounding half of the argument. */
    expect(within(reasoning).getByTestId('proposal-no-precedent')).toBeInTheDocument()
  })

  test('closes again, and only one row is open at a time', async () => {
    const { user } = show()

    await user.click(within(screen.getByTestId('outcome-row-undecided')).getByRole('button', { name: /Exposure class/ }))
    await user.click(within(screen.getByTestId('outcome-row-conflicted')).getByRole('button', { name: /Default status/ }))

    expect(screen.queryByTestId('outcome-reasoning-undecided')).toBeNull()
    expect(screen.getByTestId('outcome-reasoning-conflicted')).toBeInTheDocument()

    await user.click(within(screen.getByTestId('outcome-row-conflicted')).getByRole('button', { name: /Default status/ }))
    expect(screen.queryByTestId('outcome-reasoning-conflicted')).toBeNull()
  })

  test('does not print the row’s own line twice, once in the table and once under it', async () => {
    const { user } = show({ rows: [{ id: 'plain', says: 'One line and nothing else.', proposal: null, notes: [] }] })

    await user.click(screen.getByRole('button', { name: 'One line and nothing else.' }))

    expect(screen.getAllByText('One line and nothing else.')).toHaveLength(1)
  })
})

/* ------------------------------------------------------------ decided rows */

describe('a row that has been decided', () => {
  test('shows the decision rather than the buttons again', async () => {
    const { user } = show()

    await user.click(within(screen.getByTestId('outcome-row-conflicted')).getByRole('button', { name: 'Keep mine' }))

    const cell = screen.getByTestId('outcome-decision-conflicted')
    expect(cell).toHaveTextContent('You accepted this')
    expect(within(cell).queryByRole('button')).toBeNull()
  })

  test('and stops being counted as something that needs you', async () => {
    const { user } = show()

    expect(tab(/^Ready/)).toHaveTextContent('Ready 3')
    await user.click(within(screen.getByTestId('outcome-row-unsourced')).getByRole('button', { name: /Collateral value/ }))
    await user.click(within(screen.getByTestId('outcome-reasoning-unsourced')).getByRole('button', { name: 'Accept' }))

    expect(tab(/^Needs sourcing/)).toHaveTextContent('Needs sourcing 0')
    expect(tab(/^Ready/)).toHaveTextContent('Ready 4')
  })
})

/* --------------------------------------------------------- the exceptions */

describe('a row that is an exception', () => {
  test('carries the alternative that resolves it, beside keeping its own', () => {
    show()

    const cell = screen.getByTestId('outcome-decision-conflicted')
    expect(within(cell).getByRole('button', { name: 'Follow the group definition' })).toBeInTheDocument()
    expect(within(cell).getByRole('button', { name: 'Keep mine' })).toBeInTheDocument()
  })

  test('and the alternative records what it followed, not merely that it was taken', async () => {
    const { user } = show()

    await user.click(screen.getByRole('button', { name: 'Follow the group definition' }))

    const cell = screen.getByTestId('outcome-decision-conflicted')
    expect(cell).toHaveTextContent('You adjusted this')
    expect(cell).toHaveTextContent('Follows the reading already in force.')
  })

  test('an ordinary row carries no buttons in the table — it says what it still needs', () => {
    show()

    const cell = screen.getByTestId('outcome-decision-undecided')
    expect(cell).toHaveTextContent('Needs a decision')
    expect(within(cell).queryByRole('button')).toBeNull()
  })
})

/* ------------------------------------------------------------ at full size */

describe('at the size these lists actually reach', () => {
  /**
   * ONE THOUSAND TWO HUNDRED ROWS, AND NOTHING ABOUT THE SCREEN CHANGES.
   *
   * jsdom has no layout, so *does the page scroll sideways* cannot be asked
   * here — it was asked in a browser instead, against the same markup with the
   * real `tokens.css` and `app.css`, at the 1280 floor this environment states.
   * What is asked here is the structural property that decides the answer: a
   * table's width is set by its columns, and this table's columns are fixed by
   * the block's declaration rather than by anything a row brings with it. So a
   * row carrying more cells than there are columns cannot widen the table, and
   * neither can twelve hundred of them.
   */
  const MANY: AgentAnswer = {
    ...ANSWER,
    rows: [
      CONFLICT,
      ...Array.from({ length: 1_199 }, (_, index) => readyRow(index + 1)),
    ],
  }

  test('twelve hundred rows are one table with the columns the block declared', () => {
    show(MANY)

    expect(drawn()).toHaveLength(1_200)
    expect(screen.getAllByRole('columnheader')).toHaveLength(COLUMNS.length + 1)

    for (const row of drawn().slice(0, 40)) {
      expect(within(row).getAllByRole('cell')).toHaveLength(COLUMNS.length + 1)
    }
  })

  test('a row carrying more cells than the block has columns cannot widen the table', () => {
    show({
      columns: ['Term', 'Basis'],
      rows: [{ id: 'over', says: 'x', cells: ['a', 'b', 'c', 'd'], proposal: null, notes: [] }],
    })

    expect(within(screen.getByTestId('outcome-row-over')).getAllByRole('cell')).toHaveLength(3)
  })

  test('and the counters still say, before you start, how many are yours', () => {
    show(MANY)

    expect(tab(/^All/)).toHaveTextContent('All 1200')
    expect(tab(/^Conflicts/)).toHaveTextContent('Conflicts 1')
    expect(screen.getByRole('button', { name: 'Accept all 1199' })).toBeInTheDocument()
  })
})

/** A chain this table has never drawn: three agents answering three questions about the same data. */
const ABOUT = { column: 'Datum', name: (id: string) => `Datum ${id}` }

const BLOCKS = [
  { key: 'intake-agent', by: 'Intake agent', says: 'What the agent says', columns: ['What it rests on'] },
  {
    key: 'frim-bldm-proposal',
    by: 'FRIM & BLDM agent',
    says: 'What the agent says',
    takesFrom: ['intake-agent'],
    columns: ['The term it reads', 'The wording'],
  },
  {
    key: 'availability-readiness',
    by: 'Availability & readiness agent',
    says: 'What the agent says',
    takesFrom: ['frim-bldm-proposal'],
    columns: ['How far we have it'],
  },
]

function chainOf(count: number) {
  /** The things the chain is about, every one of them answered by every agent. */
  const MANY = Array.from({ length: count }, (_, index) => String(index))

  const user = userEvent.setup()
  render(
    <SessionProvider storage={null}>
      <OutcomeTable
        id="made-up-chain"
        blocks={BLOCKS}
        about={ABOUT}
        bulk="read a term already in force and can be delivered"
        outcome={{
          'intake-agent': {
            rows: MANY.map((about) => ({
              id: `ask-${about}`,
              about,
              says: `Datum ${about} was asked for.`,
              cells: ['Clause 5.1'],
              proposal: proposal(`made-up:${about}`),
              notes: [],
            })),
            hands: {
              of: 'data',
              carries: ['the datum'],
              items: MANY.map((about) => ({ id: about, says: { 'the datum': about } })),
            },
          },
          'frim-bldm-proposal': {
            rows: MANY.map((about) => ({
              id: `term-${about}`,
              about,
              says: `Datum ${about} reads a term already in force.`,
              cells: ['A term already in force', 'Agreed and in force'],
              /* One row in twelve hundred is the one that costs something to miss. */
              standing: about === '7' ? ('conflict' as const) : undefined,
              proposal: null,
              notes: [],
            })),
            hands: {
              of: 'terms',
              carries: ['the term'],
              items: MANY.map((about) => ({ id: about, says: { 'the term': about } })),
            },
          },
          'availability-readiness': {
            rows: MANY.map((about) => ({
              id: `store-${about}`,
              about,
              says: `Datum ${about} is delivered for every entity in scope.`,
              cells: ['Usable tomorrow'],
              proposal: null,
              notes: [],
            })),
          },
        }}
        label="A chain"
        period={CURRENT_PERIOD}
      />
    </SessionProvider>,
  )
  return user
}


/* ------------------------------------------------ and the same at chain size */

/**
 * ONE TABLE FOR A CHAIN, AT THE SIZE A REQUIREMENT REGISTER ACTUALLY REACHES.
 *
 * The block above is one agent's; a chain's is three agents' findings about one
 * set of things, joined into one row apiece. The property that keeps the page
 * from scrolling sideways is the same one and is now doing more work: the width
 * is a function of how many columns the *blocks* declared, and of nothing any
 * row brings with it. Twelve hundred rows across three groups of columns is the
 * case that would take it away if anything did.
 */
describe('a chain at the size these lists actually reach', () => {
  test('twelve hundred things are one table with the columns the blocks declared', () => {
    chainOf(1_200)

    expect(drawn()).toHaveLength(1_200)
    /* The thing, four findings, and the decision — whatever any row carries. */
    expect(screen.getAllByRole('columnheader')).toHaveLength(1 + 4 + 1 + BLOCKS.length)

    for (const row of drawn().slice(0, 40)) {
      expect(within(row).getAllByRole('cell')).toHaveLength(1 + 4 + 1)
    }
  })

  test('the counters still say, before you start, how many of them are yours', () => {
    chainOf(1_200)

    expect(tab(/^All/)).toHaveTextContent('All 1200')
    expect(tab(/^Conflicts/)).toHaveTextContent('Conflicts 1')
    expect(screen.getByRole('button', { name: 'Accept all 1199' })).toBeInTheDocument()
  })

  /** And the conflict the fourth agent found sorts its row to the top, over eleven hundred that need nothing. */
  test('what any agent objected to comes first, whichever agent objected', () => {
    chainOf(1_200)

    expect(drawn()[0]).toHaveAttribute('data-testid', 'outcome-row-7')
  })
})

/* ---------------------------------------------------------------- and axe */

describe('the automated accessibility pass over the table', () => {
  /** The two shapes this table takes: one block's, and a chain's with a header row per agent. */
  test.each([
    ['one block', async () => {
      const { user } = show()
      await user.click(within(screen.getByTestId('outcome-row-conflicted')).getByRole('button', { name: /Default status/ }))
    }],
    ['a chain', async () => {
      const user = chainOf(4)
      await user.click(within(screen.getByTestId('outcome-row-1')).getByRole('button', { name: 'Datum 1' }))
    }],
  ])('finds nothing on %s, opened and filtered', async (_which, open) => {
    await open()

    const results = await axe.run(document.body, {
      resultTypes: ['violations'],
      rules: {
        /* Both need a rendering engine or a viewport; see a11y/axe.test.tsx, which says where each is checked. */
        'color-contrast': { enabled: false },
        'meta-viewport': { enabled: false },
        /*
          And landmark containment is a property of the page rather than of a
          table on it: this renders one block's outcome on its own, where in the
          application it sits inside the action's own section inside main. The
          page-level pass is the one that can ask this, and does.
        */
        region: { enabled: false },
      },
    })

    expect(results.violations.map((violation) => `${violation.id} — ${violation.help}`)).toEqual([])
  }, 30_000)
})
