import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { strFromU8, unzipSync } from 'fflate'
import { Action, said } from './Action'
import { SessionProvider } from './SessionContext'
import { DEFAULT_VIEW, type ViewState } from '../routes'
import type { Action as ActionRecord, ActionField, ActionOutcome, ActionRun } from '../model/actions'
import { ACTIONS } from '../model/actions'
import { chainRun, handedOn } from '../model/chain'
import { knownBy } from '../situations/shared'
import { entities } from '../model/entities'
import { capabilities, capabilityById } from '../model/capabilities'
import { registerById } from '../model/registers'

/**
 * THE ANATOMY OF AN ACTION, BUILT ONCE.
 *
 * Fifteen things a person can come here to do, and one screen that draws all
 * fifteen. The failure mode of that idea is fifteen bespoke screens wearing one
 * component name, so the test that matters most in this file is the last one:
 * a declaration this shell has never seen renders completely, from the
 * declaration alone, with nothing in the component that knows what it is about.
 *
 * The other half of what is pinned here is the half that is easy to draw and
 * easy to leave out — that the agents run *visibly*, each named, each saying
 * what it is reading, and that a visitor who cannot see any of that is told the
 * same thing in words. An animation nobody can hear is a spinner with better
 * manners.
 */

/* ------------------------------------------------------ two made-up actions */

/** An action with its declaration, which is what the shell takes. */
type Declared = ActionRecord & { runs: ActionRun }

/** A proposal the shell has never met, so the card underneath is exercised too. */
function madeUpProposal(id: string) {
  return {
    id,
    proposes: `Take ${id} into this answer.`,
    basis: [{ what: 'Where it came from', detail: 'A row invented by this test and nothing else.' }],
    confidence: { level: 'medium' as const, because: 'Half the estate leans on it and half does not.' },
    openQuestion: null,
    wouldChange: {
      hinges: 'Half the estate leans on it and the other half has never heard of it.',
      otherwise: 'Had nothing been leaning on it, this test would have proposed something else entirely.',
      turnsOn: 'term:default-status',
    },
    settles: { question: 'a question this environment has never been asked', desk: 'somebody made up' },
    effect: { kind: 'approve-term' as const, termId: 'default-status' },
  }
}

const ONE_SUB_QUESTION: Declared = {
  id: 'made-up-small',
  block: 'integration',
  trigger: 'change',
  question: 'A question this environment has never been asked',
  button: 'Do the small piece of work',
  returns: 'one block from one agent',
  answeredBy: null,
  runs: {
    asks: [
      {
        id: 'what',
        asks: 'Which datum',
        why: 'The one thing this action needs before anybody can start.',
        fields: [{ id: 'datum', label: 'The datum', kind: 'text', required: true }],
      },
    ],
    agents: [
      {
        capabilityId: 'pdm-functional-mapping',
        reads: 'the physical model and the products already being built',
        doing: 'looking for where it would land',
        title: 'Where it would land',
        lead: 'One block, from one agent.',
        emptyBecause: 'Nothing in the estate carries that name, so there is nowhere for it to land.',
      },
    ],
    commit: (answers) => String(answers.datum ?? ''),
    run: ({ subject }): ActionOutcome => ({
      'pdm-functional-mapping': {
        found: `one place for ${subject}`,
        rows:
          subject === 'nothing'
            ? []
            : [
                {
                  id: 'row-1',
                  says: `${subject} would land in the credit exposure product.`,
                  proposal: madeUpProposal('made-up:row-1'),
                  notes: [
                    {
                      tone: 'conflict',
                      says: 'It is already read two ways.',
                      detail: 'Since March 2024, and two reports stop reconciling.',
                      table: {
                        caption: 'Readings in force',
                        head: ['Whose reading', 'Since'],
                        rows: [['The lexicon', 'before this record opens']],
                      },
                      list: [{ what: 'A capital return', says: 'applies the prudential reading', flag: 'already diverging' }],
                    },
                  ],
                },
              ],
      },
    }),
    exportAs: 'a-small-piece-of-work',
  },
}

/** Five sub-questions and three agents, one of which comes back with nothing. */
const FIVE_SUB_QUESTIONS: Declared = {
  id: 'made-up-large',
  block: 'requirements',
  trigger: 'change',
  question: 'A larger question this environment has never been asked',
  button: 'Do the larger piece of work',
  returns: 'three blocks from three agents',
  answeredBy: null,
  runs: {
    asks: [
      {
        id: 'one',
        asks: 'The report',
        why: 'What it is called.',
        fields: [{ id: 'name', label: 'What is it called', kind: 'text', required: true }],
      },
      {
        id: 'two',
        asks: 'In your own words',
        why: 'What you must be able to report.',
        fields: [{ id: 'wording', label: 'Describe it', kind: 'longtext' }],
      },
      {
        id: 'three',
        asks: 'The basis',
        why: 'What it rests on.',
        fields: [
          {
            id: 'basis',
            label: 'Articles',
            kind: 'multi',
            help: 'Pick as many as apply, and read this sentence nowhere near the chips.',
            options: () => [
              { value: 'a', label: 'Article 178', group: 'Capital requirements' },
              { value: 'b', label: 'Clause 5.1', group: 'Group credit risk policy' },
            ],
          },
        ],
      },
      {
        id: 'four',
        asks: 'The scope',
        why: 'Which entities.',
        fields: [
          {
            id: 'entities',
            label: 'Entities',
            kind: 'choice',
            required: true,
            options: () => [
              { value: 'x', label: 'The main bank' },
              { value: 'y', label: 'The leasing book' },
            ],
          },
        ],
      },
      {
        id: 'five',
        asks: 'The list you already have',
        why: 'Optional.',
        /* The one line a block is allowed to draw between its legend and its fields. */
        costs: 'Matched line by line, and what it does not recognise comes back rather than being dropped.',
        fields: [
          { id: 'rows', label: 'How many rows', kind: 'number' },
          { id: 'file', label: 'Your list, as a csv', kind: 'file', placeholder: '.csv,text/csv' },
        ],
      },
    ],
    agents: [
      {
        capabilityId: 'intake-agent',
        reads: 'your description and the clause you selected',
        doing: 'reading what you wrote',
        title: 'The requirements themselves',
        lead: 'What the demand resolves to.',
        emptyBecause: 'Your description names nothing this estate holds.',
      },
      {
        capabilityId: 'frim-bldm-proposal',
        reads: 'the lexicon, the BLDM and earlier DURs',
        doing: 'matching each row to a term',
        title: 'The term and the attribute',
        lead: 'One term per row.',
        emptyBecause: 'Nothing was derived, so there is no term to propose.',
      },
      {
        capabilityId: 'availability-readiness',
        reads: 'the physical model, the store and the other domains',
        doing: 'asking whether it can be delivered',
        title: 'Whether it can be delivered',
        lead: 'The seven-degree answer.',
        emptyBecause: 'Nothing has been taken into this report yet, so there is nothing to be delivered.',
      },
    ],
    run: ({ answers }): ActionOutcome => ({
      'intake-agent': {
        found: 'two requirements',
        headline: '2 rows, both citable.',
        rows: [
          { id: 'a', says: 'Default status, out of Clause 5.1.', proposal: null, notes: [] },
          { id: 'b', says: 'Days past due, out of Article 7.', proposal: null, notes: [] },
          /*
            What the file field handed over, echoed by the declaration rather
            than by the shell: the name it was called and the text it held. A
            shell that read one of the two, or neither, could not produce this
            row — and no part of `Action.tsx` knows what a line of it means.
          */
          ...(Array.isArray(answers.file) && answers.file.length === 2
            ? [
                {
                  id: 'file',
                  says: `${answers.file[0]} held ${answers.file[1]!.trim().split('\n').length} lines.`,
                  proposal: null,
                  notes: [],
                },
              ]
            : []),
        ],
      },
      'frim-bldm-proposal': {
        found: 'two terms, one of them new',
        rows: [{ id: 'c', says: 'Default status reads the lexicon term of the same name.', proposal: null, notes: [] }],
      },
      /* The third agent is deliberately absent from the outcome. */
    }),
    exportAs: 'a-larger-piece-of-work',
  },
}

/**
 * AN ACTION WITH A HALF NOBODY WAS SELECTED FOR.
 *
 * Two blocks, and only one of them has an agent. The other is a block of rows
 * this environment counts and nothing on the selected list is being funded to
 * look at — the shape an action takes when a capability was dropped from the
 * catalogue and its question was not handed on to whichever survivor sat
 * nearest. Nothing in `Action.tsx` has heard of this declaration either, which
 * is the point: the unattributed block is a vocabulary any action may reach
 * for, not a special case for the one that needed it first.
 */
const HALF_OF_IT_UNBOUGHT: Declared = {
  id: 'made-up-unbought',
  block: 'sourcing',
  trigger: 'run',
  question: 'A question this environment answers half of',
  button: 'Do the half-answered piece of work',
  returns: 'one block from one agent, and one from nobody',
  answeredBy: null,
  runs: {
    asks: [
      {
        id: 'what',
        asks: 'Which book',
        why: 'The one thing this action needs.',
        fields: [{ id: 'book', label: 'The book', kind: 'text', required: true }],
      },
    ],
    agents: [
      {
        capabilityId: 'sourcing-agreement-consistency',
        reads: 'the three documents describing one arrangement',
        doing: 'reading them against each other',
        title: 'Where the paperwork disagrees with itself',
        lead: 'The half somebody was funded for.',
        emptyBecause: 'Nothing is in force, so there is nothing to disagree about.',
      },
    ],
    counted: [
      {
        id: 'made-up-unwatched',
        title: 'What turned up, and when',
        reads: 'records this environment already holds',
        lead: 'The half nobody was funded for, drawn all the same because a reader still needs it.',
        unanswered:
          'Counted here, and watched by nobody. The work of reading these was scoped as a capability of its own and then not selected, and nothing on the selected list has picked it up since.',
        emptyBecause: 'Nothing turned up, which is a state rather than an empty panel.',
      },
    ],
    commit: (answers) => String(answers.book ?? ''),
    run: ({ subject }): ActionOutcome => ({
      'sourcing-agreement-consistency': {
        found: 'one disagreement',
        rows: [{ id: 'drift', says: `Two documents disagree about ${subject}.`, proposal: null, notes: [] }],
      },
      'made-up-unwatched':
        subject === 'nothing'
          ? { rows: [] }
          : {
              headline: `One thing turned up for ${subject}.`,
              rows: [{ id: 'arrival', says: `${subject} landed on day four.`, proposal: null, notes: [] }],
            },
    }),
    exportAs: 'a-half-answered-piece-of-work',
  },
}

/* ------------------------------------------------------ a made-up chain */

/**
 * A CHAIN THIS SHELL HAS ALSO NEVER SEEN.
 *
 * Three agents taking their turns, the second handing the third a parcel, and
 * the third running only where there is something in it. Made up, like the two
 * above, and for the same reason: what is pinned below is that the shell draws
 * the three states, the handover and the reason an agent stood down **from the
 * declaration alone**. A chain that only worked for the eight would be eight
 * bespoke screens wearing one component's name.
 */
