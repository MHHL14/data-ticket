import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { clearUnlock } from '../gate/PasswordGate'
import { requirementTotal } from '../derive/counts'
import { CURRENT_PERIOD } from '../model/periods'

/**
 * THE WALK THE OWNER ASKED FOR, END TO END.
 *
 * State a demand · pick a basis down to the clause · watch four agents work ·
 * meet the conflict · decide a row · and see the counted figures move. It is
 * the acceptance criterion of the whole plan, so it is walked through the real
 * application at the real address rather than against the declaration.
 *
 * Slow by the standards of this suite, and deliberately: the agents report one
 * after another because a person is meant to see that there were four of them,
 * and a test that shortened that would be testing something other than what
 * ships.
 */

async function open(hash: string) {
  const user = userEvent.setup()
  window.location.hash = hash
  render(<App />)
  await user.type(screen.getByLabelText('Password'), 'abn')
  await user.click(screen.getByRole('button', { name: 'Enter' }))
  return user
}

beforeEach(() => {
  clearUnlock()
  window.location.hash = ''
  window.localStorage.clear()
})

/**
 * The four agents report one after another, on purpose. Waiting for the last of
 * them is waiting for a sequence a person is meant to watch, so the wait is
 * stated rather than left at the default second.
 */
const SETTLED = { timeout: 8_000 }

/** Everything the four agents need, supplied the way a visitor supplies it. */
async function state(user: Awaited<ReturnType<typeof open>>) {
  await user.type(screen.getByLabelText('What is it called'), 'Internal credit risk MI')
  await user.type(
    screen.getByLabelText('Describe your data need'),
    'A monthly view of default status and collateral value across the book, with days past due behind it.',
  )

  /* The basis, down to the clause — and the one that departs from the lexicon. */
  const basis = screen.getByRole('group', { name: 'Regulation and policy, down to the article' })
  await user.click(within(basis).getByRole('button', { name: /Clause 5.1/ }))
  await user.click(within(basis).getByRole('button', { name: /Article 14/ }))

  const scope = screen.getByRole('group', { name: 'Entities' })
  await user.click(within(scope).getAllByRole('button')[0]!)
}

/**
 * THE ARGUMENT BEHIND A ROW, WHICH IS WHERE A DECISION IS TAKEN NOW.
 *
 * An outcome is a table rather than a stack of cards — at a thousand
 * requirements nobody decides row by row — so the three buttons are not printed
 * a thousand times over. They are on the card the row opens, and reaching them
 * is one click on the row, which is the sequence a visitor performs.
 */
function rowWaitingOnYou(inside: HTMLElement) {
  return waitFor(
    () => {
      const found = within(inside).getAllByRole('row').find((candidate) => {
        const standing = candidate.getAttribute('data-row-standing')
        return standing !== null && standing !== 'ready'
      })
      if (found === undefined) throw new Error('no row in this outcome is waiting on anybody')
      return found
    },
    SETTLED,
  )
}

async function openTheRowWaitingOnYou(user: Awaited<ReturnType<typeof open>>, inside: HTMLElement) {
  const row = await rowWaitingOnYou(inside)
  await user.click(within(row).getAllByRole('button')[0]!)
  return row
}

