import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { clearUnlock } from '../gate/PasswordGate'
import { parseHash, toHash, DEFAULT_VIEW } from '../routes'
import { ACTIONS, actionsForBlock } from '../model/actions'
import { blocks } from '../model/blocks'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

/**
 * THE TRIGGER IS SOMETHING YOU DO IN A BLOCK, NOT A PLACE YOU GO.
 *
 * There were two axes of navigation — where am I, and what did I come to do —
 * and a visitor had to choose twice before seeing anything. That is one choice
 * too many, and it made one of the four blocks the front door, which the design
 * says none of them is.
 *
 * The nav group is gone. Each block screen carries its own actions, and the
 * four addresses that used to be the group's doors redirect into the block
 * that owns the work rather than failing: links to them have been shared, and
 * this project has already recorded that a shared finding which dies is a
 * finding wasted.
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

describe('the nav', () => {
  test('has no ways-in group', async () => {
    await open('#/home')
    expect(screen.queryByText('Ways in')).toBeNull()

    const nav = screen.getByRole('navigation')
    for (const label of ['Explore', 'Change', 'Run', 'Prove']) {
      expect(within(nav).queryByRole('button', { name: new RegExp(`^${label}`) })).toBeNull()
    }
  })

  /**
   * AND NO BLOCK GROUP EITHER, FOR THE SAME REASON THE WAYS IN WENT.
   *
   * This pinned the opposite until the two entrances arrived: the four blocks
   * stood at the top of the nav, so a visitor picked a part of the estate and
   * then worked out what they were meant to do in it — the same second axis the
   * four triggers above them had been. The blocks are headings over the agent
   * list now. Nothing became unreachable: every one keeps its address, and the
   * dashboard opens all four.
   */
  test('no longer names a block, and still names the front door and the two ways in', async () => {
    await open('#/home')
    const nav = screen.getByRole('navigation', { name: /two ways in/ })

    for (const block of blocks) {
      expect(within(nav).queryByRole('button', { name: new RegExp(block.label.replace(/[&]/g, '\\&')) })).toBeNull()
    }
    expect(within(nav).getByRole('button', { name: /^Start from a situation/ })).toBeInTheDocument()
    expect(within(nav).getByRole('button', { name: /^All agents/ })).toBeInTheDocument()
    expect(within(nav).getByRole('button', { name: /^Home/ })).toBeInTheDocument()
    /*
      *What you decided* used to be asserted here too. It is one of the two
      groups hidden for now — see `SideNav.tsx` — and its address still
      resolves, which `App.test.tsx` pins from a bare link rather than from a
      nav entry that no longer exists.
    */
  })
})

