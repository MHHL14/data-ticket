import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RequirementsView } from './RequirementsView'
import { DEFAULT_VIEW } from '../routes'

describe('RequirementsView', () => {
  test('shows the requirement total and the unique attribute count', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByText(/558 requirements/)).toBeInTheDocument()
    expect(screen.getByText(/unique attributes/)).toBeInTheDocument()
  })

  test('renders a row per attribute', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const table = screen.getByRole('table')
    expect(within(table).getByText('Default status of the instrument')).toBeInTheDocument()
  })

  test('filters rows by the query', () => {
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'default status' }} onChange={() => {}} />)
    const table = screen.getByRole('table')
    expect(within(table).getByText('Default status of the instrument')).toBeInTheDocument()
    expect(within(table).queryByText('Counterparty sector')).not.toBeInTheDocument()
  })

  test('says so when nothing matches, and offers the way on', () => {
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'zzzz-nothing' }} onChange={() => {}} />)
    expect(screen.getByText(/No attribute matches/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Start a request/ })).toBeInTheDocument()
  })

  test('selecting a row reports it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<RequirementsView view={DEFAULT_VIEW} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /Default status of the instrument/ }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ selected: 'default-status' }))
  })

  test('marks an attribute whose term carries a conflict', () => {
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'default status' }} onChange={() => {}} />)
    expect(screen.getByText('Conflict')).toBeInTheDocument()
  })

  test('marks an attribute with no term at all', () => {
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'legacy risk' }} onChange={() => {}} />)
    expect(screen.getByText('No term')).toBeInTheDocument()
  })

  test('the coverage column does not report the same figure for every row', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const cells = screen.getAllByTestId('coverage-cell').map((cell) => cell.textContent)
    expect(new Set(cells).size).toBeGreaterThan(3)
  })
})
