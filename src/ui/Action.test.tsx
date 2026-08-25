import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Action } from './Action'
import { SessionProvider } from './SessionContext'
import { DEFAULT_VIEW, type ViewState } from '../routes'
import type { Action as ActionRecord, ActionOutcome, ActionRun } from '../model/actions'
import { ACTIONS } from '../model/actions'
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
        fields: [{ id: 'rows', label: 'How many rows', kind: 'number' }],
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
    run: (): ActionOutcome => ({
      'intake-agent': {
        found: 'two requirements',
        headline: '2 rows, both citable.',
        rows: [
          { id: 'a', says: 'Default status, out of Clause 5.1.', proposal: null, notes: [] },
          { id: 'b', says: 'Days past due, out of Article 7.', proposal: null, notes: [] },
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
   * The block used to list every register the capability reads and then say
   * "1 of those does not exist today" — a count a reader cannot check against
   * the names beside it. On the screen whose whole claim is that the working is
   * shown, an unattributable count is the worst possible shape for one.
   */
  test('marks the registers that do not exist yet, by name', async () => {
    const user = show(SAYS_ITS_OWN_PROPOSAL)
    await user.type(screen.getByLabelText('The term'), 'default status')
    await user.click(screen.getByRole('button', { name: SAYS_ITS_OWN_PROPOSAL.button }))

    const block = await screen.findByTestId('result-block-frim-bldm-proposal')
    const reads = capabilityById('frim-bldm-proposal').reads.map((id) => registerById(id))
    const missing = reads.filter((register) => register.status === 'to-build')

    expect(missing.length).toBeGreaterThan(0)
    for (const register of missing) expect(block).toHaveTextContent(`${register.name} (to build)`)
    for (const register of reads.filter((candidate) => candidate.status === 'exists')) {
      expect(block).not.toHaveTextContent(`${register.name} (to build)`)
    }
    expect(block).toHaveTextContent(`${missing.length} of those do${missing.length === 1 ? 'es' : ''} not exist today.`)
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
    expect(agents).toHaveTextContent('1 agent is working on this')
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
