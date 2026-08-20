import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { clearUnlock } from '../gate/PasswordGate'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

/** Every screen and every piece of shell, tests excluded. */
function sourceFiles(): string[] {
  const root = join(process.cwd(), 'src')
  const found = [join(root, 'App.tsx')]

  for (const directory of ['views', 'ui', 'gate']) {
    for (const name of readdirSync(join(root, directory), { recursive: true, encoding: 'utf8' })) {
      if (!/\.tsx?$/.test(name) || /\.test\.tsx?$/.test(name)) continue
      found.push(join(root, directory, name))
    }
  }

  return found
}

/**
 * EMPTY, NO RESULT, UNKNOWN, FAILED — AND NOWHERE A BLANK PANEL.
 *
 * The drawers are audited object by object in `fourQuestions.test.tsx`. This is
 * the same rule asked of the screens: every route a visitor can reach, in the
 * ordinary state and in the awkward ones, with nothing drawn that has nothing
 * in it.
 *
 * **There is no loading state, and that is a fact rather than an omission.**
 * Nothing in this environment is fetched. Every figure is counted from a
 * deterministic generator at the moment it is shown, so there is no moment
 * between asking and knowing for a spinner to occupy — and a spinner that
 * never spins is a lie about how the thing works. The one asynchronous
 * boundary in the whole product is reading a session file the visitor chose,
 * which is why the failure of *that* is tested below and nothing else's is.
 */

const CONTAINERS = 'ol, ul, table tbody, dl'

async function open(hash: string) {
  const user = userEvent.setup()
  window.location.hash = hash
  const { container } = render(<App />)
  await user.type(screen.getByLabelText('Password'), 'abn')
  await user.click(screen.getByRole('button', { name: 'Enter' }))
  return { user, container }
}

/** Every list, table body and definition list on the screen that has nothing in it. */
function hollow(container: HTMLElement): string[] {
  return [...container.querySelectorAll(CONTAINERS)]
    .filter((element) => element.children.length === 0)
    .map((element) => `<${element.tagName.toLowerCase()} class="${element.className}">`)
}

/** Every route a visitor can reach without deciding anything. */
const ROUTES: readonly [name: string, hash: string][] = [
  ['home', '#/home'],
  ['requirements', '#/requirements'],
  ['sourcing — registers', '#/sourcing'],
  ['sourcing — delivering entities', '#/sourcing?tab=entities'],
  ['integration — products', '#/integration'],
  ['integration — the monthly rebuild', '#/integration?tab=period'],
  ['quality — rules', '#/quality'],
  ['quality — this period', '#/quality?tab=period'],
  ['quality — coverage', '#/quality?tab=coverage'],
  ['quality — lineage', '#/quality?tab=lineage&node=attribute:gross-carrying-amount'],
  ['requirements — the Explore action', '#/requirements?do=explore'],
  ['requirements — the Change action', '#/requirements?do=change'],
  ['quality — the Run action', '#/quality?do=run'],
  ['quality — the Prove action', '#/quality?do=prove'],
  ['to be built', '#/to-be-built'],
  ['architecture', '#/architecture'],
  ['initiatives', '#/initiatives'],
  ['what you decided', '#/decided'],
  ['where these numbers come from', '#/requirements?about=1'],
]

/**
 * The far edge of the record: the month it opens. Most of the estate is thin
 * there — four entities have not onboarded, most rules are not in force,
 * almost nothing has been assured — so it is where a screen with nothing to
 * draw draws nothing.
 */
const THE_RECORD_OPENS = 'period=2022-01'

