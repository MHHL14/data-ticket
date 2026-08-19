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

  test('marks the current block', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /Requirements & Definitions/ })).toHaveAttribute('aria-current', 'page')
  })

  test('changing block clears the selection', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Shell view={{ ...DEFAULT_VIEW, selected: 'default-status' }} onChange={onChange}><p>body</p></Shell>)

    await user.click(screen.getByRole('button', { name: /Sourcing/ }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ block: 'sourcing', selected: null }))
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