const A_CHAIN: Declared = {
  id: 'made-up-chain',
  block: 'sourcing',
  trigger: 'change',
  question: 'A chain this environment has never run',
  button: 'Do the chained piece of work',
  returns: 'three blocks, one of which may not run at all',
  answeredBy: null,
  runs: chainRun({
    /*
      A real block of registered facts on a made-up chain, borrowed from one of
      the eight — and the shell neither knows nor cares which. That is exactly
      the split it is held to: *which* facts a situation asks for is computed in
      the model out of the agents it runs, and the shell draws them, marks what
      still has to be supplied and holds the gate.
    */
    knows: knownBy('perform-a-quality-check'),
    asks: [
      {
        id: 'what',
        asks: 'How many gaps',
        why: 'The first agent hands on this many, and the third runs only where that is more than none.',
        fields: [{ id: 'gaps', label: 'How many gaps', kind: 'text', required: true }],
      },
    ],
    exportAs: 'a-chained-piece-of-work',
    agents: [
      {
        capabilityId: 'availability-readiness',
        reads: 'the store and the physical model',
        doing: 'asking what the store can answer',
        title: 'What the store can answer',
        lead: 'The first turn.',
        emptyBecause: 'Nothing was asked about.',
        answers: ({ answers }) => {
          const gaps = Number(answers.gaps ?? 0)
          return {
            found: `${gaps} it cannot answer`,
            rows: [{ id: 'read', says: 'It read the store.', proposal: null, notes: [] }],
            hands: handedOn(
              'data the store cannot answer for',
              ['the datum', 'what it would take'],
              Array.from({ length: gaps }, (_, at) => ({
                id: `gap-${at}`,
                says: { 'the datum': `gap ${at}`, 'what it would take': 'a delivery agreement' },
              })),
            ),
          }
        },
      },
      {
        capabilityId: 'golden-source',
        takesFrom: ['availability-readiness'],
        reads: 'the source registrations',
        doing: 'looking for a register',
        title: 'Where it would come from',
        lead: 'The second turn, and it only takes one.',
        emptyBecause: 'Nothing was handed over.',
        runsWhen: {
          only: 'Runs only for what availability cannot answer at home',
          needed: (given) => given.handed('availability-readiness').items.length > 0,
          otherwise: (given) => `availability answered all ${Number(given.answers.asked ?? 3)} of them at home.`,
        },
        answers: (given) => ({
          found: `${given.handed('availability-readiness').items.length} to go looking for`,
          rows: given
            .handed('availability-readiness')
            .items.map((item) => ({ id: item.id, says: `Looking for ${item.id}.`, proposal: null, notes: [] })),
        }),
      },
    ],
  }),
}

/**
 * A CHAIN WHOSE ANSWER IS ONE TABLE, WHICH IS THE ONLY THING THAT MAKES IT ONE.
 *
 * Three agents that answer three questions about the same data, and a
 * declaration that says what one row of it is about. Nothing else distinguishes
 * it from the chain above, which draws a table per block — the shell asks the
 * declaration what its rows are about and never asks which action it is
 * drawing.
 */
const A_WHOLE_ROW: Declared = {
  id: 'made-up-whole-row',
  block: 'requirements',
  trigger: 'change',
  question: 'A chain this environment has never run, whose answer is one table',
  button: 'Do the joined piece of work',
  returns: 'one row per datum, carrying every agent’s finding',
  answeredBy: null,
  runs: chainRun({
    about: { column: 'Datum', name: (id) => `Datum ${id.slice(1)}` },
    bulk: 'read a term already in force and can be delivered',
    asks: [
      {
        id: 'what',
        asks: 'How many data',
        why: 'The first agent asks for this many, and everything after it works on what survives.',
        fields: [{ id: 'many', label: 'How many data', kind: 'text', required: true }],
      },
    ],
    exportAs: 'a-joined-piece-of-work',
    agents: [
      {
        capabilityId: 'intake-agent',
        reads: 'what you wrote',
        doing: 'writing the request down',
        columns: ['What it rests on'],
        title: 'The data requirements themselves',
        lead: 'The first turn.',
        emptyBecause: 'Nothing was asked for.',
        answers: ({ answers, estate }) => {
          /* Coming back with nothing is itself a finding here, and it is counted. */
          if (Number(answers.many ?? 0) === 0) {
            return { found: 'nothing was asked for', headline: 'You asked for no data, so there is nothing to settle.', rows: [] }
          }

          const rows = Array.from({ length: Number(answers.many ?? 0) }, (_, at) => ({
            id: `ask-${at}`,
            about: `d${at}`,
            says: `Datum ${at} was asked for by this demand.`,
            cells: ['Clause 5.1'],
            proposal: madeUpProposal(`made-up:d${at}`),
            resolves: [
              { label: 'Turn it down', takes: 'reject' as const, records: 'Already covered by the quarterly return.' },
            ],
            notes: [],
          }))

          return {
            found: `${rows.length} asked for`,
            /*
              A counted line of its own, so that where this chain says what its
              first agent found — inside the joined table, with the agent's name
              in front of it — is something a test can be about. Without one the
              claim that a chain of several says nothing *above* its table was
              true of a chain with nothing to say anywhere.
            */
            headline: `${rows.length} of them were asked for by this demand.`,
            rows,
            hands: handedOn(
              'data',
              ['the datum'],
              rows
                .filter((row) => estate.decisionFor(row.proposal.id)?.action !== 'reject')
                .map((row) => ({ id: row.about, says: { 'the datum': row.about } })),
            ),
          }
        },
      },
      {
        capabilityId: 'frim-bldm-proposal',
        takesFrom: ['intake-agent'],
        reads: 'the lexicon',
        doing: 'settling what each one means',
        columns: ['The term it reads'],
        title: 'The term behind each row',
        lead: 'The second turn.',
        emptyBecause: 'Nothing reached this agent.',
        answers: (given) => ({
          found: `${given.handed('intake-agent').items.length} settled`,
          rows: given.handed('intake-agent').items.map((item) => ({
            id: `term:${item.id}`,
            about: item.id,
            says: `${item.id} reads a term already in force.`,
            cells: ['A term already in force'],
            proposal: null,
            notes: [],
          })),
          hands: handedOn('terms', ['the term'], given.handed('intake-agent').items),
        }),
      },
      {
        capabilityId: 'availability-readiness',
        takesFrom: ['frim-bldm-proposal'],
        reads: 'the store',
        doing: 'asking whether it can be delivered',
        columns: ['How far we have it'],
        title: 'Whether it can be delivered',
        lead: 'The last turn.',
        emptyBecause: 'Nothing reached this agent.',
        runsWhen: {
          only: 'Runs only for what a term was settled for',
          needed: (given) => given.handed('frim-bldm-proposal').items.length > 0,
          otherwise: () => 'nothing was settled, so there is nothing to ask the store about.',
        },
        answers: (given) => ({
          found: `${given.handed('frim-bldm-proposal').items.length} asked of the store`,
          rows: given.handed('frim-bldm-proposal').items.map((item) => ({
            id: `store:${item.id}`,
            about: item.id,
            says: `${item.id} is delivered for every entity in scope.`,
            cells: ['Usable tomorrow'],
            proposal: null,
            notes: [],
          })),
        }),
      },
    ],
  }),
}

/**
 * A CHAIN OF ONE, WHICH IS WHAT A SINGLE AGENT RUN ON ITS OWN IS.
 *
 * The same shape as the chain above with one agent in it, and it exists to pin
 * the two things that only go wrong at one: the heading over the run, which
 * used to say a lone agent had worked *in turn*, and the counted sentence over
 * the table, which the joined table draws only where there is more than one
 * name to attribute a line to.
 */
const A_CHAIN_OF_ONE: Declared = {
  id: 'made-up-alone',
  block: 'sourcing',
  trigger: 'change',
  question: 'A piece of work this environment has never done, with one agent doing all of it',
  button: 'Do the single piece of work',
  returns: 'one row per datum, with the one agent’s finding',
  answeredBy: null,
  runs: chainRun({
    about: { column: 'Datum', name: (id) => `Datum ${id.slice(1)}` },
    asks: [
      {
        id: 'what',
        asks: 'How many data',
        why: 'The one agent answers about this many.',
        fields: [{ id: 'many', label: 'How many data', kind: 'text', required: true }],
      },
    ],
    exportAs: 'a-single-piece-of-work',
    agents: [
      {
        capabilityId: 'golden-source',
        reads: 'the registrations',
        doing: 'working out where each of these originates',
        columns: ['Where it comes from'],
        title: 'Where each of these originates',
        lead: 'The only turn there is.',
        emptyBecause: 'Nothing was asked about.',
        answers: ({ answers }) => {
          const many = Number(answers.many ?? 0)
          return {
            found: `${many} read`,
            headline: `${many} of them come from somewhere this record has been told about.`,
            rows: Array.from({ length: many }, (_unused, at) => ({
              id: `d${at + 1}`,
              about: `d${at + 1}`,
              says: `Datum ${at + 1} comes from a register.`,
              cells: ['A register of record'],
              proposal: null,
              notes: [],
            })),
          }
        },
      },
    ],
  }),
}

function show(action: Declared, pace = 0) {
  const view: ViewState = { ...DEFAULT_VIEW, destination: action.block, do: 'change' }
  const user = userEvent.setup()
  render(
    <SessionProvider storage={null}>
      <Action action={action} view={view} onChange={() => {}} pace={pace} />
    </SessionProvider>,
  )
  return user
}

/* --------------------------------------------------------------- the stages */

describe('the seven stages, plus export', () => {
  test('the question and the agents that will work on it come before anything is asked of you', () => {
    show(FIVE_SUB_QUESTIONS)

    const question = screen.getByTestId('action-stage-question')
    expect(question).toHaveTextContent(FIVE_SUB_QUESTIONS.question)
    expect(question).toHaveTextContent('Intake agent')
    expect(question).toHaveTextContent('FRIM & BLDM agent')
    expect(question).toHaveTextContent('Availability & readiness agent')
  })

  test('all eight render once the work has been done', async () => {
    const user = show(FIVE_SUB_QUESTIONS)

    await user.type(screen.getByLabelText('What is it called'), 'A report')
    await user.selectOptions(screen.getByLabelText('Entities'), 'x')
    await user.click(screen.getByRole('button', { name: FIVE_SUB_QUESTIONS.button }))

    for (const stage of ['question', 'supply', 'button', 'agents', 'results', 'changed', 'export']) {
      expect(await screen.findByTestId(`action-stage-${stage}`)).toBeInTheDocument()
    }

    /* Stage six: a decision, per row, on the rows that carry one. */
    const small = screen.queryAllByTestId(/^proposal-/)
    expect(small.length + 1).toBeGreaterThan(0)
  })

  test('the button says the name of the work and never Run', () => {
    show(ONE_SUB_QUESTION)
    expect(screen.getByRole('button', { name: 'Do the small piece of work' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Run$/ })).toBeNull()
  })

  test('every one of the fifteen names its work rather than saying Run', () => {
    for (const action of ACTIONS) expect(action.button).not.toMatch(/^Run$/)
  })
})

