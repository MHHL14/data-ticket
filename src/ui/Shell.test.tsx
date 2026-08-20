import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Shell } from './Shell'
import { DEFAULT_VIEW } from '../routes'

describe('Shell', () => {
  test('names the product and the period', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByText('Finance & Risk Data Ecosystem')).toBeInTheDocument()
    expect(screen.getByLabelText('Reporting period')).toHaveValue('2026-06')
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

  test('reports a period change', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Shell view={DEFAULT_VIEW} onChange={onChange}><p>body</p></Shell>)

    await user.selectOptions(screen.getByLabelText('Reporting period'), '2024-06')
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ period: '2024-06' }))
  })

  test('offers all fifty-four periods, newest first', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    const options = screen.getAllByRole('option')
    expect(options).toHaveLength(54)
    expect(options[0]).toHaveTextContent('Jun 2026')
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
