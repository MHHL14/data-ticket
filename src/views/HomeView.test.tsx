import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { BlockTile, HomeView } from './HomeView'
import { homeTiles } from '../derive/home'
import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION } from '../model/session'
import { SessionProvider } from '../ui/SessionContext'
import { SideNav } from '../ui/SideNav'
import { DEFAULT_VIEW, type ViewState } from '../routes'
import { blocks } from '../model/blocks'
import { ACTIONS, actionsForBlock } from '../model/actions'
import { CURRENT_PERIOD, periodLabel } from '../model/periods'

/**
 * THE FRONT DOOR.
 *
 * A visitor arriving here should be able to do something rather than only go
 * somewhere. The tests below check the three things a tile has to carry — how
 * big the block is, what is wrong with it, and what you can do about that —
 * and the one thing it must not do, which is draw an empty box where it has
 * nothing to report.
 */

const AT: ViewState = { ...DEFAULT_VIEW, destination: 'home' }

function Harness({ start, onChange }: { start: ViewState; onChange?: (next: ViewState) => void }) {
  const [view, setView] = useState(start)

  return (
    <SessionProvider storage={null}>
      <HomeView
        view={view}
        onChange={(next) => {
          setView(next)
          onChange?.(next)
        }}
      />
    </SessionProvider>
  )
}

function renderHome(start: ViewState = AT, onChange?: (next: ViewState) => void) {
  render(<Harness start={start} onChange={onChange} />)
}

function tile(blockId: string): HTMLElement {
  return screen.getByTestId(`tile-${blockId}`)
}

describe('the four tiles', () => {
  /**
   * THE FRONT DOOR SAYS EACH THING ONCE.
   *
   * *Counted at the moment it is shown* and *nothing here is stored* are the
   * side nav's own sentence, carried on every screen in the environment, and
   * the first-visit note repeats both in its lead. The caption over the four
   * blocks said them a third time, so a reader arriving cold met one claim
   * three times before reaching a figure. Cutting the element rather than
   * rewriting it shorter is this project's own standing rule, and this is the
   * screen it has been given about most often.
   *
   * Asked of the whole screen rather than of the caption, so that moving the
   * sentence somewhere else on this page does not pass.
   */
  test('says nothing twice about how its figures are counted', () => {
    render(
      <SessionProvider storage={null}>
        {/* The nav as well, because it carries the sentence on every screen there is. */}
        <SideNav view={AT} onChange={() => {}} />
        <HomeView view={AT} onChange={() => {}} />
      </SessionProvider>,
    )
    const said = document.body.textContent ?? ''

    for (const claim of ['counted at the moment it is shown', 'Nothing here is stored']) {
      expect(said.split(claim).length - 1, claim).toBeLessThanOrEqual(1)
    }
  })

  test('there are four, one per block, each named', () => {
    renderHome()
    expect(screen.getAllByTestId(/^tile-/)).toHaveLength(4)
    for (const block of blocks) expect(within(tile(block.id)).getByRole('heading', { name: block.label })).toBeInTheDocument()
  })

  test('every tile carries counted figures', () => {
    renderHome()
    for (const block of blocks) {
      const figures = within(tile(block.id)).getByTestId(`figures-${block.id}`)
      expect(figures.querySelectorAll('dt').length).toBeGreaterThan(0)
      for (const value of figures.querySelectorAll('dt')) expect(value.textContent).toMatch(/\d/)
    }
  })

  /**
   * The dashboard has no period control, so every figure on it has to say
   * which month it belongs to. A reader who cannot see a switch must never be
   * left working out which close they are looking at.
   */
  test('it names the month its figures were counted at', () => {
    renderHome()
    expect(screen.getAllByText(new RegExp(periodLabel(CURRENT_PERIOD)))[0]).toBeInTheDocument()
  })
})

describe('what needs attention', () => {
  test('every tile that has something wrong says what, with a number', () => {
    renderHome()
    for (const block of blocks) {
      const attention = within(tile(block.id)).getByTestId(`attention-${block.id}`)
      expect(attention.textContent).toMatch(/\d/)
    }
  })

  /**
   * February 2022: two entities onboarded, both on time, both complete,
   * against agreements that had not yet drifted. Nothing in Sourcing is wrong,
   * and the tile says so rather than drawing an empty list — a box with
   * nothing in it tells a reader nothing about whether anybody looked.
   */
  test('a block with nothing wrong says so rather than rendering an empty slot', () => {
    /*
      The dashboard asks no period, so this state cannot be reached by driving
      the screen — it belongs to a month in which nothing in Sourcing had gone
      wrong yet. The tile is the unit the sentence belongs to, so it is
      rendered directly with the tile the derivation produces for that month.
    */
    const quiet = homeTiles(estateWith(EMPTY_SESSION), '2022-02').find((candidate) => candidate.block.id === 'sourcing')!
    expect(quiet.attention).toEqual([])

    render(<BlockTile tile={quiet} period="2022-02" onOpen={() => {}} />)
    const attention = screen.getByTestId('attention-sourcing')
    expect(attention).toHaveTextContent(/Nothing here needs attention as at Feb 2022/i)
    expect(attention.querySelector('ul')).toBeNull()
  })
})

describe('what you can do', () => {
  test('every one of the fifteen actions is named on its block’s tile', () => {
    renderHome()
    for (const action of ACTIONS) {
      expect(within(tile(action.block)).getByRole('button', { name: action.button })).toBeInTheDocument()
    }
  })

  test('Integration carries three actions, not four', () => {
    renderHome()
    const actions = within(tile('integration')).getByTestId('actions-integration')
    expect(actions.querySelectorAll('li')).toHaveLength(3)
    expect(actions).toHaveTextContent(/no capability|nothing answers/i)
  })

  /**
   * An action with a screen behind it opens it. The eleven without one lead to
   * the block, where they are named and marked as not built — a tile button
   * that named the work and then went somewhere else would be the tile saying
   * one thing and doing another, on the first screen a visitor sees.
   */
  test('an action with a screen behind it opens it, in its block', async () => {
    const user = userEvent.setup()
    const seen: ViewState[] = []
    renderHome(AT, (next) => seen.push(next))

    await user.click(within(tile('quality')).getByRole('button', { name: 'Run the checks' }))
    expect(seen.at(-1)).toMatchObject({ destination: 'quality', selected: null, do: 'run' })
  })

  test('an action nothing answers yet leads to the block that names it', async () => {
    const user = userEvent.setup()
    const seen: ViewState[] = []
    renderHome(AT, (next) => seen.push(next))

    await user.click(within(tile('sourcing')).getByRole('button', { name: 'Check availability' }))
    expect(seen.at(-1)).toMatchObject({ destination: 'sourcing', selected: null, do: undefined })
  })

  test('the block name leads to the block', async () => {
    const user = userEvent.setup()
    const seen: ViewState[] = []
    renderHome(AT, (next) => seen.push(next))

    await user.click(screen.getByRole('button', { name: /^Open Sourcing/ }))
    expect(seen.at(-1)).toMatchObject({ destination: 'sourcing', selected: null })
  })

  test('every action on a tile belongs to that block', () => {
    renderHome()
    for (const block of blocks) {
      const actions = within(tile(block.id)).getByTestId(`actions-${block.id}`)
      expect(actions.querySelectorAll('li')).toHaveLength(actionsForBlock(block.id).length)
    }
  })
})
