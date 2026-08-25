import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { clearUnlock } from '../gate/PasswordGate'
import { parseHash, periodAsked, asksAPeriod, DEFAULT_VIEW } from '../routes'
import { CURRENT_PERIOD, periodLabel } from '../model/periods'
import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION } from '../model/session'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

/**
 * THE PERIOD IS PART OF A QUESTION, NOT PART OF THE FRAME.
 *
 * A switch in the top right made every screen read as *the state of June
 * 2026*. The estate is not period-bound: an attribute, a lexicon term, a
 * register and a delivery agreement simply exist. Only some **questions** are
 * period-bound — what arrived, what ran, what held at the time — and those are
 * the only places a period belongs.
 *
 * Two failures are possible here and only one of them is loud. The loud one is
 * a figure that stops moving when it should. The quiet one is a figure that
 * keeps moving while nothing on screen says which month it belongs to, and the
 * second is the reason this file exists: a reader who cannot see a period
 * control must never be left working out which close a number came from.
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

describe('the chrome carries no period', () => {
  test.each([
    ['the dashboard', '#/home'],
    ['requirements', '#/requirements'],
    ['sourcing', '#/sourcing'],
    ['integration', '#/integration'],
    ['quality', '#/quality'],
    ['to be built', '#/to-be-built'],
  ])('%s has no global reporting-period control', async (_name, hash) => {
    await open(hash)
    expect(screen.queryByLabelText('Reporting period')).toBeNull()
    expect(document.querySelector('#shell-period')).toBeNull()
  })

  /**
   * The control is gone from the source as well as from the screen. A select
   * left in the markup and merely hidden would come back the first time
   * somebody tidied the CSS.
   */
  test('no file in the shell renders a global period control', () => {
    const root = join(process.cwd(), 'src', 'ui')
    const offenders = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((name) => /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name))
      .filter((name) => readFileSync(join(root, name), 'utf8').includes('shell__period'))

    expect(offenders).toEqual([])
  })
})

describe('a question that does not carry a period', () => {
  /**
   * Explore asks what *is*. Two old links carrying two different periods must
   * produce the same answer, because the answer was never about a month.
   *
   * **Read off the answer rather than off a caption, because the search is an
   * action now.** It was asserted against the old Explore screen's caption; the
   * screen is one of the fifteen actions in the shell, its agents run when
   * somebody sets them going, and what has to be identical is what those agents
   * came back with. The property is the same one and it is checked closer to
   * where it could break — see `actions/exploreAndProveActions.test.ts`, which
   * pins it on all four Explore declarations at once.
   */
  async function searchAnswerAt(hash: string): Promise<string> {
    const user = await open(hash)
    /* The wording arrives out of the address, so nothing is typed twice. */
    expect(screen.getByLabelText('The concept, in your words')).toHaveValue('default')
    await user.click(screen.getByRole('button', { name: 'Search the repository' }))

    const results = await screen.findByTestId('action-stage-results', undefined, { timeout: 4_000 })
    return results.textContent ?? ''
  }

  test('an Explore answer is identical at two periods', async () => {
    const early = await searchAnswerAt('#/explore?q=default&period=2022-06')

    cleanup()
    clearUnlock()

    expect(await searchAnswerAt('#/explore?q=default&period=2026-06')).toBe(early)
  })

  /** And the address cannot carry one in the first place, which is the other half. */
  test('and the address of an Explore action refuses to carry a month at all', () => {
    expect(parseHash('#/explore?q=default&period=2022-06').askedPeriod).toBeUndefined()
    expect(asksAPeriod(parseHash('#/explore?q=default&period=2022-06'))).toBe(false)
  })

  test('a block list answers the same at two periods', async () => {
    await open('#/requirements?period=2022-06')
    const early = screen.getByTestId('caption-demand').textContent

    cleanup()
    clearUnlock()

    await open('#/requirements?period=2026-06')
    expect(screen.getByTestId('caption-demand').textContent).toBe(early)
  })
})

