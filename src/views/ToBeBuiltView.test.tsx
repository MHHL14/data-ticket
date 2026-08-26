import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ToBeBuiltView } from './ToBeBuiltView'
import { DEFAULT_VIEW } from '../routes'
import { capabilitiesOnUnbuiltGround, capabilitiesToBuild, unownedCapabilities } from '../model/capabilities'
import { touchpoints } from '../model/touchpoints'
import { byRung, rankedToBuild } from '../derive/investment'
import { WRITE_BACK, ladder } from '../model/agentLadder'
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
   * work out. This read "only one of the four blocks has a screen, so most of
   * the catalogue counts zero and the top of the ranking is a 3", and all
   * three of those figures have moved out from under it: all four blocks have
   * a screen now, one of the nineteen capabilities to build stands at zero,
   * and the top of the ranking is 10. What the caption has to say has changed
   * with them — a zero is no longer a screen that has not been built, it is a
   * capability no place in this environment has turned out to need — which is
   * exactly why every figure in it is counted here too, so that neither the
   * caption nor this comment can drift back into a comforting round one.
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
   * TWO KINDS OF THING IN THE WAY, AND THE COLUMN HAS TO KEEP THEM APART.
   *
   * A capability scheduled in the same wave is in the way for a few months and
   * there is somebody to ask about it. A capability the owners did not select
   * is in the way permanently and there is nobody. Printed as one list they
   * read as the same sentence, and the second — which is what the August
   * selection cost — would be taken for a scheduling matter and stop being
   * mentioned.
   */
  test('a row standing on something nobody selected names it and says nobody is building it', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    const rows = within(investmentTable()).getAllByRole('row').slice(1)
    const row = rows.find((candidate) => candidate.textContent?.includes('Sourcing agreement (DSA) agent'))!

    expect(within(row).getByTestId('unbuilt')).toHaveTextContent('Machine-readable sourcing agreements')
    expect(row).toHaveTextContent(/nobody is building it/i)
  })

  test('a row with nothing ahead of it and nothing missing says exactly that', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    const rows = within(investmentTable()).getAllByRole('row').slice(1)
    const row = rows.find((candidate) => candidate.textContent?.includes('Provenance log'))!

    expect(row).toHaveTextContent(/nothing ahead of it/i)
    expect(within(row).queryByTestId('unbuilt')).not.toBeInTheDocument()
  })

  /**
   * THE FIGURE OVER THE TABLE AND THE COLUMN INSIDE IT ARE ONE QUANTITY.
   *
   * The note said *17 of the 19 have nothing in their way once their wave
   * comes* over a column in which fifteen rows read *Nothing ahead of it*. Two
   * predicates over one set: `unblocked()` asked only whether anything is
   * scheduled ahead of a capability, while the column also asks whether
   * anything it rests on is being built at all — and a prerequisite nobody
   * selected is in the way permanently, which is a harder blockage than a
   * scheduled one rather than a softer one.
   *
   * A reader who counts the column is the reader this screen is for. So the
   * claim is asked as the screen makes it: the number in the sentence is the
   * number of rows saying so.
   */
  test('the note’s count of what has nothing in its way is the count of rows saying so', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    const rows = within(investmentTable()).getAllByRole('row').slice(1)
    const clear = rows.filter((row) => /nothing ahead of it/i.test(row.textContent ?? ''))

    expect(clear.length).toBeGreaterThan(0)
    expect(clear.length).toBeLessThan(rows.length)
    expect(screen.getByTestId('object-note')).toHaveTextContent(
      `${clear.length} of the ${rows.length} have nothing in their way`,
    )
  })

  /**
   * Said once at the top as well, counted, so that a reader who never scrolls
   * to those two rows still meets what the selection cost. Counted rather than
   * written down: the day one of the missing two goes back on the list, the
   * sentence has to stop saying two on its own.
   */
  test('the note counts what rests on something nobody selected, rather than stating it', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    const standing = capabilitiesOnUnbuiltGround()

    expect(standing.length).toBeGreaterThan(0)
    for (const capability of standing) {
      expect(screen.getByTestId('object-note')).toHaveTextContent(capability.name)
      for (const missing of capability.unbuiltDependencies) {
        expect(screen.getByTestId('object-note')).toHaveTextContent(missing.name)
      }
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

    expect(rows[0]).toHaveTextContent('Smart Control Framework')
    expect(within(rows[0]!).getByTestId('places')).toHaveTextContent(String(first.places))
    expect(first.wave).toBeGreaterThan(1)
  })
})

/**
 * THE LADDER, ON THE SCREEN THE MONEY QUESTION IS ASKED ON.
 *
 * The investment list answers *what matters most*. The ladder answers *how
 * deep does it reach*, which is what a room means when it asks about risk —
 * and it is asked on this screen, not on a slide beside it, because the two
 * answers have to be readable against each other.
 */
describe('the agent ladder in the investment view', () => {
  test('the whole list is offered a second time, ordered by rung', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    const section = screen.getByTestId('ladder')

    const rungs = within(section)
      .getAllByTestId('ladder-rung')
      .map((element) => Number(element.getAttribute('data-rung')))
    expect(rungs).toEqual([1, 2, 3, 4, 5, 6])

    const named = within(section).getAllByTestId('ladder-capability').map((element) => element.textContent)
    expect(named).toHaveLength(capabilitiesToBuild().length)
  })

  /**
   * A number says nothing about what could go wrong with it, and a ladder
   * drawn 1 to 6 invites the reading that 6 is the good end. Every rung's risk
   * is rendered.
   */
  test('every rung renders its own risk sentence rather than implying it', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    const section = screen.getByTestId('ladder')

    for (const entry of ladder) {
      const row = within(section).getByTestId(`rung-${entry.rung}`)
      expect(row, `rung ${entry.rung}`).toHaveTextContent(entry.risk)
      expect(row).toHaveTextContent(entry.name)
    }
  })

  /**
   * The first question a sceptical room asks, answered before it is asked.
   * The rung is present, it is empty, and the screen says in words that the
   * emptiness is the design rather than a stage the work has not got to.
   */
  test('the top rung is present, visibly empty, and says so in words', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)
    const top = screen.getByTestId(`rung-${WRITE_BACK}`)

    expect(top).toBeInTheDocument()
    expect(within(top).queryAllByTestId('ladder-capability')).toHaveLength(0)
    expect(top).toHaveTextContent(/nothing/i)
    expect(top).toHaveTextContent(/register/i)
  })

  /**
   * Where the value is, counted rather than claimed. The bottom rung carries
   * more of the declared need than any other, and the screen prints the
   * figures instead of the sentence — which is what let that claim change
   * shape after the owners' selection without a word of copy being edited.
   */
  test('each rung carries its counted share of the places, so nobody has to assert where the value is', () => {
    render(<ToBeBuiltView view={view} onChange={() => {}} />)

    for (const group of byRung()) {
      const row = screen.getByTestId(`rung-${group.ladder.rung}`)
      expect(within(row).getByTestId('rung-places')).toHaveTextContent(String(group.places))
      /* queryAll, because one of the six is empty and that is the finding rather than a missing element. */
      expect(within(row).queryAllByTestId('ladder-capability')).toHaveLength(group.capabilities.length)
    }
  })

  test('a capability on the ladder opens the same drawer the table opens', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ToBeBuiltView view={view} onChange={onChange} />)

    const section = screen.getByTestId('ladder')
    await user.click(within(section).getAllByTestId('ladder-capability')[0]!)
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ selected: expect.any(String) }))
  })
})
