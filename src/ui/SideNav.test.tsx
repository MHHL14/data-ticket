import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SideNav } from './SideNav'
import { DEFAULT_VIEW } from '../routes'
import { capabilitiesToBuild } from '../model/capabilities'
import { initiatives } from '../model/initiatives'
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

  test('offers the three destinations underneath', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /To be built/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Architecture/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Initiatives/ })).toBeInTheDocument()
  })

  test('the to-be-built count is the number of capabilities that have to be built', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /To be built/ })).toHaveTextContent(String(capabilitiesToBuild().length))
  })

  test('the initiatives count is the number of initiatives', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /Initiatives/ })).toHaveTextContent(String(initiatives.length))
  })

  /**
   * The same rule the counted entries live under. A figure beside Architecture
   * would have to be a count of something the screen behind it shows, and that
   * screen is a drawing rather than a list — so there is nothing there to
   * count, and a number invented to fill the space costs every counted figure
   * in the environment its credibility.
   */
  test('shows no invented number beside a destination where a count would mean nothing', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /Architecture/ })).not.toHaveTextContent(/\d/)
  })

  test('names the group, so the three read as one thing rather than three more places', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByText('Underneath')).toBeInTheDocument()
  })

  test('marks the destination the visitor is on, wherever it sits', () => {
    render(<SideNav view={{ ...DEFAULT_VIEW, destination: 'architecture' }} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /Architecture/ })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: /All agents/ })).not.toHaveAttribute('aria-current')
  })

  test('going underneath clears the selection, as changing destination does', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SideNav view={{ ...DEFAULT_VIEW, selected: 'default-status' }} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /To be built/ }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ destination: 'to-be-built', selected: null }))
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
      [/To be built/, 'capabilities still to build'],
      [/Initiatives/, 'initiatives'],
      [/What you decided/, 'decisions you have taken'],
    ]

    for (const [label, counts] of named) {
      const entry = screen.getByRole('button', { name: label })
      expect(entry).toHaveAccessibleName(new RegExp(`\\d+ ${counts}$`))
      expect(entry).toHaveAttribute('title', expect.stringContaining(counts))
    }
  })

  /** And the two that count nothing name nothing, rather than naming a nought. */
  test('the entries with nothing to count carry no name for it', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)

    for (const label of [/Architecture/, /^Home$/]) {
      expect(screen.getByRole('button', { name: label })).not.toHaveAttribute('title')
    }
  })
})