describe('an address that carries an old period', () => {
  test('still resolves rather than failing', () => {
    expect(parseHash('#/requirements?period=2023-05').destination).toBe('requirements')
    expect(parseHash('#/sourcing?period=1999-99').destination).toBe('sourcing')
  })

  test('a screen that does not ask one drops it rather than honouring it', () => {
    expect(parseHash('#/requirements?period=2023-05').askedPeriod).toBeUndefined()
    expect(asksAPeriod(parseHash('#/requirements?period=2023-05'))).toBe(false)
    expect(periodAsked(parseHash('#/requirements?period=2023-05'))).toBe(CURRENT_PERIOD)
  })

  test('a screen that does ask one keeps it, so the shared link still lands where it did', () => {
    const view = parseHash('#/integration?tab=period&period=2023-05')
    expect(asksAPeriod(view)).toBe(true)
    expect(periodAsked(view)).toBe('2023-05')
  })

  test('the default view asks nothing and answers at the latest close', () => {
    expect(DEFAULT_VIEW.askedPeriod).toBeUndefined()
    expect(periodAsked(DEFAULT_VIEW)).toBe(CURRENT_PERIOD)
  })
})

describe('a question that does carry a period', () => {
  test.each([
    ['sourcing — delivering entities', '#/sourcing?tab=entities', 'Delivering in'],
    ['integration — the rebuilds', '#/integration?tab=period', 'Rebuilds in'],
    ['quality — the checks run', '#/quality?tab=period', 'Checks run in'],
    ['the Run action', '#/quality?do=run', 'Reading the close of'],
    ['the Prove action', '#/quality?do=prove', 'As at'],
  ])('%s asks for its month in words rather than from the chrome', async (_name, hash, label) => {
    await open(hash)
    const control = screen.getByLabelText(label)
    expect(control).toHaveValue(CURRENT_PERIOD)
    expect(screen.queryByLabelText('Reporting period')).toBeNull()
  })

  /*
    The fifty-four months, newest first — which the top bar's switch used to
    offer and which the screens that ask now do. Newest first because the month
    anyone actually wants is almost always the latest one.
  */
  test('it offers all fifty-four months, newest first', async () => {
    await open('#/quality?tab=period')
    const options = within(screen.getByLabelText('Checks run in')).getAllByRole('option')

    expect(options).toHaveLength(54)
    expect(options[0]).toHaveTextContent('Jun 2026')
  })

  test('changing the month on such a screen changes its answer and its address', async () => {
    const user = await open('#/quality?tab=period')
    const before = screen.getByTestId('caption-pass-rate').textContent

    await user.selectOptions(screen.getByLabelText('Checks run in'), '2024-06')
    expect(screen.getByTestId('caption-pass-rate').textContent).not.toBe(before)
    expect(screen.getByTestId('caption-pass-rate').textContent).toContain('Jun 2024')
    expect(window.location.hash).toContain('period=2024-06')
  })

  /**
   * And the neighbouring tab of the same block does not inherit it. The period
   * belongs to the question, so leaving the question has to leave the period
   * behind — a month that followed a visitor from the runs to the catalogue
   * would be the ambient switch back under another name.
   */
  test('leaving the question leaves the period behind', async () => {
    const user = await open('#/quality?tab=period&period=2024-06')
    await user.click(screen.getByRole('button', { name: 'Rules' }))

    expect(window.location.hash).not.toContain('period=')
    expect(screen.queryByLabelText('Checks run in')).toBeNull()
  })
})

/**
 * A SCREEN ASKING AN EARLIER MONTH HAS TO RECONCILE ITSELF, IN ITS OWN
 * SENTENCE.
 *
 * The delivering-entities tab asks a month. Set it to January 2022 and its
 * table has two rows, while the estate as it stands has six — and a reader who
 * has seen the six anywhere else, on the dashboard's sourcing tile or in a
 * figure quoted at them in a meeting, is owed the arithmetic rather than left
 * to wonder which number is wrong.
 *
 * THE OTHER HALF OF THIS TEST USED TO BE THE NAV, AND THE NAV NO LONGER CARRIES
 * A BLOCK FIGURE. It counted the estate as it stands while this screen counted
 * a month, one directly above the other, and the reconciliation was the price
 * of the local control. The four blocks stopped being navigation, so the
 * sentence now carries both figures itself — which is what it always had to do
 * for anybody who scrolled past the nav anyway.
 */
describe('a screen asking an earlier month', () => {
  test('reconciles the month with the estate in the sentence rather than leaving them to contradict', async () => {
    await open('#/sourcing?tab=entities&period=2022-01')

    const caption = screen.getByTestId('caption-entities')
    expect(caption).toHaveTextContent('2 of the 6 entities')
    expect(caption).toHaveTextContent('as at Jan 2022')
    expect(caption).toHaveTextContent(/had not onboarded yet/)
  })
})