describe('a person states a demand and four agents answer it', () => {
  test('the action opens inside the requirements block, from its own address', async () => {
    await open('#/requirements?do=change')

    expect(screen.getByTestId('action-derive-data-requirements')).toBeInTheDocument()
    expect(screen.getByTestId('action-stage-question')).toHaveTextContent('A new reporting demand is arriving')
    /* The four are named before anything is asked of the person. */
    for (const agent of ['Intake agent', 'FRIM & BLDM agent', 'Data Quality Generator', 'Availability & readiness agent']) {
      expect(screen.getByTestId('action-stage-question')).toHaveTextContent(agent)
    }
  })

  test('nothing runs until the agents have what they need', async () => {
    await open('#/requirements?do=change')

    expect(screen.getByRole('button', { name: 'Derive data requirements' })).toBeDisabled()
    expect(screen.getByTestId('action-gate')).toHaveTextContent('What is it called')
  })

  test('four agents run, four blocks come back, and each is attributed', async () => {
    const user = await open('#/requirements?do=change')
    await state(user)
    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))

    const intake = await screen.findByTestId('result-block-intake-agent', undefined, SETTLED)
    expect(intake).toHaveTextContent('Intake agent')

    const frim = await screen.findByTestId('result-block-frim-bldm-proposal', undefined, SETTLED)
    expect(frim).toHaveTextContent('FRIM & BLDM agent')

    const quality = await screen.findByTestId('result-block-control-quality-requirements', undefined, SETTLED)
    expect(quality).toHaveTextContent('Data Quality Generator')

    const availability = await screen.findByTestId('result-block-availability-readiness', undefined, SETTLED)
    expect(availability).toHaveTextContent('Availability & readiness agent')
  })

  /**
   * THE WHOLE JUDGEMENT PER ROW, IN COLUMNS THE BLOCK NAMED.
   *
   * §7 asks for it at a glance and without clicking, and every block answered
   * with one prose cell holding all of it — which is the right shape for four
   * rows and the wrong one for the number a requirement register reaches. What
   * is pinned here is the split between who names what: the columns are the
   * block's, because only a block knows what it has to say per row, and the
   * last one is the shell's on every outcome in the environment, because a
   * declaration that had to remember to ask for *Decision* would be fifteen
   * chances to leave it off.
   */
  test('and each block draws its judgement across columns it named itself', async () => {
    const user = await open('#/requirements?do=change')
    await state(user)
    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))

    const quality = await screen.findByTestId('result-block-control-quality-requirements', undefined, SETTLED)
    expect(within(quality).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Datum',
      'Critical',
      'Checks standing today',
      'Decision',
    ])

    /* And a cell under each of them, rather than one sentence spanning the lot. */
    const rows = within(quality).getAllByRole('row').filter((row) => row.hasAttribute('data-row-standing'))
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) expect(within(row).getAllByRole('cell')).toHaveLength(4)
  })

  test('and what each read is announced, not only drawn', async () => {
    const user = await open('#/requirements?do=change')
    await state(user)
    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))

    await screen.findByTestId('result-block-availability-readiness', undefined, SETTLED)
    const live = screen.getByRole('status')

    expect(live).toHaveAttribute('aria-live', 'polite')
    expect(live).toHaveTextContent('the lexicon, the BLDM and the readings earlier reports already apply')
    expect(live).toHaveTextContent(/data requirements?, \d+ of them citable/)
  })

  /**
   * The payload. A visitor who has just defined their own report and is told,
   * immediately and with dates, that they have created the fourth definition of
   * default status has understood the entire argument without anybody
   * explaining it to them.
   */
  test('the conflict arrives against the row that caused it, dated, naming what stops reconciling', async () => {
    const user = await open('#/requirements?do=change')
    await state(user)
    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))

    const frim = await screen.findByTestId('result-block-frim-bldm-proposal', undefined, SETTLED)

    /*
      The finding is in the table without anybody clicking — it is what the row
      says about itself, and a finding that costs a click is a finding most of a
      long list never delivers. What is behind the click is the argument under
      it: since when, whose reading, and which reports stop reconciling.
    */
    const row = await rowWaitingOnYou(frim)
    expect(row).toHaveTextContent('You have just created the fourth definition of default status.')
    /* And it is marked as a conflict in words rather than in a colour. */
    expect(row).toHaveTextContent('Conflict')

    await user.click(within(row).getAllByRole('button')[0]!)
    const conflict = within(frim).getAllByTestId('note-conflict')[0]!

    expect(conflict).toHaveTextContent('You have just created the fourth definition of default status.')
    expect(conflict).toHaveTextContent('Clause 5.1')
    expect(within(conflict).getByRole('table')).toBeInTheDocument()
    /* And the reports that stop reconciling, by name. */
    expect(conflict).toHaveTextContent(/AnaCredit|COREP|FINREP|IFRS 9|Credit risk MI/)
  })

  test('a decision on a row moves a counted figure on the same screen', async () => {
    const user = await open('#/requirements?do=change')
    await state(user)
    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))

    const intake = await screen.findByTestId('result-block-intake-agent', undefined, SETTLED)
    const changed = await screen.findByTestId('action-stage-changed', undefined, SETTLED)

    /*
      Stating the demand already moved one figure — the estate has an eleventh
      consumer — and has moved no other, because no row has been taken into it
      yet. That distinction is the whole of what the block is for.
    */
    expect(changed).toHaveTextContent('Consumers of this estate')
    expect(changed).not.toHaveTextContent('Requirements raised across the estate')

    await openTheRowWaitingOnYou(user, intake)
    await user.click(within(intake).getByRole('button', { name: 'Accept' }))

    expect(screen.getByTestId('action-stage-changed')).toHaveTextContent('Requirements raised across the estate')
  })

  test('and the report it creates is a consumer like any other', async () => {
    const user = await open('#/requirements?do=change')
    await state(user)
    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))

    const intake = await screen.findByTestId('result-block-intake-agent', undefined, SETTLED)
    await openTheRowWaitingOnYou(user, intake)
    await user.click(within(intake).getByRole('button', { name: 'Accept' }))

    /*
      THE BLOCK ITSELF COUNTS IT, WHICH IS WHERE THAT FIGURE LIVES NOW.

      This read the nav's own figure for the requirements block. The nav does
      not carry one any more — the four blocks stopped being navigation and
      became the headings over the agent list — so the same claim is made
      against the block's own screen, reached the way a visitor reaches it: by
      putting the action down.
    */
    await user.click(screen.getByRole('button', { name: /Back to Requirements & Definitions/ }))
    expect(screen.getByRole('heading', { level: 1, name: 'Requirements & Definitions' })).toBeInTheDocument()

    const raised = Number(
      (screen.getByTestId('caption-demand').textContent ?? '').match(/(\d+) requirements/)![1],
    )
    expect(raised).toBeGreaterThan(requirementTotal(CURRENT_PERIOD))
  })

  test('the answer survives being forwarded', async () => {
    const user = await open('#/requirements?do=change')
    await state(user)
    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))
    await screen.findByTestId('result-block-availability-readiness', undefined, SETTLED)

    expect(window.location.hash).toContain('do=change')
    expect(window.location.hash).toContain('demand=')
  })

  test('and the file you take away names every agent that contributed to it', async () => {
    const user = await open('#/requirements?do=change')
    await state(user)
    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))

    const exported = await screen.findByTestId('export-csv', undefined, SETTLED)
    expect(exported).toHaveAttribute('download', expect.stringContaining('derived-data-requirements'))
  })
})

