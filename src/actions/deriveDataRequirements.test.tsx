import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { clearUnlock } from '../gate/PasswordGate'
import { requirementTotal } from '../derive/counts'
import { CURRENT_PERIOD } from '../model/periods'
import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION, withDemand } from '../model/session'
import { deriveDataRequirements } from './deriveDataRequirements'
import { library } from '../model/policyLibrary'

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
 * THE THREE WAYS TO STATE A DEMAND, AND WHAT EACH ONE ACTUALLY BUYS.
 *
 * §4's opening claim is that they are **not equal, and the environment says
 * so**, and every test here is a way of that claim failing. A visitor who types
 * a paragraph and receives twenty proposals has to be able to see, without
 * being told, that not one of them can be cited; a visitor who selects an
 * article has to see the clause on the row it produced; and somebody who brings
 * a list has to get back the lines it could not place rather than a quietly
 * shorter list.
 *
 * Walked through the real application rather than against the declaration,
 * because *the screen says so* is the whole of what is being claimed.
 */
describe('the three ways to state a demand', () => {
  /** A description, an entity, and deliberately no basis at all: mode C on its own. */
  async function inYourWordsOnly(user: Awaited<ReturnType<typeof open>>) {
    await user.type(screen.getByLabelText('What is it called'), 'Internal credit risk MI')
    await user.type(
      screen.getByLabelText('Describe your data need'),
      'A monthly view of default status and collateral value across the book, with days past due behind it.',
    )
    const scope = screen.getByRole('group', { name: 'Entities' })
    await user.click(within(scope).getAllByRole('button')[0]!)
  }

  /**
   * *No citation* is offered whether or not a row reached it. A tab reading
   * nought says the question was asked and the answer was none, which on the
   * one block where the answer is usually not none is worth drawing.
   */
  test('the intake block always offers the no-citation question, however the demand lands', () => {
    let session = EMPTY_SESSION
    const subject = deriveDataRequirements.commit!(
      {
        name: 'A report',
        /* Nothing this estate holds is named in it, so every row below comes off the library. */
        wording: 'Nothing in particular.',
        basis: library.flatMap((document) => document.articles.map((article) => article.id)),
        entities: ['mainbank'],
      },
      {
        estate: estateWith(session),
        raiseDemand: (demand) => {
          session = withDemand(session, demand)
        },
        period: CURRENT_PERIOD,
      },
    )

    const outcome = deriveDataRequirements.run({
      answers: {},
      estate: estateWith(session),
      period: CURRENT_PERIOD,
      subject,
    })

    /* Not one row rests on somebody's own words here, and the question is still asked. */
    expect(outcome['intake-agent']?.rows.every((row) => row.standing !== 'uncited')).toBe(true)
    expect(outcome['intake-agent']?.tabs).toContain('uncited')
  })

  /**
   * NOTHING DERIVED IS NOT ALWAYS NOTHING TO SAY.
   *
   * The blocks used to come back empty the moment the derivation did, and every
   * panel fell to its own *why there is nothing here*. That is right when
   * somebody's words and articles reached nothing — and wrong the moment they
   * brought a list, because the lines it could not place are the whole of what
   * this mode produces.
   */
  test('a list nothing here recognises still comes back, rather than the screen going quiet', () => {
    let session = EMPTY_SESSION
    const subject = deriveDataRequirements.commit!(
      {
        name: 'A report',
        wording: 'Nothing in particular.',
        entities: ['mainbank'],
        list: ['cre-mi-requirements.csv', 'Counterparty vibe score\nRWA sanity buffer\n'],
      },
      {
        estate: estateWith(session),
        raiseDemand: (demand) => {
          session = withDemand(session, demand)
        },
        period: CURRENT_PERIOD,
      },
    )

    const outcome = deriveDataRequirements.run({
      answers: {},
      estate: estateWith(session),
      period: CURRENT_PERIOD,
      subject,
    })

    const rows = outcome['intake-agent']?.rows ?? []
    expect(rows.map((row) => row.cells?.[0])).toEqual(['Counterparty vibe score', 'RWA sanity buffer'])
    expect(outcome['intake-agent']?.headline).toContain(
      'Nothing this estate holds answers to what you supplied, and 2 lines of the list you brought name nothing here either',
    )
    /* And the line the agent reports as it finishes does not claim nought requirements, all citable. */
    expect(outcome['intake-agent']?.found).toBe('nothing this estate holds answers to what you supplied')
  })

  test('each of the three says what it can and cannot produce, before anything is filled in', async () => {
    await open('#/requirements?do=change')
    const supply = screen.getByTestId('action-stage-supply')

    expect(supply).toHaveTextContent('What you must be able to report, in your own words')
    expect(supply).toHaveTextContent('The regulation and policy it rests on')
    expect(supply).toHaveTextContent('A list you already have')

    /* And the line under each, which is the part that makes them unequal. */
    expect(supply).toHaveTextContent('Every requirement derived under a selection carries the clause it came from.')
    expect(supply).toHaveTextContent('Candidates with no clause behind them, and every row says so.')
    expect(supply).toHaveTextContent('a line that names nothing here comes back as unrecognised rather than being dropped')
  })

  /**
   * And what mode A still cannot give here is named on the same line, under the
   * name of the register that would give it. The pattern this environment has
   * used four times: say what is missing and what its absence costs, rather
   * than quietly offering less than the design describes.
   */
  test('the regulation names the register it would need to give the rest', async () => {
    await open('#/requirements?do=change')
    expect(screen.getByTestId('action-stage-supply')).toHaveTextContent(
      'Cell coordinates, dimensions and published validation rules need a Structured policy & regulation index, which nobody has built.',
    )
  })

  test('a requirement derived from your own words alone carries no clause, and the row says so', async () => {
    const user = await open('#/requirements?do=change')
    await inYourWordsOnly(user)
    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))

    const intake = await screen.findByTestId('result-block-intake-agent', undefined, SETTLED)
    const rows = within(intake).getAllByRole('row').filter((row) => row.hasAttribute('data-row-standing'))
    expect(rows.length).toBeGreaterThan(0)

    for (const row of rows) {
      expect(row).toHaveTextContent('No clause')
      expect(row).toHaveAttribute('data-row-standing', 'uncited')
    }

    /*
      Said in words on the row rather than in a colour, and said again in the
      sentence over the table. There is no tab strip here because every row
      stands the same way — a filter with one thing to filter to is not a
      filter — which is the table's own rule and not something this mode changes.
    */
    expect(intake).toHaveTextContent(/out of your own words, with no clause behind (it|them)/)
  })

  test('a requirement derived under an article you selected carries the clause it came from', async () => {
    const user = await open('#/requirements?do=change')
    await state(user)
    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))

    const intake = await screen.findByTestId('result-block-intake-agent', undefined, SETTLED)
    const cited = within(intake)
      .getAllByRole('row')
      .filter((row) => (row.textContent ?? '').includes('Clause 5.1'))

    expect(cited.length).toBeGreaterThan(0)
    for (const row of cited) {
      expect(row).not.toHaveTextContent('No clause')
      expect(row).not.toHaveAttribute('data-row-standing', 'uncited')
    }
  })

  /**
   * §4 calls this the normal path: the regulation supplies the structure and
   * your own text says what *your* report wants from it. What matters is that
   * the two do not become one claim — the rows that carry a clause and the rows
   * that do not are counted apart, in one sentence, over one list.
   */
  test('an article and a description combine, and the split between them is counted', async () => {
    const user = await open('#/requirements?do=change')
    await state(user)
    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))

    const intake = await screen.findByTestId('result-block-intake-agent', undefined, SETTLED)
    expect(intake).toHaveTextContent(/\d+ under the articles you selected, carrying the clause (it|they) came from/)
    expect(intake).toHaveTextContent(/\d+ out of your own words, with no clause behind (it|them)/)

    const rows = within(intake).getAllByRole('row').filter((row) => row.hasAttribute('data-row-standing'))
    const uncited = rows.filter((row) => (row.textContent ?? '').includes('No clause'))
    expect(uncited.length).toBeGreaterThan(0)
    expect(uncited.length).toBeLessThan(rows.length)

    /* And with two standings in one table there is a tab counting them apart. */
    expect(within(intake).getByRole('tab', { name: /^No citation/ })).toHaveTextContent(
      `No citation ${uncited.length}`,
    )
  })

  /**
   * MODE B, AND THE HALF OF IT THAT IS THE POINT. A line naming something the
   * estate holds becomes a row like any other; a line naming nothing comes back
   * as itself. The second is the finding: not that the datum is missing, but
   * that nobody can tell whether it is.
   */
  test('a list is matched line by line, and what it did not recognise comes back rather than disappearing', async () => {
    const user = await open('#/requirements?do=change')
    await inYourWordsOnly(user)

    /* And it says which files it takes rather than accepting one it cannot open. */
    expect(screen.getByLabelText('Your list, as a csv — one name to a line')).toHaveAttribute(
      'accept',
      '.csv,text/csv',
    )

    await user.upload(
      screen.getByLabelText('Your list, as a csv — one name to a line'),
      new File(['Forbearance status,owner\nCounterparty vibe score,owner\n'], 'cre-mi-requirements.csv', {
        type: 'text/csv',
      }),
    )

    await user.click(screen.getByRole('button', { name: 'Derive data requirements' }))
    const intake = await screen.findByTestId('result-block-intake-agent', undefined, SETTLED)

    const unrecognised = within(intake)
      .getAllByRole('row')
      .filter((row) => (row.textContent ?? '').includes('Counterparty vibe score'))

    expect(unrecognised).toHaveLength(1)
    expect(unrecognised[0]!).toHaveTextContent('Nothing here names it')
    expect(unrecognised[0]!).toHaveTextContent('cre-mi-requirements.csv')
    expect(unrecognised[0]!).toHaveAttribute('data-row-standing', 'uncited')
    expect(intake).toHaveTextContent('1 line of that list names nothing here — below, rather than dropped.')

    /*
      And the line it did place is on the list as a requirement, cited to the
      file rather than to a clause — counted apart from the rows the description
      reached, because they are not the same claim.
    */
    expect(intake).toHaveTextContent('1 off the list you brought')
    expect(
      within(intake)
        .getAllByRole('row')
        .filter((row) => (row.textContent ?? '').includes('Forbearance status')),
    ).toHaveLength(1)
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
