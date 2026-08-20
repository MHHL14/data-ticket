import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Shell } from './Shell'
import { DEFAULT_VIEW } from '../routes'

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

  test('lists the four blocks', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /Requirements & Definitions/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Sourcing/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Integration & Products/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Quality, Controls & Lineage/ })).toBeInTheDocument()
  })

  /**
   * A figure nobody wrote down is the whole promise of this environment. A
   * block with no model behind it yet shows a dash rather than a number
   * somebody typed, because a hardcoded count on a screen that cannot
   * account for it is exactly what costs the rest of the numbers their
   * credibility.
   */
  /*
    This named Integration until Integration had a model behind it to count.
    All four blocks now carry a counted figure, and the destination that still
    shows a dash is Architecture — a drawing rather than a list, with no single
    population a number could be counting. The rule under test is unchanged.
  */
  test('shows no invented number beside a destination with nothing to count', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    const architecture = screen.getByRole('button', { name: /Architecture/ })
    expect(architecture).not.toHaveTextContent(/\d/)
  })

  test('counts the blocks that have something to count', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /Sourcing/ })).toHaveTextContent('6')
  })

  /*
    The default view is the dashboard rather than the requirements block now,
    so the rule is checked against a block a visitor is actually in. The rule
    itself is unchanged: the nav marks where you are, and it must never mark
    somewhere you are not.
  */
  test('marks the current block', () => {
    render(<Shell view={{ ...DEFAULT_VIEW, destination: 'requirements' }} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /Requirements & Definitions/ })).toHaveAttribute('aria-current', 'page')
  })

  test('marks the front door when that is where the visitor is', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /^Home/ })).toHaveAttribute('aria-current', 'page')
  })

  test('changing block clears the selection', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Shell view={{ ...DEFAULT_VIEW, selected: 'default-status' }} onChange={onChange}><p>body</p></Shell>)

    await user.click(screen.getByRole('button', { name: /Sourcing/ }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ destination: 'sourcing', selected: null }))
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