describe('a period-scoped figure names its period', () => {
  /**
   * The whole reason this is checkable: every screen that shows a figure
   * belonging to a month prints that month's name beside it. "This period" was
   * the phrasing that made the global switch invisible, and it is the phrasing
   * that has to go with it.
   */
  const PERIOD_SCOPED: readonly [name: string, hash: string][] = [
    ['the dashboard', '#/home'],
    ['requirements', '#/requirements'],
    ['sourcing — registers', '#/sourcing'],
    ['sourcing — delivering entities', '#/sourcing?tab=entities'],
    ['integration — products', '#/integration'],
    ['integration — this period', '#/integration?tab=period'],
    ['quality — rules', '#/quality'],
    ['quality — this period', '#/quality?tab=period'],
    ['quality — coverage', '#/quality?tab=coverage'],
    ['quality — lineage', '#/quality?tab=lineage&node=attribute:gross-carrying-amount'],
    ['explore', '#/explore'],
    ['run', '#/run'],
    ['prove', '#/prove'],
    /*
      And the six actions that arrived with the shell. Run and Prove each ask a
      month, so each of them is exactly the screen this rule exists for; Explore
      asks none, so the rule it has to satisfy is the other one — name the close
      the estate is being read as at, in the sentence, rather than leave a reader
      to work it out from a control that is not there.
    */
    ['requirements — the approval queue', '#/requirements?do=run'],
    ['requirements — the definition as it stood', '#/requirements?do=prove'],
    ['sourcing — the deliveries', '#/sourcing?do=run'],
    ['sourcing — trace to source', '#/sourcing?do=prove'],
    ['sourcing — check availability', '#/sourcing?do=explore'],
    ['integration — the build chain', '#/integration?do=prove'],
  ]

  /*
    Any preposition, not only three of them. This checked `at|in|for` and let
    "requested by this period" through on the Explore screen — the exact
    phrasing this rule exists to catch, four words from a figure a reader
    cannot date.
  */
  test.each(PERIOD_SCOPED)('%s never says "this period" without naming it', async (_name, hash) => {
    await open(hash)
    /*
      No leading word boundary. This was `\bthis period\b`, and a browser found
      what the boundary hid: rendered text runs together in `textContent`, so
      "ProductsThis period" — a tab named for a month somebody picked
      elsewhere — did not match, and neither did the tab beside it. A test that
      is weaker than it reads is worse than no test.
    */
    expect(document.body.textContent).not.toMatch(/this period/i)
  })

  /**
   * AND THE OTHER HALF, WHICH IS THE ONE A BROWSER FOUND AND THE TESTS DID NOT.
   *
   * Saying "this period" is the loud version of the failure. The quiet version
   * is a screen whose every figure is counted as at a close and which names no
   * month at all — the coverage tab counted four figures that way and printed
   * none of them with a date. A reader with no control to look at has nothing
   * to work it out from.
   */
  test.each(PERIOD_SCOPED)('%s names a month somewhere on it', async (_name, hash) => {
    await open(hash)
    expect(document.querySelector('main')!.textContent).toMatch(
      /(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) 20\d\d/,
    )
  })

  test('a screen showing a month’s figures prints the month', async () => {
    await open('#/quality?tab=period')
    expect(screen.getByTestId('caption-pass-rate').textContent).toContain(periodLabel(CURRENT_PERIOD))
  })
})

describe('the session layer still threads a period', () => {
  /**
   * The derivations never had an ambient period and must not acquire one:
   * `estateWith(session)` is the door, and the period goes through it as an
   * argument to the question being asked. A month's run is a genuinely
   * period-bound question, so it still moves.
   */
  test('a genuinely period-bound question still answers differently at two periods', () => {
    const estate = estateWith(EMPTY_SESSION)
    expect(estate.periodRun('2024-06').deviations.length).not.toBe(estate.periodRun('2026-06').deviations.length)
  })

  test('a question about what is, is not period-bound in the first place', () => {
    const estate = estateWith(EMPTY_SESSION)
    expect(estate.lookUp('default', '2024-06').says).toBe(estate.lookUp('default', '2026-06').says)
  })
})

describe('a drawer opened from a screen that asks no period', () => {
  test('dates its figures at the latest close, in words', async () => {
    await open('#/requirements?sel=default-status&period=2022-06')
    const drawer = screen.getByRole('complementary', { name: 'Default status of the instrument' })
    expect(drawer.textContent).toContain(periodLabel(CURRENT_PERIOD))
    expect(drawer.textContent).not.toContain('Jun 2022')
  })
})
