import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ToBeBuiltView } from './ToBeBuiltView'
import { DEFAULT_VIEW } from '../routes'
import { capabilitiesToBuild, unownedCapabilities } from '../model/capabilities'
import { touchpoints } from '../model/touchpoints'
import { rankedToBuild } from '../derive/investment'
import { blocks, builtBlocks } from '../model/blocks'

const view = { ...DEFAULT_VIEW, destination: 'to-be-built' as const }

function investmentTable() {
  return screen.getByRole('table', { name: 'Capabilities still to be built' })
}

describe('ToBeBuiltView', () => {
  test('states how many capabilities have to be built, counted', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    expect(screen.getByTestId('to-build-total')).toHaveTextContent(String(capabilitiesToBuild().length))
  })

  /**
   * How many blocks have a screen is stated on two screens — here, and in the
   * drawer of any capability no place has declared yet. Two filters written out
   * separately for one population is what the rest of this branch has been
   * deleting.
   */
  test('counts the blocks that have a screen from the model, not from a filter of its own', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    expect(screen.getByTestId('caption-early')).toHaveTextContent(
      `${builtBlocks().length} of ${blocks.length} blocks`,
    )
  })

  test('ranks by how many places need it', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    const counts = screen.getAllByTestId('places').map((cell) => Number(cell.textContent))
    expect([...counts].sort((a, b) => b - a)).toEqual(counts)
  })

  test('distinguishes an agent from a register from a coupling', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    expect(screen.getAllByText('Agent').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Register').length).toBeGreaterThan(0)
  })

  test('says plainly where nobody owns it', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    expect(screen.getAllByText('No owner').length).toBeGreaterThan(0)
  })

  test('marks what is blocked by something not yet built', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    expect(screen.getAllByTestId('blocked').length).toBeGreaterThan(0)
  })

  test('shows the estimates as estimates', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    expect(screen.getByText(/estimate/i)).toBeInTheDocument()
  })

  test('selecting a row reports it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ToBeBuiltView view={view} onChange={onChange} />)
    await user.click(screen.getAllByRole('button', { name: /needed in/i })[0]!)
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ selected: expect.any(String) }))
  })

  /**
   * The honest problem, stated by the screen rather than left for a reader to
   * work out. Only one of the four blocks has a screen, so most of the
   * catalogue counts zero and the top of the ranking is a 3. A caption that
   * admits the number is young is worth more than a number that pretends —
   * and every figure in it is counted here too, so it cannot drift into a
   * comforting round one.
   */
  test('says how young the count is, counted rather than asserted', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    const caption = screen.getByTestId('caption-early')
    const zeros = rankedToBuild().filter((summary) => summary.places === 0).length

    expect(caption).toHaveTextContent(String(touchpoints.length))
    expect(caption).toHaveTextContent(String(blocks.filter((block) => block.built).length))
    expect(caption).toHaveTextContent(String(zeros))
  })

  /**
   * Hiding the zeroes would make the list look fuller and mean less: the
   * ranking is only trustworthy if the things it ranks last are visible in
   * it. Every capability to build has a row, and the ones needed nowhere say
   * so in figures.
   */
  test('a capability needed in no place is listed and says zero', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    const rows = within(investmentTable()).getAllByRole('row').slice(1)

    expect(rows).toHaveLength(capabilitiesToBuild().length)
    expect(screen.getAllByTestId('places').filter((cell) => cell.textContent === '0').length).toBeGreaterThan(0)
  })

  /**
   * "No owner" is a question for the room, and a warning colour answers it
   * for them. It gets the same quiet treatment as the zero in the requirements
   * table, never the tag that marks something wrong.
   */
  test('an unowned capability is stated quietly rather than flagged', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    const unowned = screen.getAllByText('No owner')

    expect(unowned).toHaveLength(unownedCapabilities().length)
    for (const element of unowned) {
      expect(element.className).not.toMatch(/tag/)
    }
  })

  /**
   * The count is the order. The wave answers a different question — what can
   * be started — and it travels as a column rather than as the sort, so the
   * first question a management team asks is the one the screen answers first.
   */
  test('orders on the count rather than on the wave', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    const rows = within(investmentTable()).getAllByRole('row').slice(1)
    const first = rankedToBuild()[0]!

    expect(rows[0]).toHaveTextContent('Coverage analysis')
    expect(within(rows[0]!).getByTestId('places')).toHaveTextContent(String(first.places))
    expect(first.wave).toBeGreaterThan(1)
  })
})
