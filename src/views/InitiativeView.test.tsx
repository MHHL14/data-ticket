import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InitiativeView } from './InitiativeView'
import { DEFAULT_VIEW } from '../routes'
import { initiatives } from '../model/initiatives'
import { capabilities, ownedCapabilities, unownedCapabilities } from '../model/capabilities'
import { crossingsOfPlace, crossingsOfSequence, initiativeSummaries } from '../derive/initiatives'

const view = { ...DEFAULT_VIEW, destination: 'initiatives' as const }

describe('InitiativeView', () => {
  test('lists the four initiatives with their owners', () => {
    render(<InitiativeView view={view} onChange={() => {}} />)
    for (const initiative of initiatives) {
      expect(screen.getByText(initiative.name)).toBeInTheDocument()
      expect(screen.getAllByText(initiative.owner).length).toBeGreaterThan(0)
    }
  })

  test('shows the block that no initiative covers', () => {
    render(<InitiativeView view={view} onChange={() => {}} />)
    expect(screen.getByTestId('uncovered-blocks')).toHaveTextContent(/Integration/)
  })

  test('shows the capabilities that belong to no initiative', () => {
    render(<InitiativeView view={view} onChange={() => {}} />)
    expect(screen.getByTestId('unowned-capabilities')).toHaveTextContent(String(unownedCapabilities().length))
  })

  /**
   * "25 of the 30 … the other 5" is one partition read from both ends, and the
   * caption used to compute the two ends two different ways: the first as a sum
   * of each initiative's own count, the second off the capabilities nobody
   * carries. They agree only while no capability has two owners.
   */
  test('the caption counts the carried and the unowned off one partition', () => {
    render(<InitiativeView view={view} onChange={() => {}} />)
    const caption = screen.getByRole('heading', { level: 1 }).parentElement!

    expect(caption).toHaveTextContent(`${ownedCapabilities().length} of the ${capabilities.length} capabilities`)
    expect(caption).toHaveTextContent(`The other ${unownedCapabilities().length} belong to nobody`)
    expect(ownedCapabilities().length + unownedCapabilities().length).toBe(capabilities.length)
  })

  test('shows where an initiative crosses into another block', () => {
    render(<InitiativeView view={view} onChange={() => {}} />)
    expect(screen.getByTestId('crossings')).toHaveTextContent(/availability/i)
  })

  test('every figure is counted, so an initiative with nothing to build says zero rather than being absent', () => {
    render(<InitiativeView view={view} onChange={() => {}} />)
    expect(screen.getAllByTestId('initiative-row')).toHaveLength(initiatives.length)
  })

  /**
   * The crossings are derived rather than listed, and the screen has to show
   * every one the derivation finds — including the ones the August owner
   * conversations never recorded. A screen showing a fixed two would be a
   * screen that stops being true the first time somebody adds a dependency.
   */
  test('shows every crossing the model turns up, not only the two that were written down', () => {
    render(<InitiativeView view={view} onChange={() => {}} />)
    const rows = within(screen.getByTestId('crossings')).getAllByTestId('crossing')

    expect(rows).toHaveLength(crossingsOfPlace().length + crossingsOfSequence().length)
    expect(rows.length).toBeGreaterThan(2)
  })

  /**
   * The sharpest of them, and the one nobody recorded: the snapshot store
   * belongs to no initiative and two of them are waiting on it. It has to be
   * one statement about one register rather than two unremarkable rows about
   * two agents, or the finding disappears into the list.
   */
  test('the unowned thing two initiatives wait on is stated once, as one fact', () => {
    render(<InitiativeView view={view} onChange={() => {}} />)
    const matching = within(screen.getByTestId('crossings'))
      .getAllByTestId('crossing')
      .filter((row) => /snapshot/i.test(row.textContent ?? ''))

    expect(matching).toHaveLength(1)
    expect(matching[0]).toHaveTextContent(/nobody|no initiative/i)
  })

  /**
   * These are questions for the room, never alarms. A warning colour answers
   * them for the people who are supposed to be deciding.
   */
  test('what nobody owns is stated quietly rather than flagged', () => {
    render(<InitiativeView view={view} onChange={() => {}} />)

    for (const testId of ['uncovered-blocks', 'unowned-capabilities', 'crossings']) {
      expect(screen.getByTestId(testId).className).not.toMatch(/tag|callout|warn/)
    }
  })

  /**
   * The sourcing initiative was the one with nothing declared against it, and
   * this test read that zero off the screen. Building the sourcing block moved
   * it: two of Christel's four capabilities are now needed in named places, so
   * the row prints what the model counts. The assertion is restated against
   * the same row rather than dropped, because the thing worth pinning was
   * never the zero — it is that the figure on the screen is the one the
   * derivation produces, whatever it happens to be this month.
   */
  test('an initiative’s row prints the places the model counts for it', () => {
    render(<InitiativeView view={view} onChange={() => {}} />)
    const rows = screen.getAllByTestId('initiative-row')
    const sourcing = rows.find((row) => /Data availability & sourcing/.test(row.textContent ?? ''))!
    const summary = initiativeSummaries().find((candidate) => candidate.initiativeId === 'sourcing')!

    expect(summary.places).toBeGreaterThan(0)
    expect(within(sourcing).getByTestId('places')).toHaveTextContent(String(summary.places))
    expect(sourcing).not.toHaveTextContent(/no screen declares/i)
  })

  test('an unowned capability opens from here', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<InitiativeView view={view} onChange={onChange} />)

    await user.click(within(screen.getByTestId('unowned-capabilities')).getAllByRole('button')[0]!)
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ selected: expect.any(String) }))
  })
})
