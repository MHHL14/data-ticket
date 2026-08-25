import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Shell } from './Shell'
import { DEFAULT_VIEW } from '../routes'
import { blocks } from '../model/blocks'
import { situations } from '../model/situations'
import { agents } from '../model/agents'

describe('Shell', () => {
  /*
    THE PERIOD SWITCH IS NOT IN THE CHROME, AND THAT IS THE POINT.

    Three tests here pinned it: that the bar named it, that changing it
    reported a new view, and that it offered all fifty-four months. Everything
    they asserted was true and the control was the problem — sitting above
    every screen it made all of them read as the state of one month, when the
    estate is not period-bound at all. The month lives inside the five
    questions that have one now; `ui/period.test.tsx` pins that it is gone from
    here, that those five ask it in their own words, and that a link carrying
    an old `period=` still resolves.
  */
  test('names the product and carries no period', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByText('Finance & Risk Data Ecosystem')).toBeInTheDocument()
    expect(screen.queryByLabelText('Reporting period')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  /*
    THIS LISTED THE FOUR BLOCKS UNTIL THE TWO ENTRANCES ARRIVED.

    The four were the top of the nav, so a visitor picked a part of the estate
    before they had been offered anything to do in it — the same second axis the
    four triggers above them had been, one layer down. The nav offers the two
    shapes a problem arrives in instead, and the blocks are the headings over
    the agent list. They are still addressable and the dashboard still opens
    all four; `App.test.tsx` pins both.
  */
  test('offers the two ways in', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /Start from a situation/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /All agents/ })).toBeInTheDocument()

    for (const block of blocks) {
      expect(screen.queryByRole('button', { name: new RegExp(block.label) })).toBeNull()
    }
  })

  /**
   * A figure nobody wrote down is the whole promise of this environment. A
   * block with no model behind it yet shows a dash rather than a number
   * somebody typed, because a hardcoded count on a screen that cannot
   * account for it is exactly what costs the rest of the numbers their
   * credibility.
   */
  /*
    This named Integration until Integration had a model behind it to count,
    and then Architecture — a drawing rather than a list, with no single
    population a number could be counting. Architecture is one of the entries
    hidden for now, so the entry that still shows a dash is the front door:
    the dashboard's tiles carry the counts of the four blocks, and repeating
    one of them here would be a figure over no population of its own. The rule
    under test has not moved, only the entry it is asked of.
  */
  test('shows no invented number beside a destination with nothing to count', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /^Home/ })).not.toHaveTextContent(/\d/)
  })

  test('counts what each entry has to count, from the model rather than from a literal', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /Start from a situation/ })).toHaveTextContent(String(situations.length))
    expect(screen.getByRole('button', { name: /All agents/ })).toHaveTextContent(String(agents().length))
  })

  /*
    The rule is unchanged and only the entry it is checked against has moved:
    the nav marks where you are, and it must never mark somewhere you are not.
    It was checked against a block until the blocks left the nav.
  */
  test('marks the destination the visitor is on', () => {
    render(<Shell view={{ ...DEFAULT_VIEW, destination: 'agents' }} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /All agents/ })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: /Start from a situation/ })).not.toHaveAttribute('aria-current')
  })

  test('marks the front door when that is where the visitor is', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /^Home/ })).toHaveAttribute('aria-current', 'page')
  })

  test('changing destination clears the selection', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Shell view={{ ...DEFAULT_VIEW, selected: 'default-status' }} onChange={onChange}><p>body</p></Shell>)

    await user.click(screen.getByRole('button', { name: /All agents/ }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ destination: 'agents', selected: null }))
  })

  test('renders its children', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByText('body')).toBeInTheDocument()
  })

  test('states that the environment is synthetic', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByText(/Synthetic environment/i)).toBeInTheDocument()
  })
})