describe('every block carries its actions', () => {
  test.each(blocks.map((block) => [block.label, block.id] as const))(
    '%s lists every one of its own, and nobody else’s',
    async (_label, blockId) => {
      await open(`#/${blockId}`)
      const panel = screen.getByTestId(`block-actions-${blockId}`)

      for (const action of actionsForBlock(blockId)) {
        expect(within(panel).getByText(action.button)).toBeInTheDocument()
      }
      expect(within(panel).getAllByRole('listitem')).toHaveLength(actionsForBlock(blockId).length)

      const others = ACTIONS.filter((action) => action.block !== blockId)
      for (const action of others) expect(within(panel).queryByText(action.button)).toBeNull()
    },
  )

  test('Integration carries three and says why there is no fourth', async () => {
    await open('#/integration')
    const panel = screen.getByTestId('block-actions-integration')

    expect(within(panel).getAllByRole('listitem')).toHaveLength(3)
    expect(panel).toHaveTextContent(/no capability/i)
  })

  /**
   * EVERY ONE OF THE FIFTEEN OPENS NOW, AND NOTHING IS MARKED NOT BUILT.
   *
   * This asserted the opposite while it was true: eleven of the fifteen had no
   * answer behind them and were named, described and tagged rather than drawn
   * as buttons that light up and do nothing. All fifteen are declared to the
   * shell now, so the honest statement is the stronger one — and it is checked
   * as a property of the whole list rather than of the one action that used to
   * be the example, because the next one written without a declaration is the
   * one this needs to catch.
   */
  test('every action in every block opens, and nothing is marked not built yet', async () => {
    for (const block of blocks) {
      cleanup()
      clearUnlock()
      await open(`#/${block.id}`)
      const panel = screen.getByTestId(`block-actions-${block.id}`)

      for (const action of actionsForBlock(block.id)) {
        expect(within(panel).getByRole('button', { name: action.button })).toBeInTheDocument()
      }
      expect(panel).not.toHaveTextContent(/not built yet/i)
    }
  })

  test('an action opens inside the block that owns it', async () => {
    const user = await open('#/quality')
    const panel = screen.getByTestId('block-actions-quality')

    await user.click(within(panel).getByRole('button', { name: 'Assemble the evidence pack' }))
    expect(screen.getByTestId('action-assemble-the-evidence-pack')).toBeInTheDocument()
    expect(window.location.hash).toContain('do=prove')
    expect(window.location.hash).toContain('quality')
  })

  test('and leaving it puts the block back', async () => {
    const user = await open('#/quality?do=prove')
    expect(screen.getByTestId('action-assemble-the-evidence-pack')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Back to Quality/ }))
    expect(screen.queryByTestId('action-assemble-the-evidence-pack')).toBeNull()
    expect(window.location.hash).not.toContain('do=')
  })
})

describe('leaving an open action', () => {
  /**
   * A DESTINATION CHANGE MEANS "TAKE ME THERE", NEVER "TAKE ME TO THE SAME
   * ACTION SOMEWHERE ELSE".
   *
   * The nav carried the open action across, so a visitor inside the
   * requirements block's Explore action who clicked Requirements landed back in
   * the action they were trying to leave — the nav visibly doing nothing, which
   * is worse than the nav being wrong.
   *
   * The nav does not name a block any more, so the test asks the same question
   * of the entries it does name. The rule under test is unchanged and is
   * broader than the entry it was written against: nothing in this nav may
   * carry an open action anywhere.
   */
  test('the nav takes you where it says, not back into the action', async () => {
    const user = await open('#/requirements?do=explore')
    expect(screen.getByTestId('action-search-the-repository')).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: /two ways in/ })
    await user.click(within(nav).getByRole('button', { name: /^All agents/ }))
    expect(screen.queryByTestId('action-search-the-repository')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'All agents' })).toBeInTheDocument()
    expect(window.location.hash).not.toContain('do=')
  })

  test('and it drops what the action was carrying rather than leaving it in the address', async () => {
    const user = await open('#/quality?do=run&path=entity&period=2024-06')
    const nav = screen.getByRole('navigation', { name: /two ways in/ })
    await user.click(within(nav).getByRole('button', { name: /^Start from a situation/ }))

    expect(window.location.hash).not.toContain('path=')
    expect(window.location.hash).not.toContain('period=')
  })
})

/**
 * A WAY THROUGH OUT OF AN ACTION LEAVES THE ACTION.
 *
 * Every action screen offers ways through into the estate — an answer, and the
 * thing behind it. Each of them names a destination, and each has to put the
 * open action down on the way: a visitor who clicked "see it drawn" and stayed
 * on the screen they were trying to leave is the nav visibly doing nothing.
 *
 * Checked as a property of the source rather than by walking ten buttons,
 * because the eleventh is the one that will be written without it.
 */