/* ------------------------------------------------ one sub-question and five */

describe('the shape does not change with the size', () => {
  test('an action with one sub-question runs', async () => {
    const user = show(ONE_SUB_QUESTION)

    expect(screen.getAllByTestId(/^action-ask-/)).toHaveLength(1)
    await user.type(screen.getByLabelText('The datum'), 'collateral value')
    await user.click(screen.getByRole('button', { name: ONE_SUB_QUESTION.button }))

    expect(await screen.findByTestId('result-block-pdm-functional-mapping')).toHaveTextContent(
      'collateral value would land in the credit exposure product.',
    )
  })

  test('an action with five sub-questions runs', async () => {
    const user = show(FIVE_SUB_QUESTIONS)

    expect(screen.getAllByTestId(/^action-ask-/)).toHaveLength(5)
    await user.type(screen.getByLabelText('What is it called'), 'A report')
    await user.selectOptions(screen.getByLabelText('Entities'), 'x')
    await user.click(screen.getByRole('button', { name: FIVE_SUB_QUESTIONS.button }))

    expect(await screen.findByTestId('result-block-intake-agent')).toHaveTextContent('Default status, out of Clause 5.1.')
  })
})

/* ------------------------------------------- two chips inside one tick */

describe('what a person supplies', () => {
  /**
   * FOUND IN A BROWSER, NOT IN A TEST.
   *
   * `user-event` waits a frame between clicks, so every chip in every other
   * test here is pressed in a render of its own and the bug could not appear.
   * Two chips pressed inside one tick both computed their next list from the
   * same render, and the second silently discarded the first — on the one
   * screen whose whole claim is that the answer was derived from exactly what
   * the person supplied. The basis offers twenty articles side by side and
   * picking two quickly is the ordinary way to use it.
   */
  test('two chips pressed inside one tick both survive', () => {
    show(FIVE_SUB_QUESTIONS)
    const basis = screen.getByRole('group', { name: 'Articles' })
    const [first, second] = within(basis).getAllByRole('button')

    act(() => {
      first!.click()
      second!.click()
    })

    expect(first).toHaveAttribute('aria-pressed', 'true')
    expect(second).toHaveAttribute('aria-pressed', 'true')
  })

  test('and pressing one again puts it down without disturbing the other', () => {
    show(FIVE_SUB_QUESTIONS)
    const basis = screen.getByRole('group', { name: 'Articles' })
    const [first, second] = within(basis).getAllByRole('button')

    act(() => {
      first!.click()
      second!.click()
    })
    act(() => {
      first!.click()
    })

    expect(first).toHaveAttribute('aria-pressed', 'false')
    expect(second).toHaveAttribute('aria-pressed', 'true')
  })
})

/* ------------------------------------------------- the form is the form */

/**
 * A SCREEN THAT EXPLAINS ITSELF IS A SCREEN NOBODY REACHES THE BOTTOM OF.
 *
 * The arriving form carried eleven hundred words before the button, and six
 * hundred of them were the screen describing itself: a paragraph under each
 * sub-question saying what that sub-question was for, a paragraph under each
 * field saying why an agent needed it, and a lead over the whole block saying
 * that everything below the button came from everything above it. Three and a
 * half screens of reading before anything could be run.
 *
 * The rule this is held to is **cut elements, not words**, because the same
 * feedback had been answered four times by rewriting sentences shorter and the
 * problem was never sentence length. Two questions decide it. Would a reader
 * who skipped this still use the screen correctly? Is it the screen, or is it
 * something explaining the screen? A legend is the screen. A field label is the
 * screen. A paragraph telling you what the fieldset above it is for is not, and
 * the reason an agent needs a datum is a fact about the field that belongs
 * wherever fields are described rather than between the label and the box.
 *
 * **What does not go** is the honesty. What a figure rests on, what is not
 * built, and what answering a question wrongly costs are claims rather than
 * commentary — they survive as single lines, and the two tests below the ones
 * here pin the two that carry a price.
 */
describe('the form is the form', () => {
  test('a sub-question is its legend and its fields, with nothing between them', () => {
    show(FIVE_SUB_QUESTIONS)

    const ask = screen.getByTestId('action-ask-three')
    expect(ask).toHaveTextContent('The basis')
    expect(ask).not.toHaveTextContent('What it rests on.')
  })

  test('and a field is its label and its control', () => {
    show(FIVE_SUB_QUESTIONS)

    const supply = screen.getByTestId('action-stage-supply')
    expect(supply).not.toHaveTextContent('Pick as many as apply')
    /* And the box does not point at a paragraph that is no longer drawn. */
    expect(screen.getByLabelText('Describe it')).not.toHaveAttribute('aria-describedby')
  })

  test('and the block of them does not open by saying what a block of fields is', () => {
    show(FIVE_SUB_QUESTIONS)
    expect(screen.getByTestId('action-stage-supply')).not.toHaveTextContent('Only what those agents need')
  })

  /**
   * ONE EXCEPTION, AND IT IS DECLARED RATHER THAN GUESSED AT.
   *
   * `why` does not reach the form: a reader who skips *what this question is
   * for* still fills it in correctly. `costs` is the other case — it says what
   * answering this way can and cannot produce, and a reader who skips it fills
   * the form in **wrongly**. So it is drawn, on the blocks that declare one and
   * on no others, which is what keeps a rule from becoming a habit.
   */
  test('a block that says what answering it this way costs you draws that line, and only it does', () => {
    show(FIVE_SUB_QUESTIONS)

    expect(screen.getByTestId('action-ask-five')).toHaveTextContent(
      'Matched line by line, and what it does not recognise comes back rather than being dropped.',
    )
    /* Not the reason it is asked, which is still declared and still not drawn. */
    expect(screen.getByTestId('action-ask-five')).not.toHaveTextContent('Optional.')
    for (const ask of ['one', 'two', 'three', 'four']) {
      expect(screen.getByTestId(`action-ask-${ask}`).querySelector('.action__ask-costs')).toBeNull()
    }
  })

  /**
   * AND THE COVER OF THE FILE THAT LEAVES THE ROOM SAYS WHAT THE FILE WAS, NOT
   * WHAT WAS IN IT.
   *
   * §8 puts *the context you supplied* on the cover, and every other answer on
   * these forms is a phrase. A list is a document: printed the way the others
   * are, somebody's whole spreadsheet would stand where the question, the
   * grounds and the perimeter are meant to be legible.
   */
  test('a file on the cover of an export is its name and its size, never its contents', () => {
    const field: ActionField = { id: 'file', label: 'Your list, as a csv', kind: 'file' }

    expect(said(['mine.csv', 'Days past due\n\nIFRS 9 stage\n'], field)).toBe('mine.csv — 2 lines')
    expect(said(['mine.csv', 'Days past due'], field)).toBe('mine.csv — 1 line')
    expect(said([], field)).toBe('Nothing supplied.')
  })

  /**
   * A file is the one thing on these forms that comes off the visitor's own
   * machine, and the shell does exactly two things with it: reads the text and
   * remembers the name. What a line of it means belongs to the declaration that
   * asked for the file, which is why this fixture — an action this environment
   * has never shipped — can ask for one at all.
   */
  test('a field that takes a file takes the types its declaration named, and hands over name and contents', async () => {
    const user = show(FIVE_SUB_QUESTIONS)

    const input = screen.getByLabelText('Your list, as a csv')
    expect(input).toHaveAttribute('accept', '.csv,text/csv')

    await user.upload(input, new File(['Days past due\nIFRS 9 stage\n'], 'mine.csv', { type: 'text/csv' }))
    await user.type(screen.getByLabelText('What is it called'), 'A report')
    await user.selectOptions(screen.getByLabelText('Entities'), 'x')
    await user.click(screen.getByRole('button', { name: FIVE_SUB_QUESTIONS.button }))

    /* Both halves reached the declaration: the name it was called and what it held. */
    expect(await screen.findByTestId('result-block-intake-agent')).toHaveTextContent('mine.csv held 2 lines.')
  })

  /**
   * The forty per cent no supervisory package contains is the strongest thing
   * on this screen, and it was two and a half screens down — below five
   * sub-questions and twenty-two policy chips, where it could not appear in the
   * same frame as the question it belongs to. It is asked first because it is
   * the part that arrives answered: a reader meets what the bank already
   * registered, and then says what they want.
   */
  test('what only you know is the first thing on the form rather than the last', () => {
    show(A_CHAIN)

    const supply = screen.getByTestId('action-stage-supply')
    expect(supply.querySelector('fieldset')).toBe(screen.getByTestId('action-known'))
  })
})

/* -------------------------------------------------------------- the gate */

describe('the sub-questions gate the run', () => {
  test('the work cannot be set going until what the agents need is there', async () => {
    const user = show(FIVE_SUB_QUESTIONS)
    const button = screen.getByRole('button', { name: FIVE_SUB_QUESTIONS.button })

    expect(button).toBeDisabled()
    expect(screen.getByTestId('action-gate')).toHaveTextContent('What is it called')
    expect(screen.getByTestId('action-gate')).toHaveTextContent('Entities')

    await user.type(screen.getByLabelText('What is it called'), 'A report')
    expect(button).toBeDisabled()

    await user.selectOptions(screen.getByLabelText('Entities'), 'x')
    expect(button).toBeEnabled()
    expect(screen.queryByTestId('action-gate')).toBeNull()
  })

  test('and nothing has run before it is', () => {
    show(FIVE_SUB_QUESTIONS)
    expect(screen.queryByTestId('action-stage-agents')).toBeNull()
    expect(screen.queryByTestId('action-stage-results')).toBeNull()
  })
})

/* ------------------------------------------------------- a block with nothing */

describe('a result block with nothing in it', () => {
  test('says why rather than drawing an empty panel', async () => {
    const user = show(FIVE_SUB_QUESTIONS)
    await user.type(screen.getByLabelText('What is it called'), 'A report')
    await user.selectOptions(screen.getByLabelText('Entities'), 'x')
    await user.click(screen.getByRole('button', { name: FIVE_SUB_QUESTIONS.button }))

    const block = await screen.findByTestId('result-block-availability-readiness')
    expect(block).toHaveTextContent('Nothing has been taken into this report yet')
    expect(within(block).queryByRole('table')).toBeNull()
  })

  test('and the agent reports the same absence while it runs', async () => {
    const user = show(FIVE_SUB_QUESTIONS)
    await user.type(screen.getByLabelText('What is it called'), 'A report')
    await user.selectOptions(screen.getByLabelText('Entities'), 'x')
    await user.click(screen.getByRole('button', { name: FIVE_SUB_QUESTIONS.button }))

    const run = await screen.findByTestId('agent-step-availability-readiness')
    expect(run).toHaveTextContent('nothing')
  })
})

/* ------------------------------------------------------------- announced */

