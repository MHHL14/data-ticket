import { render, screen, within } from '@testing-library/react'
import { SituationsView } from './SituationsView'
import { capabilityById } from '../model/capabilities'
import { situationGroups, situations, situationsIn } from '../model/situations'

describe('SituationsView', () => {
  test('owns the heading the nav entry promises', () => {
    render(<SituationsView />)
    expect(screen.getByRole('heading', { level: 1, name: 'Start from a situation' })).toBeInTheDocument()
  })

  /**
   * The nav says eight. A screen behind a counted nav figure that lists seven
   * of them is the nav disagreeing with the screen, which is the one
   * contradiction this environment cannot survive — so the screen lists
   * whatever the model holds rather than a set written out here.
   */
  test('lists every situation the model declares', () => {
    render(<SituationsView />)

    for (const situation of situations) {
      expect(screen.getByText(situation.title)).toBeInTheDocument()
    }
    expect(screen.getAllByTestId('situation')).toHaveLength(situations.length)
  })

  test('groups them as the bank groups them, in the declared order', () => {
    render(<SituationsView />)

    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings).toEqual(situationGroups.map((group) => group.label))
  })

  test('each situation sits under its own group', () => {
    render(<SituationsView />)

    for (const group of situationGroups) {
      const section = screen.getByTestId(`group-${group.id}`)
      for (const situation of situationsIn(group.id)) {
        expect(within(section).getByText(situation.title)).toBeInTheDocument()
      }
    }
  })

  /**
   * A SITUATION IS ITS CHAIN, SO THE CHAIN IS ON THE SCREEN.
   *
   * This is the whole difference between the two ways in: one door offers
   * agents working in turn, the other offers an agent. A list of eight titles
   * with the chains left off would look exactly like a list of eight more
   * agents, and the visitor would have no way to see why there are two doors.
   *
   * The names come from the catalogue rather than being written out here, so a
   * renamed agent cannot leave a chain quoting the old name.
   */
  test('every situation names the agents it runs, in the order they take their turn', () => {
    render(<SituationsView />)

    for (const situation of situations) {
      const chain = screen.getByTestId(`chain-${situation.id}`)
      /*
        Found by the robot beside each step rather than by a test id of its
        own. Two claims in one query, and the second is the one that used to
        be missing: these are the agents, in this order, *and* every one of
        them is marked as an agent. See `ui/icons.tsx` — a step that lost its
        mark would still be a correctly named step, and would still be wrong.
      */
      const named = within(chain)
        .getAllByRole('img', { name: 'Agent' })
        .map((mark) => mark.parentElement?.textContent?.trim())
      expect(named).toEqual(situation.chain.map((id) => capabilityById(id).name))
    }
  })

  /**
   * A ROW IS ONE STARRED THING WITH SEVERAL ROBOTS UNDER IT, WHICH IS WHAT A
   * SITUATION IS.
   *
   * The screen used to carry a sentence explaining that a situation is a chain
   * of agents working in turn. The marks say it without the sentence, which is
   * the whole argument for having marks — so this pins that the two are drawn
   * in that relation rather than merely both present somewhere on the page.
   */
  test('a situation is starred and the agents under it are not', () => {
    render(<SituationsView />)

    for (const situation of situations) {
      const row = screen.getByText(situation.title).closest('li')
      expect(row).not.toBeNull()
      expect(within(row!).getAllByRole('img', { name: 'Situation' })).toHaveLength(1)
      expect(within(row!).getAllByRole('img', { name: 'Agent' })).toHaveLength(situation.chain.length)
    }
  })
})