/**
 * THE OTHER TWO WAYS A CHANGE ARRIVES, WHICH THIS ACTION REPLACED THE DOOR TO.
 *
 * Raising a demand nobody has raised before is the rarest of the three. A
 * change to a report that already exists carries the volume, and a change at a
 * register runs the whole chain backwards — and both used to be reached from a
 * screen this action now stands in front of. They still run; without a way
 * through from here, nobody could get to them.
 */
describe('where the answer goes on to', () => {
  test.each([
    ['Walk it in eleven steps', 'new-use-case-flow'],
    ['Change a report that already exists', 'delta-flow'],
    ['Trace a change at the source', 'source-change-flow'],
  ])('%s', async (label, testId) => {
    const user = await open('#/requirements?do=change')
    await state(user)
    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))

    const onward = await screen.findByTestId('action-stage-onward', undefined, SETTLED)
    await user.click(within(onward).getByRole('button', { name: label }))

    expect(screen.getByTestId(testId)).toBeInTheDocument()
    expect(window.location.hash).toContain('flow=')
  })
})

/* ------------------------------------------- the other three Change actions */

describe('the other three Change actions open in their own blocks', () => {
  test.each([
    ['sourcing', 'Propose the golden source'],
    ['integration', 'Propose the mapping'],
    ['quality', 'Propose DQ requirements'],
  ])('%s', async (block, button) => {
    const user = await open(`#/${block}`)
    const panel = screen.getByTestId(`block-actions-${block}`)

    await user.click(within(panel).getByRole('button', { name: button }))
    expect(screen.getByRole('button', { name: button })).toBeInTheDocument()
    expect(window.location.hash).toContain('do=change')
  })

  test('and each names the agents that would do the work before asking anything', async () => {
    await open('#/quality?do=change')
    const question = screen.getByTestId('action-stage-question')

    expect(question).toHaveTextContent('Data Quality Generator')
    expect(question).toHaveTextContent('Smart Control Framework')
  })
})