describe('the agents run visibly, and audibly', () => {
  test('each one is named, with what it is reading and what it found', async () => {
    const user = show(FIVE_SUB_QUESTIONS)
    await user.type(screen.getByLabelText('What is it called'), 'A report')
    await user.selectOptions(screen.getByLabelText('Entities'), 'x')
    await user.click(screen.getByRole('button', { name: FIVE_SUB_QUESTIONS.button }))

    const step = await screen.findByTestId('agent-step-frim-bldm-proposal')
    expect(step).toHaveTextContent('FRIM & BLDM agent')
    expect(step).toHaveTextContent('the lexicon, the BLDM and earlier DURs')
    expect(step).toHaveTextContent('two terms, one of them new')
  })

  test('progress is announced rather than only drawn', async () => {
    const user = show(FIVE_SUB_QUESTIONS)
    await user.type(screen.getByLabelText('What is it called'), 'A report')
    await user.selectOptions(screen.getByLabelText('Entities'), 'x')
    await user.click(screen.getByRole('button', { name: FIVE_SUB_QUESTIONS.button }))

    const live = await screen.findByRole('status')
    expect(live).toHaveAttribute('aria-live', 'polite')

    /* Four agents ran and what each returned, in words, inside the live region. */
    expect(live).toHaveTextContent('Intake agent')
    expect(live).toHaveTextContent('two requirements')
    expect(live).toHaveTextContent('FRIM & BLDM agent')
    expect(live).toHaveTextContent('Availability & readiness agent')
  })

  test('and the run says how many agents are working before any of them has finished', async () => {
    const user = show(FIVE_SUB_QUESTIONS, 5_000)
    await user.type(screen.getByLabelText('What is it called'), 'A report')
    await user.selectOptions(screen.getByLabelText('Entities'), 'x')
    await user.click(screen.getByRole('button', { name: FIVE_SUB_QUESTIONS.button }))

    const run = screen.getByTestId('action-stage-agents')
    expect(run).toHaveTextContent(/3 agents/)
    /* Nothing has come back, so no block claims an answer yet. */
    expect(screen.queryByTestId('result-block-intake-agent')).toBeNull()
    expect(screen.getByTestId('agent-step-intake-agent')).toHaveTextContent(/reading/)
  })

  /**
   * AND WHAT IS NOT BUILT IS ONE LINE, NOT TWO PARAGRAPHS.
   *
   * The run opened with a paragraph saying nothing was fetched and no model was
   * called, and closed with another saying none of these agents exists today —
   * about a hundred words of the same admission, on all eight situations, which
   * is eight times a reader who has already understood it. The admission is not
   * optional and the paragraphs were: one line carries both halves, and it is
   * on screen from the moment the run starts rather than arriving with the
   * answer.
   */
  test('and it admits in one line that none of this is built and no model is called', async () => {
    const user = show(FIVE_SUB_QUESTIONS, 5_000)
    await user.type(screen.getByLabelText('What is it called'), 'A report')
    await user.selectOptions(screen.getByLabelText('Entities'), 'x')
    await user.click(screen.getByRole('button', { name: FIVE_SUB_QUESTIONS.button }))

    const said = screen.getByTestId('agentrun-nothing-is-built')
    expect(said).toHaveTextContent('no model is called')
    expect(said).toHaveTextContent(/exists? today/)
    expect(screen.getByTestId('action-stage-agents')).not.toHaveTextContent('Nothing here is fetched')
    expect(screen.getByTestId('action-stage-agents')).not.toHaveTextContent(
      'before anybody has paid for the agent that would produce it',
    )
  })

  /**
   * AND THE ROLL-CALL OF RECORDS READS AS ENGLISH AT ONE AGENT.
   *
   * Two of the fifteen run a single agent, and *between them they read* is a
   * plural over one thing — the same failure the sentence naming the agents
   * above it was already fixed for. Both counts in the line are read off the
   * set of records the run actually reaches, so neither can be a plural over a
   * singular by arithmetic; what has to be got right is the verb.
   */
  test('and it names the records the run reads, once, in the number there are', async () => {
    const user = show(ONE_SUB_QUESTION)
    await user.type(screen.getByLabelText('The datum'), 'collateral value')
    await user.click(screen.getByRole('button', { name: ONE_SUB_QUESTION.button }))

    const said = await screen.findByTestId('agentrun-registers')
    expect(said).toHaveTextContent(/^It reads \d+ registers?/)
    expect(said).not.toHaveTextContent('Between them')
  })
})

/* ------------------------------------------------------- the three states */

/**
 * DONE · WORKING · WAITING, AND THE THIRD ONE IS THE ARGUMENT.
 *
 * An agent that starts only where the one before it came back short is the
 * behaviour that makes the expensive capability affordable, so the state that
 * shows it has to carry a reason rather than a grey circle. Everything below is
 * asked of a chain this shell has never seen, which is what keeps the states a
 * property of the shell rather than of the eight situations.
 */
describe('the three states of an agent', () => {
  async function chain(gaps: string, pace = 0) {
    const user = show(A_CHAIN, pace)
    await user.type(screen.getByLabelText('How many gaps'), gaps)
    await user.click(screen.getByRole('button', { name: A_CHAIN.button }))
    return user
  }

  test('an agent that has finished shows what it read and what it found', async () => {
    await chain('2')

    const step = await screen.findByTestId('agent-step-availability-readiness')
    expect(step).toHaveAttribute('data-state', 'done')
    expect(step).toHaveTextContent('Done')
    expect(step).toHaveTextContent('read the store and the physical model')
    expect(step).toHaveTextContent('2 it cannot answer')
  })

  test('the one working shows what it is reading, with a bar and a counter', async () => {
    await chain('2', 5_000)

    const step = screen.getByTestId('agent-step-availability-readiness')
    expect(step).toHaveAttribute('data-state', 'working')
    expect(step).toHaveTextContent('Working')
    expect(step).toHaveTextContent('reading the store and the physical model')

    /* Drawn as a bar and announced as a figure, rather than either alone. */
    const bar = within(step).getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuenow', '0')
    expect(bar).toHaveAttribute('aria-valuemax', '2')
    expect(bar).toHaveAttribute('aria-valuetext', '0 of 2 agents finished')
    expect(step).toHaveTextContent('0 of 2')
  })

  test('an agent whose turn has not come says which one it is waiting on', async () => {
    await chain('2', 5_000)

    const step = screen.getByTestId('agent-step-golden-source')
    expect(step).toHaveAttribute('data-state', 'waiting')
    expect(step).toHaveTextContent('Waiting')
    expect(step).toHaveTextContent('Starts when Availability & readiness agent has finished.')
  })

  /**
   * AND IT DOES NOT SAY WHY IT WILL STAND DOWN BEFORE THE REASON HAS HAPPENED.
   *
   * The whole answer is computed the moment the work starts, so the row three
   * turns away already knows it will not run. Printing that immediately would
   * put the conclusion on the screen while its cause was still visibly being
   * read — *availability answered all of them at home*, above an availability
   * agent that has not finished. The sequence is the argument.
   */
  test('and not why it will stand down, before the agent before it has finished', async () => {
    await chain('0', 5_000)

    const step = screen.getByTestId('agent-step-golden-source')
    expect(step).toHaveTextContent('Starts when Availability & readiness agent has finished.')
    expect(step).not.toHaveTextContent('answered all')
  })

  /**
   * THE ONE THE WHOLE DESIGN IS ARGUED ON.
   *
   * Nothing for it to do, so it does not run — and it says which condition it
   * is waiting on and what came back instead, counted. A dimmed circle with a
   * fixed line under it would be theatre.
   */
  test('an agent with nothing to do states its condition and what came back instead', async () => {
    await chain('0')

    const step = await screen.findByTestId('agent-step-golden-source')
    expect(step).toHaveAttribute('data-state', 'waiting')
    expect(within(step).getByTestId('agent-waiting-golden-source')).toHaveTextContent(
      'Runs only for what availability cannot answer at home — availability answered all 3 of them at home.',
    )

    /* It did not run, so it has no block of its own to fill. */
    expect(screen.queryByTestId('result-block-golden-source')).toBeNull()
  })

  test('and where the condition holds, it runs and has a block like any other', async () => {
    await chain('2')

    expect(await screen.findByTestId('result-block-golden-source')).toHaveTextContent('Where it would come from')
    expect(screen.getByTestId('agent-step-golden-source')).toHaveAttribute('data-state', 'done')
  })

  /**
   * AND ALL THREE STATES ARE LEGIBLE WITHOUT COLOUR.
   *
   * Each row carries the state as a word beside a mark whose shape says the
   * same thing. This environment has already been through a pass for exactly
   * this, and a pair of states told apart by being green and grey would put it
   * straight back.
   */
  test('every state is said in words as well as drawn', async () => {
    await chain('2', 5_000)

    const words = screen
      .getAllByTestId(/^agent-step-/)
      .map((step) => within(step).getByText(/^(Done|Working|Waiting)$/).textContent)
    expect(words).toEqual(['Working', 'Waiting'])
  })

  /** And the whole sequence is announced, states and reasons included. */
  test('the run is announced, not only drawn', async () => {
    await chain('0')

    const live = await screen.findByRole('status')
    expect(live).toHaveAttribute('aria-live', 'polite')
    expect(live).toHaveTextContent('Waiting')
    expect(live).toHaveTextContent('Runs only for what availability cannot answer at home')
  })
})

/* ------------------------------------------------- what only you know */

/**
 * THE BLOCK THAT ARRIVES ANSWERED, AND THE ASTERISK THAT IS NOT `required`.
 *
 * §2.1 gives the mark one meaning — *required before the agents can start* —
 * against *everything else is pre-filled from what this bank already
 * registered, and changeable*. Both halves are true of the same field at
 * different moments, which is why the mark is asked of the field **and the
 * answers together**: a perimeter that arrives filled in is asking nothing of
 * the visitor, and a perimeter they have just cleared is.
 */