describe('nowhere a blank panel', () => {
  beforeEach(() => {
    clearUnlock()
    window.location.hash = ''
    window.localStorage.clear()
  })

  test.each(ROUTES)('%s draws nothing empty', async (_name, hash) => {
    const { container } = await open(hash)
    expect(hollow(container)).toEqual([])
  })

  test.each(ROUTES)('%s draws nothing empty at the opening of the record', async (_name, hash) => {
    const { container } = await open(hash + (hash.includes('?') ? '&' : '?') + THE_RECORD_OPENS)
    expect(hollow(container)).toEqual([])
  })

  /**
   * NO RESULT IS NOT THE SAME CLAIM AS EMPTY.
   *
   * "There is nothing here" and "nothing here matches what you typed" are
   * different statements about the estate, and a screen that gives the first
   * when it means the second is making a claim the estate contradicts. Every
   * screen with a search box has to be able to tell them apart.
   */
  test.each([
    ['requirements', '#/requirements'],
    ['sourcing', '#/sourcing'],
    ['integration', '#/integration'],
    ['quality', '#/quality'],
  ])('%s says what it did not find rather than what it does not have', async (_name, hash) => {
    const { container } = await open(`${hash}?q=zzzzznothingmatchesthis`)

    const empty = screen.getByTestId('empty')
    expect(empty.textContent?.trim().length ?? 0).toBeGreaterThan(20)
    expect(empty).toHaveTextContent(/zzzzznothingmatchesthis/)
    expect(hollow(container)).toEqual([])
  })

  /**
   * UNKNOWN. An address outlives the thing it pointed at, which is what
   * addresses do — they are typed, truncated, forwarded and hand-edited. The
   * screen says so rather than opening the wrong drawer or none at all.
   */
  test('an id the block does not hold says so above the full list', async () => {
    await open('#/requirements?sel=nothing-carries-this-id')

    const notice = screen.getByTestId('unknown-selection')
    expect(notice).toHaveTextContent('nothing-carries-this-id')
    expect(notice).toHaveTextContent(/nothing has gone wrong/i)
    expect(screen.getByRole('table', { name: 'Attributes in the estate' })).toBeInTheDocument()
  })

  test('a destination that does not exist lands somewhere real rather than blank', async () => {
    await open('#/no-such-place')
    /*
      The default destination is the dashboard rather than the requirements
      block. The rule is unchanged: an address naming nothing lands on a real
      screen rather than on a blank one.
    */
    expect(screen.getByRole('heading', { name: /Four blocks/, level: 1 })).toBeInTheDocument()
  })

  /**
   * FAILED — the one failure a visitor can actually cause.
   *
   * Reading a session file is the only asynchronous thing in the product, and
   * a file that is not a session is the only way a visitor can hand it
   * something it cannot use. It used to say nothing at all: the environment
   * silently kept the session it had, and the visitor was left unable to tell
   * whether the import had failed, whether the file was empty, or whether they
   * had clicked the wrong thing. Three different situations, one identical
   * absence of feedback.
   */
  describe('a session file that cannot be read', () => {
    async function importFile(contents: string) {
      const { user } = await open('#/requirements')
      const file = new File([contents], 'not-a-session.json', { type: 'application/json' })
      await user.upload(screen.getByLabelText('Import'), file)
      return user
    }

    test('says so, and says what the file would have to be', async () => {
      await importFile('this is not json at all')

      const said = await screen.findByTestId('import-said')
      expect(said).toHaveTextContent(/not-a-session\.json/)
      expect(said).toHaveTextContent(/could not be read/i)
      /* And why, so nobody tries the same file twice. */
      expect(said).toHaveTextContent(/not JSON/i)
    })

    test('leaves the session it had rather than quietly emptying it', async () => {
      await importFile('{"version":99,"decisions":[],"requests":[]}')

      expect(await screen.findByTestId('import-said')).toBeInTheDocument()
      expect(screen.getByTestId('session-count')).toHaveTextContent('Nothing decided yet')
    })

    test('and a file that can be read says what came in', async () => {
      await importFile('{"version":1,"decisions":[],"requests":[],"demands":[]}')

      const said = await screen.findByTestId('import-said')
      expect(said).toHaveTextContent(/read/i)
      expect(said).not.toHaveTextContent(/could not be read/i)
    })
  })

  /**
   * And the claim the top of this file makes, kept honest rather than asserted.
   *
   * There is no loading state because **nothing is fetched**: no request goes
   * out, no module is loaded on demand, and every figure is counted from a
   * deterministic generator at the moment it is shown. A screen that one day
   * did wait on something outside itself and did not say so would be a blank
   * panel with a good excuse, so the property is scanned for rather than
   * remembered.
   */
  test('nothing is fetched, which is why there is no loading state', () => {
    cleanup()
    const fetching: string[] = []

    for (const file of sourceFiles()) {
      const source = readFileSync(file, 'utf8')
      const where = file.replace(join(process.cwd(), 'src'), '')

      for (const pattern of [/\bfetch\s*\(/, /XMLHttpRequest/, /\bimport\s*\(/]) {
        if (pattern.test(source)) fetching.push(`${where} — ${pattern.source}`)
      }
    }

    expect(fetching).toEqual([])
  })

  /**
   * SCHEDULING FOR LATER IS A DIFFERENT CLAIM, AND IT USED TO BE THE SAME ONE.
   *
   * This test scanned for `setTimeout` alongside `fetch` and called both
   * "waiting", on the reasoning that a timer in a screen is a loading state
   * wearing a different coat. That reasoning was right while the environment
   * only read; it is wrong now that it also works, and pretending otherwise
   * would have meant either a shell whose agents finish before a visitor can
   * see that there were four of them, or a rule quietly ignored.
   *
   * So the two claims are separated. **Nothing is fetched** is absolute, above,
   * and has no exemptions at all — the one asynchronous boundary in the product,
   * reading a session file the visitor picked, is an await on a File they
   * already hold and matches none of those patterns, which is why the exemption
   * that used to be written for it turns out never to have been needed.
   *
   * **Nothing is scheduled** has exactly one exemption, named here with what it
   * is: the pacing of a sequence a person is meant to watch. It is not waiting
   * on anything — the shell's whole answer is computed before the first agent
   * reports, which `Action.test.tsx` pins by running it at nought pace and
   * getting the complete answer back.
   */
  test('and the only thing scheduled for later is named, with what it is', () => {
    cleanup()
    const scheduling: string[] = []

    for (const file of sourceFiles()) {
      if (!/setTimeout|setInterval/.test(readFileSync(file, 'utf8'))) continue
      scheduling.push(file.replace(join(process.cwd(), 'src'), ''))
    }

    /* The agents report one after another, because four at once is a flash. */
    expect(scheduling.sort()).toEqual(['/ui/Action.tsx'])
  })
})