describe('a way through out of an action', () => {
  test('every destination change inside an action screen puts the action down', () => {
    const root = join(process.cwd(), 'src', 'views', 'triggers')
    const offenders: string[] = []

    for (const name of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
      if (!/\.tsx$/.test(name) || /\.test\.tsx$/.test(name)) continue
      const source = readFileSync(join(root, name), 'utf8')

      /* Every object literal that sets a destination has to settle `do` too. */
      for (const match of source.matchAll(/\{[^{}]*destination: '[a-z-]+'[^{}]*\}/g)) {
        if (!/\bdo: /.test(match[0])) offenders.push(`${name}: ${match[0].replace(/\s+/g, ' ').slice(0, 90)}`)
      }
    }

    expect(offenders).toEqual([])
  })
})

describe('the addresses the nav group used to own', () => {
  test.each([
    ['#/explore', 'requirements', 'explore'],
    ['#/change', 'requirements', 'change'],
    ['#/run', 'quality', 'run'],
    ['#/prove', 'quality', 'prove'],
  ])('%s redirects into the block that owns the work', (hash, destination, trigger) => {
    const view = parseHash(hash)
    expect(view.destination).toBe(destination)
    expect(view.do).toBe(trigger)
  })

  test('and keeps whatever the old address was pointing at', () => {
    const view = parseHash('#/run?path=entity&sel=mainbank&period=2024-06')
    expect(view.destination).toBe('quality')
    expect(view.do).toBe('run')
    expect(view.path).toBe('entity')
    expect(view.selected).toBe('mainbank')
    expect(view.askedPeriod).toBe('2024-06')
  })

  test('an old trigger address renders rather than failing', async () => {
    await open('#/run')
    expect(screen.getByTestId('action-run-the-checks')).toBeInTheDocument()
  })

  /**
   * And one carrying a path lands on the older screen's own path rather than on
   * the action, which is what keeps every one of those readings reachable now
   * that all fifteen actions are declared. A `path=` in the address says "not
   * the shell", on the same rule the intake's three flows already followed.
   */
  test('and one naming a path still lands on that path', async () => {
    await open('#/prove?path=reproduce')
    expect(screen.getByTestId('prove-view')).toBeInTheDocument()
    expect(screen.queryByTestId('action-assemble-the-evidence-pack')).toBeNull()
  })

  test('a trigger that block does not answer is dropped rather than honoured', () => {
    /*
      The same rule the tab follows: `#/integration?do=run` names a trigger that
      block has no answer for, and honouring it would leave the URL claiming a
      screen Integration & Products has never drawn.

      It read `#/sourcing?do=run` and `#/requirements?do=prove` while those two
      were unanswered. They are answered now, and Integration's missing Run is
      the only cell left — which is not an accident of the build order but the
      finding the block exists to make: nothing in the catalogue answers *was it
      built properly this month*.
    */
    expect(parseHash('#/integration?do=run').do).toBeUndefined()
    expect(parseHash('#/quality?do=nonsense').do).toBeUndefined()
  })

  test('the address round-trips', () => {
    const view = { ...DEFAULT_VIEW, destination: 'quality' as const, do: 'prove' as const, path: 'coverage' }
    expect(parseHash(toHash(view))).toEqual(view)
  })

  test('a do left over from another block is not written out', () => {
    expect(toHash({ ...DEFAULT_VIEW, destination: 'integration', do: 'run' })).toBe('#/integration')
  })
})

/**
 * The figures that used to sit beside the four ways in are the counts of what
 * each one has waiting. They belong beside the action they are a count of, not
 * beside a nav group that no longer exists — and the Run count is the one a
 * visitor can move themselves, so it has to stay somewhere they can see it
 * move.
 */
describe('the counts that were beside the nav group', () => {
  test('sit beside the action they count', async () => {
    await open('#/quality')
    const panel = screen.getByTestId('block-actions-quality')
    expect(within(panel).getByTestId('action-count-run-the-checks').textContent).toMatch(/\d/)
  })

  test('an action with nothing waiting carries no figure rather than a nought', async () => {
    await open('#/integration')
    const panel = screen.getByTestId('block-actions-integration')
    expect(within(panel).queryByTestId(/^action-count-/)).toBeNull()
  })
})