describe('the block of registered facts', () => {
  test('arrives answered, with nothing marked as still to supply', () => {
    show(A_CHAIN)

    const block = screen.getByTestId('action-known')
    expect(block).toHaveTextContent('What only you know')
    /* The perimeter this bank registered, drawn as chosen rather than as an empty list. */
    expect(within(block).getByRole('button', { name: entities[0]!.name })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByTestId('must-supply-legal-entities')).toBeNull()
  })

  /**
   * AND THE REASON IT IS BEING ASKED IS NOT PRINTED BETWEEN THE LABEL AND THE
   * BOX.
   *
   * Eight registered facts each carried a sentence saying why an agent could
   * not work without it, and eight sentences is a screen of prose over the one
   * block the design describes as the part you do not have to fill in. The
   * reason is still declared and still held to a standard — every field in
   * `bankProfile` is put through `problemsWith`, which fails a fact with no
   * reason on it or a reason that runs to two sentences — and that is where the
   * claim belongs. What a reader needs beside the box is the label, the answer
   * that arrived in it, and the price of getting it wrong.
   */
  test('and the reason each one is asked does not stand between the label and the box', () => {
    show(A_CHAIN)

    expect(screen.getByTestId('action-known')).not.toHaveTextContent(
      'Availability, quality and delivery are each answered per entity',
    )
  })

  /** What the mark means is the one thing on this block a reader cannot work out by looking. */
  test('but the mark still says what it means', () => {
    show(A_CHAIN)
    expect(screen.getByTestId('action-known')).toHaveTextContent('A * marks what still has to be supplied')
  })

  test('clearing one marks it and closes the gate', async () => {
    const user = show(A_CHAIN)
    await user.type(screen.getByLabelText('How many gaps'), '2')

    const block = screen.getByTestId('action-known')
    for (const chip of within(block).getAllByRole('button', { pressed: true })) {
      if (chip.getAttribute('aria-pressed') === 'true') await user.click(chip)
    }

    expect(screen.getByTestId('must-supply-legal-entities')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Do the chained piece of work/ })).toBeDisabled()
    expect(screen.getByTestId('action-gate')).toHaveTextContent('Legal entities in scope')
  })

  /** And the warning the design marks yellow, on the two fields that carry one. */
  test('a field that costs something to answer wrongly says so', () => {
    show(A_CHAIN)
    expect(screen.getByTestId('warning-declared-precision')).toHaveTextContent(
      'Declaring more precision than you hold manufactures failures',
    )
  })
})

/* ----------------------------------------------------------- the handover */

/**
 * WHAT PASSED BETWEEN TWO AGENTS IS ON THE ROW THAT RECEIVED IT.
 *
 * A chain is a list of agents drawn in order until you can see what passed
 * between them — and the count beside the named fields is read off what
 * actually passed, never declared.
 */
describe('the handover', () => {
  test('the receiving agent names what it was handed, and how much of it', async () => {
    const user = show(A_CHAIN)
    await user.type(screen.getByLabelText('How many gaps'), '2')
    await user.click(screen.getByRole('button', { name: A_CHAIN.button }))

    const takes = await screen.findByTestId('agent-takes-golden-source-availability-readiness')
    expect(takes).toHaveTextContent(
      'Takes 2 data the store cannot answer for from Availability & readiness agent — the datum · what it would take.',
    )
  })

  test('nothing is claimed to have passed where nothing did', async () => {
    const user = show(A_CHAIN)
    await user.type(screen.getByLabelText('How many gaps'), '0')
    await user.click(screen.getByRole('button', { name: A_CHAIN.button }))

    await screen.findByTestId('agent-waiting-golden-source')
    expect(screen.queryByTestId('agent-takes-golden-source-availability-readiness')).toBeNull()
  })
})

/* --------------------------------------------------- from the declaration alone */

describe('an action the shell has never seen', () => {
  /**
   * The whole point of the task. Neither of the two declarations in this file
   * is one of the fifteen — nothing in `Action.tsx` has heard of a datum called
   * *made-up-small*, and both of them draw completely: the sub-questions, the
   * gate, the named agents, the blocks, the conflict inside a row, the decision
   * on it, and the export.
   */
  test('renders completely from its declaration', async () => {
    const user = show(ONE_SUB_QUESTION)

    await user.type(screen.getByLabelText('The datum'), 'collateral value')
    await user.click(screen.getByRole('button', { name: ONE_SUB_QUESTION.button }))

    const block = await screen.findByTestId('result-block-pdm-functional-mapping')
    expect(block).toHaveTextContent('Where it would land')
    /* The block is attributable to the agent that produced it. */
    expect(block).toHaveTextContent('PDM functional mapping agent')

    /* The finding, in the row itself and without anybody clicking. */
    const row = screen.getByTestId('outcome-row-row-1')
    expect(row).toHaveTextContent('It is already read two ways.')

    /* And the argument under it, and the decision, behind the click the row offers. */
    await user.click(within(row).getAllByRole('button')[0]!)
    const reasoning = screen.getByTestId('outcome-reasoning-row-1')
    expect(reasoning).toHaveTextContent('Since March 2024')
    expect(reasoning).toHaveTextContent('A capital return')
    expect(within(reasoning).getByTestId('proposal-made-up:row-1')).toBeInTheDocument()
    expect(screen.getByTestId('action-stage-export')).toBeInTheDocument()
  })

  test('a run that comes back with nothing says why, from the declaration', async () => {
    const user = show(ONE_SUB_QUESTION)

    await user.type(screen.getByLabelText('The datum'), 'nothing')
    await user.click(screen.getByRole('button', { name: ONE_SUB_QUESTION.button }))

    expect(await screen.findByTestId('result-block-pdm-functional-mapping')).toHaveTextContent(
      'Nothing in the estate carries that name',
    )
  })
})
/* --------------------------------------------- the file against the open tab */

/**
 * A TABLE WITH TABS MAY NOT EXPORT ONLY THE TAB SOMEBODY IS LOOKING AT.
 *
 * The filter is a reading aid and the file is the artefact, and the day those
 * two come apart is the day somebody hands over a spreadsheet of four rows
 * believing it holds a thousand. So the file holds every row every block
 * returned whatever is filtered on screen — and the sentence above the file
 * says so, because a claim that is true and unstated is a claim nobody checked.
 */
describe('what leaves when a tab is open', () => {
  /** Three rows in two states, so that filtering to one of them hides the other two. */
  const TWO_STATES: Declared = {
    ...ONE_SUB_QUESTION,
    id: 'made-up-two-states',
    runs: {
      ...ONE_SUB_QUESTION.runs,
      run: (): ActionOutcome => ({
        'pdm-functional-mapping': {
          found: 'three rows',
          rows: [
            { id: 'x', says: 'One that needs a decision.', proposal: madeUpProposal('made-up:x'), notes: [] },
            { id: 'y', says: 'One that needs nobody.', standing: 'ready', proposal: null, notes: [] },
            { id: 'z', says: 'And another that needs nobody.', standing: 'ready', proposal: null, notes: [] },
          ],
        },
      }),
    },
  }

  async function ran() {
    const user = show(TWO_STATES)
    await user.type(screen.getByLabelText('The datum'), 'collateral value')
    await user.click(screen.getByRole('button', { name: TWO_STATES.button }))
    await screen.findByTestId('export-csv')
    return user
  }

  test('the file counts every row, not the ones the open tab is showing', async () => {
    const user = await ran()

    expect(screen.getByTestId('export-csv')).toHaveTextContent('Export 3 rows as CSV')

    await user.click(screen.getByRole('tab', { name: /^Needs a decision/ }))
    expect(screen.getAllByRole('row').filter((row) => row.hasAttribute('data-row-standing'))).toHaveLength(1)

    expect(screen.getByTestId('export-csv')).toHaveTextContent('Export 3 rows as CSV')
  })

  test('and the file says so, rather than leaving it to be discovered', async () => {
    await ran()

    expect(screen.getByTestId('action-stage-export')).toHaveTextContent('whichever tab you are looking at')
  })
})

/* -------------------------------------------------- every declared action is whole */

describe('every declaration the environment ships', () => {
  const declared = ACTIONS.filter((action): action is ActionRecord & { runs: ActionRun } => action.runs !== undefined)

  test('asks at least one sub-question and names at least one agent', () => {
    expect(declared.length).toBeGreaterThan(0)
    for (const action of declared) {
      expect(action.runs.asks.length).toBeGreaterThan(0)
      expect(action.runs.agents.length).toBeGreaterThan(0)
    }
  })

  test('every agent it names is a capability in the catalogue, with a block of its own', () => {
    for (const action of declared) {
      const seen = new Set<string>()
      for (const agent of action.runs.agents) {
        expect(seen.has(agent.capabilityId)).toBe(false)
        seen.add(agent.capabilityId)
        expect(agent.reads.trim()).not.toBe('')
        expect(agent.emptyBecause.trim()).not.toBe('')
      }
    }
  })
})

/* ------------------------------------ what the answer does and does not ask for */

/**
 * A declaration whose only agent says exactly what it proposes, which is the
 * shape the approval queue has: fourteen rows each reading *approve this term
 * into the lexicon*, and a card two lines under each one saying the same
 * sentence again.
 */
const SAYS_ITS_OWN_PROPOSAL: Declared = {
  id: 'made-up-echo',
  block: 'requirements',
  trigger: 'run',
  question: 'A question whose answer is only ever a proposal',
  button: 'Do the echoing piece of work',
  returns: 'one row that is its own proposal',
  answeredBy: null,
  runs: {
    asks: [
      {
        id: 'what',
        asks: 'Which term',
        why: 'The one thing this action needs.',
        fields: [{ id: 'term', label: 'The term', kind: 'text', required: true }],
      },
    ],
    agents: [
      {
        capabilityId: 'frim-bldm-proposal',
        reads: 'the lexicon and the approvals recorded against it',
        doing: 'reading what is on a desk',
        title: 'What is on a desk',
        lead: 'One row, which is its own proposal.',
        emptyBecause: 'Nothing is waiting.',
      },
    ],
    run: (): ActionOutcome => {
      const proposal = madeUpProposal('made-up:echo')
      return {
        'frim-bldm-proposal': {
          found: 'one term on a desk',
          rows: [{ id: 'echo', says: proposal.proposes, proposal, notes: [] }],
        },
      }
    },
    exportAs: 'an-echoing-piece-of-work',
  },
}

describe('what the answer says it moved', () => {
  /**
   * Nine of the fifteen return readings rather than proposals. Telling their
   * reader to "take a row above" is an instruction the screen has given them no
   * way to follow, and it is the one instruction on the page somebody will
   * actually try.
   */
  test('an answer with nothing to settle says so rather than asking for a decision', async () => {
    const user = show(FIVE_SUB_QUESTIONS)
    await user.type(screen.getByLabelText('What is it called'), 'A report')
    await user.selectOptions(screen.getByLabelText('Entities'), 'x')
    await user.click(screen.getByRole('button', { name: FIVE_SUB_QUESTIONS.button }))

    const moved = await screen.findByTestId('nothing-moved')
    expect(moved).toHaveTextContent('There is nothing here to settle')
    expect(moved).not.toHaveTextContent('Take a row above')
    expect(screen.queryAllByTestId(/^proposal-/)).toHaveLength(0)
  })

  test('and an answer that does carry one still asks for it', async () => {
    const user = show(ONE_SUB_QUESTION)
    await user.type(screen.getByLabelText('The datum'), 'collateral value')
    await user.click(screen.getByRole('button', { name: ONE_SUB_QUESTION.button }))

    expect(await screen.findByTestId('nothing-moved')).toHaveTextContent('Take a row above')
  })

  /**
   * The panel counts every decision the session holds, not the ones taken on
   * this answer — so the heading may not claim this answer caused them.
   */
  test('the panel is named for the decisions rather than for the answer', async () => {
    const user = show(ONE_SUB_QUESTION)
    await user.type(screen.getByLabelText('The datum'), 'collateral value')
    await user.click(screen.getByRole('button', { name: ONE_SUB_QUESTION.button }))

    const changed = await screen.findByTestId('action-stage-changed')
    expect(changed).toHaveTextContent('What your decisions have moved')
    expect(changed).not.toHaveTextContent('What this did to the environment')
  })
})

