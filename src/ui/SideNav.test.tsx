import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SideNav } from './SideNav'
import { DEFAULT_VIEW } from '../routes'
import { blocks } from '../model/blocks'
import { situations } from '../model/situations'
import { agents } from '../model/agents'

describe('SideNav', () => {
  /**
   * TWO WAYS IN, AND THE NAV OFFERS EXACTLY THOSE TWO.
   *
   * A third entry in this group would be a third answer to *how do I begin*,
   * and the whole argument of the design is that there are two: a chain of
   * agents working in turn, or one agent on its own. The group is asserted by
   * its contents rather than by a count of buttons somewhere on the screen,
   * because what matters is which two.
   */
  test('offers the two ways in, and only those two', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    const group = screen.getByRole('list', { name: 'Start here' })
    const entries = within(group).getAllByRole('button')

    expect(entries).toHaveLength(2)
    expect(entries[0]).toHaveTextContent('Start from a situation')
    expect(entries[1]).toHaveTextContent('All agents')
  })

  /**
   * THE FOUR BLOCKS STOPPED BEING NAVIGATION.
   *
   * They were the second axis a visitor had to choose on — pick a part of the
   * estate, then work out what you were meant to do in it — and they are
   * headings above the agent list now. The estate is not hidden; it is simply
   * no longer the first question. The addresses are untouched, which
   * `App.test.tsx` pins, and the dashboard still opens each of the four.
   */
  test('no entry in the nav names a block any more', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)

    for (const block of blocks) {
      expect(screen.queryByRole('button', { name: new RegExp(block.label) })).toBeNull()
    }
    expect(screen.queryByText('The estate')).toBeNull()
  })

  /**
   * EIGHT AND TWELVE, COUNTED RATHER THAN TYPED.
   *
   * These two figures are how the whole way in is described, and a literal in
   * the nav would go on saying eight for exactly as long as it took somebody
   * to declare a ninth situation. Every other figure in this nav is counted at
   * render for the same reason.
   */
  test('the two figures are counted from the model', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /Start from a situation/ })).toHaveTextContent(String(situations.length))
    expect(screen.getByRole('button', { name: /All agents/ })).toHaveTextContent(String(agents().length))
  })

  test('going to an entrance clears the selection, as changing destination always has', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SideNav view={{ ...DEFAULT_VIEW, selected: 'default-status' }} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /All agents/ }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ destination: 'agents', selected: null }))
  })

  /**
   * TWO GROUPS ARE HIDDEN FOR NOW, AND THAT IS WHAT THIS PINS.
   *
   * *Underneath* — To be built · Architecture · Initiatives — and *Where you
   * came out* stood below the two entrances until the owner asked for them to
   * be hidden, so that the nav reads as the plan's own wording: Home, and the
   * two ways in. These tests used to assert those entries existed, their
   * counts, and that clicking one cleared the selection; every one of them now
   * asserts something the screen does not do.
   *
   * So they are replaced by the two claims that are true. **What is drawn**:
   * the front door and the two entrances, and nothing else — asked by
   * enumerating the buttons rather than by naming absences one at a time,
   * because a third entry appearing is exactly the regression worth catching
   * and a list of `queryByRole(...).toBeNull()` would never see it.
   *
   * **What still resolves**: the four addresses, which is not this file's
   * question — a nav that does not point somewhere cannot be asked whether the
   * somewhere is still there — and is pinned in `App.test.tsx`, where the app
   * that renders those screens is under test.
   */
  test('draws the front door and the two ways in, and nothing else', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    const nav = screen.getByRole('navigation', { name: 'The two ways in' })

    const labels = within(nav)
      .getAllByRole('button')
      .map((button) => button.querySelector('.shell__block-label')?.textContent)
      .filter((label) => label !== undefined)

    expect(labels).toEqual(['Home', 'Start from a situation', 'All agents'])
  })

  /** And the headings those two groups were set apart under go with them. */
  test('names no group but the one that is left', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)

    expect(screen.getByText('Start here')).toBeInTheDocument()
    expect(screen.queryByText('Underneath')).toBeNull()
    expect(screen.queryByText('Where you came out')).toBeNull()
  })

  /**
   * BARE NUMBERS OVER DIFFERENT POPULATIONS, AND NOTHING BESIDE THEM SAYING
   * WHICH.
   *
   * The two at the top are the sharpest case this nav has ever held: 8 and 12,
   * one above the other, and both of them about agents. A reader who cannot
   * see the screen hears them as one population counted two ways unless the
   * noun says otherwise — and the difference between them is the entire design.
   * It stays a bare number on the screen, because the nav was cut back to
   * labels and figures on purpose; what it carries is the noun, for anybody
   * hovering and for everybody listening.
   */
  test('every counted entry names the population it counts', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)

    const named: [RegExp, string][] = [
      [/Start from a situation/, 'situations, each a chain of agents working in turn'],
      [/All agents/, 'agents you can run on their own'],
    ]

    for (const [label, counts] of named) {
      const entry = screen.getByRole('button', { name: label })
      expect(entry).toHaveAccessibleName(new RegExp(`\\d+ ${counts}$`))
      expect(entry).toHaveAttribute('title', expect.stringContaining(counts))
    }
  })

  /** And the one that counts nothing names nothing, rather than naming a nought. */
  test('the entries with nothing to count carry no name for it', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)

    expect(screen.getByRole('button', { name: /^Home$/ })).not.toHaveAttribute('title')
  })
})