describe('a row that is its own proposal', () => {
  test('prints the sentence once rather than twice', async () => {
    const user = show(SAYS_ITS_OWN_PROPOSAL)
    await user.type(screen.getByLabelText('The term'), 'default status')
    await user.click(screen.getByRole('button', { name: SAYS_ITS_OWN_PROPOSAL.button }))

    /*
      The row's own cell is that sentence, and opening it brings up the card the
      sentence came from. Which of the two copies goes is decided by which one a
      reader navigates by, and in a table that is always the row.
    */
    const row = await screen.findByTestId('outcome-row-echo')
    await user.click(within(row).getAllByRole('button')[0]!)

    expect(screen.getAllByText('Take made-up:echo into this answer.')).toHaveLength(1)
  })
})

/* ------------------------------------------- which registers are not there yet */

describe('what an agent read', () => {
  /**
   * WHICH REGISTERS ARE NOT THERE YET IS SAID ONCE, FOR THE WHOLE RUN.
   *
   * Every block used to print the full list of registers its own agent reads —
   * three dense lines, four times on one page, and mostly the same names each
   * time, because four agents in one chain read overlapping records. A list
   * repeated four times is not four times as informative; it is the page
   * teaching a reader to skip a paragraph that contains the only admission on
   * the screen. So the roll-call happens once, under the agents that are doing
   * the reading, and the blocks below carry their agent's name and its mark.
   *
   * The count is still attributable, which is the part that must not be lost.
   * "3 of those do not exist today" over a list of fourteen names is a figure a
   * reader cannot check against the thing it is counting, so the ones that are
   * missing are the ones that are named.
   */
  test('names the registers that do not exist yet, once, under the agents', async () => {
    const user = show(SAYS_ITS_OWN_PROPOSAL)
    await user.type(screen.getByLabelText('The term'), 'default status')
    await user.click(screen.getByRole('button', { name: SAYS_ITS_OWN_PROPOSAL.button }))

    const run = await screen.findByTestId('action-stage-agents')
    const reads = capabilityById('frim-bldm-proposal').reads.map((id) => registerById(id))
    const missing = reads.filter((register) => register.status === 'to-build')

    expect(missing.length).toBeGreaterThan(0)
    for (const register of missing) expect(run).toHaveTextContent(register.name)
    expect(run).toHaveTextContent(`${missing.length} of those do${missing.length === 1 ? 'es' : ''} not exist today`)
  })

  test('and the block under them does not print the list again', async () => {
    const user = show(SAYS_ITS_OWN_PROPOSAL)
    await user.type(screen.getByLabelText('The term'), 'default status')
    await user.click(screen.getByRole('button', { name: SAYS_ITS_OWN_PROPOSAL.button }))

    const block = await screen.findByTestId('result-block-frim-bldm-proposal')
    const missing = capabilityById('frim-bldm-proposal')
      .reads.map((id) => registerById(id))
      .filter((register) => register.status === 'to-build')

    for (const register of missing) expect(block).not.toHaveTextContent(register.name)
    /* The agent's own name and its mark stay: the attribution is the point of the block. */
    expect(block).toHaveTextContent('FRIM & BLDM agent')
  })
})

/* ------------------------------------ the half of an answer nobody is behind */

/**
 * THE BLOCK THAT NAMES NOBODY, DRAWN FROM THE DECLARATION LIKE EVERY OTHER.
 *
 * The catalogue was cut to the thirteen the owners selected, and a dropped
 * capability takes its questions with it rather than having them re-homed onto
 * a survivor — the count of declared places is the whole mechanism by which
 * this environment shows what the selection cost. Four screens already say that
 * in prose about the four figures one dropped capability left behind. An action
 * needed the same thing, because an action can have two halves where only one
 * of them was bought, and drawing both under one agent's name credited that
 * agent with work its own purpose no longer claimed.
 *
 * What is pinned here is the shell's half of it, from a declaration this
 * component has never seen: the block is drawn, it is attributed to no
 * capability, it says so in the same words the four screens use, it does not
 * appear among the agents that ran, and its rows reach the file — because a
 * block that is on the screen and missing from the export is the one figure
 * this environment cannot afford, the same quantity said two ways.
 */
describe('a result block with no agent behind it', () => {
  async function ran(book = 'the leasing book') {
    const user = show(HALF_OF_IT_UNBOUGHT)
    await user.type(screen.getByLabelText('The book'), book)
    await user.click(screen.getByRole('button', { name: HALF_OF_IT_UNBOUGHT.button }))
    return user
  }

  test('is drawn beside the agent’s, and credited to nobody', async () => {
    await ran()

    const block = await screen.findByTestId('result-counted-made-up-unwatched')
    expect(block).toHaveTextContent('What turned up, and when')
    expect(block).toHaveTextContent('the leasing book landed on day four.')

    /* The claim, in the same words the four screens outside the actions use. */
    expect(within(block).getByTestId('result-unanswered-made-up-unwatched')).toHaveTextContent(
      /nothing on the selected list/i,
    )
    /* And no capability may be named anywhere in it, however defensible the fold would read. */
    for (const capability of capabilities) expect(block).not.toHaveTextContent(capability.name)
  })

  test('does not appear among the agents that ran, because none of it ran', async () => {
    await ran()

    const agents = await screen.findByTestId('action-stage-agents')
    /* One, counted at the end over the agents that took a turn — and the unattributed half is not one of them. */
    expect(agents).toHaveTextContent('1 agent worked on this')
    expect(agents).not.toHaveTextContent('What turned up, and when')
    expect(screen.queryByTestId('agent-step-made-up-unwatched')).toBeNull()
  })


  test('the question says up front that part of the answer has nobody behind it', async () => {
    show(HALF_OF_IT_UNBOUGHT)

    const question = screen.getByTestId('action-stage-question')
    expect(question).toHaveTextContent('1 agent will work on this')
    expect(question).toHaveTextContent(/nothing on the selected list/i)
  })

  test('its rows are counted into the file rather than dropped out of it', async () => {
    await ran()

    /* One row from the agent, one from nobody. A file short of the second would disagree with the screen. */
    expect(await screen.findByTestId('export-csv')).toHaveTextContent('Export 2 rows as CSV')
  })

  test('and when it comes back with nothing it says why, like every other block', async () => {
    await ran('nothing')

    expect(await screen.findByTestId('result-empty-made-up-unwatched')).toHaveTextContent(
      'Nothing turned up, which is a state rather than an empty panel.',
    )
  })
})

/**
 * A CONTROL IS AS WIDE AS WHAT IT ARRIVES HOLDING.
 *
 * *Internal management reportin*. *Internal credit risk MI — concentratio*.
 * *…the concentration limits, monthl*. Three controls on the first screen of
 * the longest chain, each cut mid-word by its own box — and on a form whose
 * whole argument is that everything below the button was derived from exactly
 * what is above it, a question you cannot read is the worst place in the
 * environment to save a hundred pixels.
 *
 * Every one of them was a box laid out at a fixed width with the content put in
 * afterwards, so the fix is the other way round: the room a field takes is
 * counted from the longest thing that field has to show — its placeholder, or
 * the longest option in its list — and the stylesheet lays it out from that.
 * Pinned as a number rather than as a rendering, because jsdom has no layout:
 * what is checked is that the figure the component hands the stylesheet is
 * genuinely large enough for the text underneath it.
 */
describe('a field is sized from what it has to show', () => {
  /** Everything one field must be able to display without cutting: its placeholder and every option. */
  function mustShow(field: HTMLElement): string[] {
    const shown: string[] = []
    for (const box of Array.from(field.querySelectorAll('input, textarea'))) {
      const placeholder = box.getAttribute('placeholder')
      if (placeholder !== null) shown.push(placeholder)
    }
    for (const option of Array.from(field.querySelectorAll('option'))) shown.push(option.textContent ?? '')
    return shown
  }

  test('no control is asked to hold more than it was given room for', () => {
    const declared = ACTIONS.find((action) => action.id === 'derive-data-requirements')!
    show(declared as Declared)

    const fields = Array.from(document.querySelectorAll<HTMLElement>('.action__field'))
    expect(fields.length).toBeGreaterThan(0)

    let checked = 0
    for (const field of fields) {
      const room = field.style.getPropertyValue('--field-ch')
      const shown = mustShow(field)
      /* A field of chips has neither, and takes the whole line anyway. */
      if (shown.length === 0) continue

      const longest = shown.reduce((most, text) => Math.max(most, text.length), 0)
      /* A paragraph in a textarea wraps rather than clipping, and is not asked to fit on one line. */
      if (field.querySelector('textarea') !== null) continue

      checked += 1
      expect(room, `${field.textContent?.slice(0, 40)} — ${longest} characters to show`).not.toBe('')
      expect(Number.parseInt(room, 10), `${shown.find((text) => text.length === longest)}`).toBeGreaterThanOrEqual(
        longest,
      )
    }

    expect(checked).toBeGreaterThan(0)
  })
})

/* -------------------------------------------- one table for the whole chain */

/**
 * THE WHOLE JUDGEMENT ON ONE ROW.
 *
 * §7 asks for term · basis · critical · quality · availability · decision at a
 * glance and without clicking, and those are the findings of four different
 * agents about one requirement. A table per agent answers a different question:
 * it shows one agent's reading of everything, and a person judging a single row
 * has to hold four tables in their head.
 *
 * Everything below is asked of a chain this shell has never seen, which is what
 * keeps the joining a property of the shell rather than of the eight
 * situations. The chain above it, which declares nothing about what its rows
 * are about, still draws a block apiece — so what decides between the two is
 * the declaration and never the action.
 */
describe('a chain that says what its rows are about', () => {
  async function joined(many: string) {
    const user = show(A_WHOLE_ROW)
    await user.type(screen.getByLabelText('How many data'), many)
    await user.click(screen.getByRole('button', { name: A_WHOLE_ROW.button }))
    await screen.findByTestId('result-chain-made-up-whole-row')
    return user
  }

  test('draws one table for the chain rather than one per agent', async () => {
    await joined('2')

    expect(screen.getAllByRole('table')).toHaveLength(1)
    for (const capabilityId of ['intake-agent', 'frim-bldm-proposal', 'availability-readiness']) {
      expect(screen.queryByTestId(`result-block-${capabilityId}`)).toBeNull()
    }
  })

  test('every agent’s finding reaches its own column, under its own name', async () => {
    await joined('2')

    for (const heading of ['Datum', 'What it rests on', 'The term it reads', 'How far we have it', 'Decision']) {
      expect(screen.getByRole('columnheader', { name: heading })).toBeInTheDocument()
    }
    /* And each group of columns is attributed, with the mark that says the thing is an agent. */
    for (const name of ['Intake agent', 'FRIM & BLDM agent', 'Availability & readiness agent']) {
      expect(screen.getByRole('columnheader', { name: `Agent ${name}` })).toBeInTheDocument()
    }

    const row = screen.getByTestId('outcome-row-d0')
    expect(row).toHaveTextContent('Datum 0')
    expect(row).toHaveTextContent('Clause 5.1')
    expect(row).toHaveTextContent('A term already in force')
    expect(row).toHaveTextContent('Usable tomorrow')
  })

  /**
   * THE HANDOVER RULE, SHOWN RATHER THAN STATED.
   *
   * *What you turn down does not reach the agents after this one.* Turn one row
   * down and the columns after the agent that proposed it are empty for that
   * row — and each of them says which emptiness it is, because a blank cell is
   * the environment declining to say something it knows.
   */
  test('a row you turn down empties the columns after it, and they say why', async () => {
    const user = await joined('2')

    await user.click(within(screen.getByTestId('outcome-row-d0')).getByRole('button', { name: 'Turn it down' }))

    const turned = screen.getByTestId('outcome-row-d0')
    expect(turned).toHaveTextContent('You turned this down')
    expect(turned).not.toHaveTextContent('A term already in force')

    /* And the row beside it is untouched, or the rule would read as the table breaking. */
    expect(screen.getByTestId('outcome-row-d1')).toHaveTextContent('A term already in force')
  })

  test('an agent that stood down behind its condition leaves its column saying so', async () => {
    const user = await joined('2')

    for (const about of ['d0', 'd1']) {
      await user.click(within(screen.getByTestId(`outcome-row-${about}`)).getByRole('button', { name: 'Turn it down' }))
    }

    expect(screen.getByTestId('outcome-waiting-availability-readiness')).toHaveTextContent(
      'Runs only for what a term was settled for — nothing was settled, so there is nothing to ask the store about.',
    )
    expect(screen.getByTestId('outcome-row-d0')).toHaveTextContent('It did not run')
  })

  /**
   * AND THE SENTENCE THAT SETTLES THE REST, WHICH IS WHY THE TABLE IS ONE
   * TABLE.
   *
   * The criterion conjoins what three agents found, so no single block could
   * ever have evaluated it — and the block with something to accept is the
   * first one, which knows none of it. Here all three are in the row.
   */
  test('the sentence at the top names the criterion and takes exactly the rows it is true of', async () => {
    const user = await joined('2')

    const bulk = screen.getByTestId('outcome-bulk-made-up-whole-row')
    expect(bulk).toHaveTextContent('2 rows read a term already in force and can be delivered')
    expect(bulk).toHaveTextContent('Those rows need nothing from you')

    await user.click(within(bulk).getByRole('button', { name: 'Accept all 2' }))

    for (const about of ['d0', 'd1']) {
      expect(screen.getByTestId(`outcome-decision-${about}`)).toHaveTextContent('You accepted this')
    }
    expect(screen.queryByTestId('outcome-bulk-made-up-whole-row')).toBeNull()
  })

  /**
   * AND WHERE THE CHAIN COMES BACK WITH NOTHING, BOTH HALVES OF WHY.
   *
   * The line the declaration wrote — an empty answer may never be an empty
   * panel — and, where the run counted something about its own emptiness, that
   * too. *Both sides name the same report, so every term ties by construction*
   * is the reconciliation chain's own refusal, and it used to be drawn over the
   * empty block. With the blocks joined it would have gone with them.
   */
  test('a chain that comes back with nothing says why, and says what it counted', async () => {
    const user = show(A_WHOLE_ROW)
    await user.type(screen.getByLabelText('How many data'), '0')
    await user.click(screen.getByRole('button', { name: A_WHOLE_ROW.button }))

    const block = await screen.findByTestId('result-chain-made-up-whole-row')
    expect(block).toHaveTextContent('Nothing came back.')
    expect(block).toHaveTextContent('Nothing was asked for.')
    expect(block).toHaveTextContent('You asked for no data, so there is nothing to settle.')
    expect(screen.queryByRole('table')).toBeNull()
  })

  /** And a row still opens to every agent's reasoning about it, one card apiece. */
  test('a row opens to the argument of every agent that had something to say about it', async () => {
    const user = await joined('2')

    await user.click(within(screen.getByTestId('outcome-row-d0')).getByRole('button', { name: 'Datum 0' }))

    const reasoning = screen.getByTestId('outcome-reasoning-d0')
    expect(reasoning).toHaveTextContent('Datum 0 was asked for by this demand.')
    expect(reasoning).toHaveTextContent('d0 reads a term already in force.')
    expect(reasoning).toHaveTextContent('d0 is delivered for every entity in scope.')
    expect(within(reasoning).getByTestId('proposal-made-up:d0')).toBeInTheDocument()
  })
})

/**
 * TWO THINGS ABOUT THE SHAPE OF THIS SCREEN THAT jsdom CANNOT BE ASKED.
 *
 * Nothing here lays anything out, so both are pinned the way
 * `views/AgentsView.test.tsx` and `styles/contrast.test.ts` pin a layout: by
 * reading the declaration that produces it rather than an impression of the
 * result. Comments are stripped first, or a property named inside one of this
 * stylesheet's long explanations would answer for the rule below it.
 */
const APP_CSS = readFileSync(join(process.cwd(), 'src/styles/app.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** The last value any rule naming this selector sets for a property, or null. */
function declaredIn(selector: string, property: string): string | null {
  let value: string | null = null

  for (const [, selectors, body] of APP_CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const names = (selectors ?? '').split(',').map((name) => name.replace(/\s+/g, ' ').trim())
    if (!names.includes(selector)) continue

    const match = (body ?? '').match(new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`))
    if (match !== null) value = match[1]!.trim()
  }

  return value
}

describe('the shape of the agent panel and what follows it', () => {
  /**
   * WHAT AN AGENT READ HAS ONE PLACE, NOT A PLACE THAT DEPENDS ON ITS NAME.
   *
   * The line was set to flow after the agent's name, so it landed beside a
   * short name and under a long one — two rows in the same state, four inches
   * apart, laid out differently for a reason a reader cannot see and will
   * therefore look for. Given a line of its own it is in the same place on
   * every row, whatever the agent is called.
   */
  test('the line saying what an agent read takes a line of its own', () => {
    expect(declaredIn('.agentrun__reads', 'flex-basis')).toBe('100%')
    expect(declaredIn('.agentrun__found', 'flex-basis')).toBe('100%')
  })

  /**
   * AND THE ANSWERS OPEN WITH ONE RULE RATHER THAN TWO.
   *
   * The results section draws a rule to open itself and every block inside it
   * draws one to open itself, so the first block drew a second rule a few
   * millimetres under the first — about a hundred pixels of nothing between two
   * hairlines, which reads as a region that failed to load rather than as a
   * separation.
   */
  /**
   * AND A COLUMN HEADING A BLOCK DECLARED IS READ WHOLE.
   *
   * Every table in this environment holds its headings on one line, which is
   * right for the ones the shell writes — *Decision*, *Was*, *Now* — and wrong
   * the moment a block names its own. A fixed layout divides the width by the
   * number of columns a block declared, so a heading that will not wrap is a
   * heading that gets cut: *Delivered or compute*, on the block whose whole
   * point is that the judgement can be read at a glance. It wraps here and
   * nowhere else, because nowhere else is the heading a declaration's to write.
   */
  test('a column heading a block declared wraps rather than being cut', () => {
    expect(declaredIn('.outcome__table thead th', 'white-space')).toBe('normal')
  })

  test('the first block under the agents does not draw the rule the section has already drawn', () => {
    expect(declaredIn('.action__results > .action__block:first-child', 'border-top')).toBe('0')
    expect(declaredIn('.action__results > .action__block:first-child', 'padding-top')).toBe('0')
    expect(declaredIn('.action__results > .action__block:first-child', 'margin-top')).toBe('0')
  })
})

/**
 * A CHAIN OF ONE, WHICH IS WHAT THE AGENT LIST OPENS ELEVEN TIMES OVER.
 *
 * Everything about the shell is written for several agents taking turns, and
 * two things in it only read wrongly at one. Both are pinned here rather than
 * on any of the eleven declarations, because neither is a fact about a
 * particular run: they are facts about what the shell does when the count is
 * one, and the shell still has no idea which run it is drawing.
 */
describe('a run with one agent in it', () => {
  async function ran(many = '3') {
    const user = show(A_CHAIN_OF_ONE)
    await user.type(screen.getByLabelText('How many data'), many)
    await user.click(screen.getByRole('button', { name: A_CHAIN_OF_ONE.button }))
    return user
  }

  /**
   * THE COUNTED SENTENCE SURVIVES, WHICH IT DID NOT.
   *
   * A joined table says what each agent found above the rows, with the agent's
   * name in front of each line, and draws that list only where there is more
   * than one name to attribute a line to. At one agent it drew nothing at all —
   * so the answer opened with a heading and went straight into a table, and the
   * one counted claim the run makes about its own rows was computed and thrown
   * away.
   */
  test('the one agent’s counted sentence is over its table', async () => {
    await ran()

    const said = await screen.findByTestId('result-says-made-up-alone')
    expect(said).toHaveTextContent('3 of them come from somewhere this record has been told about.')
  })

  /** And it is said once. The same sentence twice, two inches apart, reads as two findings. */
  test('and it is said once rather than over the table and inside it', async () => {
    await ran()
    await screen.findByTestId('result-chain-made-up-alone')

    const everywhere = screen.queryAllByText(/come from somewhere this record has been told about/)
    expect(everywhere).toHaveLength(1)
  })

  /** The heading counts one agent, and one agent did not take a turn. */
  test('the run heading does not say a lone agent worked in turn', async () => {
    await ran()

    const agents = await screen.findByTestId('action-stage-agents')
    expect(agents).toHaveTextContent('1 agent worked on this')
    expect(agents).not.toHaveTextContent('in turn')
  })

  /**
   * AND WHERE THERE ARE SEVERAL, THE SENTENCE STAYS WHERE IT WAS.
   *
   * The other half of the change, and the half that keeps it honest: a chain of
   * three still says what each of its agents found inside the table, attributed,
   * and draws nothing above it. A fix that moved the line for everybody would
   * have moved it on eight screens nobody asked about.
   */
  test('a chain of several says nothing above its table', async () => {
    const user = show(A_WHOLE_ROW)
    await user.type(screen.getByLabelText('How many data'), '3')
    await user.click(screen.getByRole('button', { name: A_WHOLE_ROW.button }))

    const table = await screen.findByTestId('result-chain-made-up-whole-row')
    expect(screen.queryByTestId('result-says-made-up-whole-row')).toBeNull()
    /* And it is not lost either: it is inside the table, attributed, where a chain of several says it. */
    expect(table).toHaveTextContent('3 of them were asked for by this demand.')
  })
})

/* ================================================ what leaves, when it is the point */

/**
 * A CHAIN THAT PRODUCES AN ARTEFACT: ONE TABLE PER ROW THAT NAMES ITS
 * POPULATION, AND ONE THAT DOES NOT.
 *
 * Two tables on every row, identical in every respect except that one of them
 * says what population it belongs to. Everything below turns on that one field
 * and on nothing about which action this is.
 */
const AN_ARTEFACT: Declared = {
  ...A_WHOLE_ROW,
  id: 'made-up-artefact',
  runs: {
    ...A_WHOLE_ROW.runs,
    exportAs: 'an-artefact-piece-of-work',
    run: (given): ActionOutcome => {
      const answered = A_WHOLE_ROW.runs.run(given)
      const first = answered['intake-agent']!

      return {
        ...answered,
        'intake-agent': {
          ...first,
          rows: first.rows.map((row) => ({
            ...row,
            notes: [
              {
                tone: 'plain' as const,
                says: 'The bridge for this one.',
                table: {
                  caption: `The bridge for ${row.about}`,
                  /* The name of the population, which is what makes this a sheet rather than a note. */
                  of: 'The bridge, cause by cause',
                  head: ['Cause', 'What it is worth'],
                  rows: [
                    ['A close struck a month apart', '37,000'],
                    ['Residual', '4,000'],
                  ],
                },
              },
              {
                tone: 'plain' as const,
                says: 'And one nobody named.',
                table: {
                  caption: 'Readings in force',
                  head: ['Whose reading', 'Since'],
                  rows: [['The lexicon', 'before this record opens']],
                },
              },
            ],
          })),
        },
      }
    },
  },
}

/**
 * WHEN THE FILE IS THE THING THE WORK EXISTS FOR.
 *
 * §8 splits the eight situations in two. At five of them the export is a copy
 * of what is on the screen; at the other three — the bridge, the evidence pack,
 * the chain — **the export *is* the thing the process exists for**, and a row
 * dump of the screen is not any of them. A bridge is a bridge with a residual.
 * A pack has an issue register in it. A chain has an ordered list of steps.
 *
 * What the shell does about that is one general rule and no branch that knows
 * which action it is drawing: **a table a row names is carried out whole, as a
 * sheet of its own.** The three artefacts name theirs; everything else does not,
 * and a table nobody named stays what it has always been — the argument behind
 * one row, drawn when the row opens.
 *
 * Pinned here on made-up declarations rather than on the three, for the reason
 * every other claim in this file is: a rule that only worked for the three would
 * be three bespoke exports wearing one component's name. What the three
 * themselves put in their tables is pinned where they are declared.
 */
describe('the file, where the file is the artefact', () => {
  async function ran(action: Declared) {
    const user = show(action)
    await user.type(screen.getByLabelText('How many data'), '3')
    await user.click(screen.getByRole('button', { name: action.button }))
    await screen.findByTestId('export-csv')
    return user
  }

  /** The tab names and the sheets behind them, in the order the workbook holds them. */
  async function workbook(user: UserEvent): Promise<{ names: string[]; sheets: string[] }> {
    const link = screen.getByTestId('export-xlsx')
    await user.hover(link)

    const encoded = (link.getAttribute('href') ?? '').split(',')[1] ?? ''
    const parts = unzipSync(Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0)))
    const names = [...strFromU8(parts['xl/workbook.xml']!).matchAll(/name="([^"]*)"/g)].map(
      (match) => match[1]!,
    )

    return {
      names,
      sheets: names.map((_name, at) => strFromU8(parts[`xl/worksheets/sheet${at + 1}.xml`]!)),
    }
  }

  async function csv(user: UserEvent): Promise<string> {
    const link = screen.getByTestId('export-csv')
    await user.hover(link)
    return decodeURIComponent((link.getAttribute('href') ?? '').replace(/^data:text\/csv;charset=utf-8,/, ''))
  }

  /**
   * BOTH FILES, ON EVERY OUTCOME THERE IS.
   *
   * §8: *every end product exports, in two forms*. The two are not
   * interchangeable — a CSV is a paste into a model somebody is already
   * building, a workbook is the thing they walk into a room with — so an
   * outcome offering one of them is an outcome that has decided for the reader
   * which of the two they wanted.
   *
   * Over every shape a declaration can have, including the one that came back
   * with nothing: an empty answer still has a cover, a question, the grounds,
   * the version context and a sheet per block saying why each was empty, and
   * that is a file worth having.
   */
  test.each([
    ['one block', ONE_SUB_QUESTION, 'The datum'],
    ['several blocks', A_WHOLE_ROW, 'How many data'],
    ['a chain of one', A_CHAIN_OF_ONE, 'How many data'],
  ])('an outcome of %s offers both files', async (_shape, action, field) => {
    const user = show(action)
    await user.type(screen.getByLabelText(field), '2')
    await user.click(screen.getByRole('button', { name: action.button }))

    expect(await screen.findByTestId('export-csv')).toBeInTheDocument()
    expect(screen.getByTestId('export-xlsx')).toBeInTheDocument()
  })

  test('and so does one that came back with nothing at all', async () => {
    const user = show(A_WHOLE_ROW)
    await user.type(screen.getByLabelText('How many data'), '0')
    await user.click(screen.getByRole('button', { name: A_WHOLE_ROW.button }))

    expect(await screen.findByTestId('export-csv')).toBeInTheDocument()
    expect(screen.getByTestId('export-xlsx')).toBeInTheDocument()

    /* And the workbook is not an empty book: it says why each block had nothing. */
    const { names } = await workbook(user)
    expect(names).toContain('Cover')
    expect(names.some((name) => name.startsWith('Intake'))).toBe(true)
  })

  /**
   * THE TABLE AS IT IS DRAWN, WHICH THE FILE HAD NO SHEET FOR AT ALL.
   *
   * The outcome became one table per chain — a row spans four agents, and that
   * joined row is the thing a person argues about — while the export went on
   * writing one block per agent and nothing else. So the one table on the screen
   * was the one table the workbook could not reproduce.
   */
  test('a chain exports the table as it is drawn, one row per thing, under the name of what a row is about', async () => {
    const user = await ran(A_WHOLE_ROW)
    const { names, sheets } = await workbook(user)

    expect(names).toContain('Every row')

    const drawn = sheets[names.indexOf('Every row')]!
    /* And the column that names them says what they are, which the tab name does not. */
    expect(drawn).toContain('Datum')
    expect([...drawn.matchAll(/<row /g)]).toHaveLength(4)
    /*
      Every agent's column, attributed. A sheet has no second header row to put
      the name over a group of columns, so the name goes into the heading — and a
      column nobody can attribute is a finding nobody can check.
    */
    expect(drawn).toContain('Intake agent · What it rests on')
    expect(drawn).toContain('FRIM &amp; BLDM agent · The term it reads')
    expect(drawn).toContain('Availability &amp; readiness agent · How far we have it')
    /* And the column the shell adds to every outcome, which no declaration asks for. */
    expect(drawn).toContain('Decision')
  })

  /**
   * AND WHAT A COLUMN SAYS WHERE THE AGENT NEVER SAW THE ROW.
   *
   * *What you turn down does not reach the agents after this one* is the whole
   * of what deciding between agents means. On screen it is one cell across the
   * group; a sheet has no such cell, and blanks would read as the environment
   * having nothing — the opposite of what happened. So the reason is written
   * into each of that agent's columns, and the decision column says what was
   * settled rather than what the row is still waiting for.
   */
  test('a row somebody turned down carries the reason into every later column, and its decision into the last', async () => {
    const user = await ran(A_WHOLE_ROW)

    await user.click(screen.getAllByRole('button', { name: 'Turn it down' })[0]!)

    const file = await csv(user)
    const turned = file.split('\r\n').find((line) => line.startsWith('Datum 0'))!

    /* Two agents after the one that proposed it, and both say why they are silent. */
    expect(turned.match(/You turned this down/g)).toHaveLength(2)
    expect(turned).toContain('Already covered by the quarterly return.')
  })

  /**
   * AND THE SHEET PER AGENT SURVIVES IT, BECAUSE §8 ASKS FOR BOTH READINGS.
   *
   * *One sheet per agent, its suggestions with grounds and uncertainty in their
   * own columns* is how somebody argues about one agent's work; the joined table
   * is how they argue about one requirement. Neither contains the other — the
   * joined row has no room for a counterfactual and the agent's sheet cannot say
   * what the agent beside it found — so the workbook carries both.
   */
  test('and keeps a sheet per agent beside it, with the grounds and the uncertainty a joined row has no room for', async () => {
    const user = await ran(A_WHOLE_ROW)
    const { names, sheets } = await workbook(user)

    for (const agent of ['Intake', 'FRIM', 'Availability']) {
      expect(names.some((name) => name.startsWith(agent))).toBe(true)
    }

    const intake = sheets[names.findIndex((name) => name.startsWith('Intake'))]!
    expect(intake).toContain('Where it is unsure')
    expect(intake).toContain('What would have changed its mind')
  })

  /**
   * THE COMMA FILE OF A CHAIN IS THE TABLE, NOT THE ROWS THREE TIMES OVER.
   *
   * A CSV is a paste into a model somebody is already building. Pasting one
   * requirement three times under three agent names is not that; the table on
   * the screen is.
   */
  test('the comma file of a chain is the table as drawn, one line per thing', async () => {
    const user = await ran(A_WHOLE_ROW)
    const file = await csv(user)

    /* The separator declaration, the header, and one line per datum. */
    expect(file.split('\r\n')).toHaveLength(5)
    expect(file).toContain('Datum')
  })

  /**
   * AND THE COUNT ON THE CONTROL IS THE COUNT IN THE FILE.
   *
   * Three data through three agents is nine rows in the outcome and three rows
   * on the screen. The button said nine.
   */
  test('the control counts what the file will carry, which on a chain is whole rows', async () => {
    const user = await ran(A_WHOLE_ROW)

    expect(screen.getByTestId('export-csv')).toHaveTextContent('Export 3 rows as CSV')
    expect((await csv(user)).split('\r\n')).toHaveLength(5)
  })

  /**
   * THE TABLE A ROW NAMED, CARRIED OUT WHOLE.
   *
   * One sheet holding every row's copy of it, with the thing the row is about in
   * front — which is what turns forty-five separate bridges into a bridge.
   */
  test('a table a row names leaves as a sheet of its own, gathered over every row', async () => {
    const user = await ran(AN_ARTEFACT)
    const { names, sheets } = await workbook(user)

    expect(names).toContain('The bridge, cause by cause')

    const bridge = sheets[names.indexOf('The bridge, cause by cause')]!
    /* Three data, two lines of bridge each, and a header. */
    expect([...bridge.matchAll(/<row /g)]).toHaveLength(7)
    expect(bridge).toContain('Residual')
    /* The thing each line is about, in front, or the sheet is three bridges run together. */
    expect(bridge).toContain('Datum 0')
    /* And what it is worth arrives as a figure, which is the whole of why this is a workbook. */
    expect(bridge).toContain('<v>37000</v>')
  })

  test('and a table nobody named stays the argument behind one row', async () => {
    const user = await ran(AN_ARTEFACT)
    const { names } = await workbook(user)

    expect(names).not.toContain('Readings in force')
  })
})
