import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SituationsView } from './SituationsView'
import { DEFAULT_VIEW, type ViewState } from '../routes'
import { capabilityById } from '../model/capabilities'
import { situationGroups, situations, situationsIn } from '../model/situations'

const VIEW: ViewState = { ...DEFAULT_VIEW, destination: 'situations' }

describe('SituationsView', () => {
  test('owns the heading the nav entry promises', () => {
    render(<SituationsView view={VIEW} onChange={() => {}} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Start from a situation' })).toBeInTheDocument()
  })

  /**
   * The nav says eight. A screen behind a counted nav figure that lists seven
   * of them is the nav disagreeing with the screen, which is the one
   * contradiction this environment cannot survive — so the screen lists
   * whatever the model holds rather than a set written out here.
   */
  test('lists every situation the model declares', () => {
    render(<SituationsView view={VIEW} onChange={() => {}} />)

    for (const situation of situations) {
      expect(screen.getByText(situation.title)).toBeInTheDocument()
    }
    expect(screen.getAllByTestId('situation')).toHaveLength(situations.length)
  })

  test('groups them as the bank groups them, in the declared order', () => {
    render(<SituationsView view={VIEW} onChange={() => {}} />)

    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings).toEqual(situationGroups.map((group) => group.label))
  })

  /**
   * THE LINE UNDER EACH GROUP HEADING HAS GONE, AND THIS IS WHAT REPLACED IT.
   *
   * Change · Run · Govern is the bank's own vocabulary and lands without help.
   * A sentence underneath told a reader who had already understood the word
   * what the word meant — the screen explaining its heading rather than being
   * the screen — and cost three lines on a screen whose whole argument is that
   * all eight situations are visible at once. So a group is a heading and the
   * situations under it, and nothing else at all.
   */
  test('no group heading carries a line explaining it', () => {
    render(<SituationsView view={VIEW} onChange={() => {}} />)

    for (const group of situationGroups) {
      const section = screen.getByTestId(`group-${group.id}`)
      expect([...section.children].map((child) => child.tagName)).toEqual(['H2', 'UL'])
    }
  })

  test('each situation sits under its own group', () => {
    render(<SituationsView view={VIEW} onChange={() => {}} />)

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
    render(<SituationsView view={VIEW} onChange={() => {}} />)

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
  /**
   * AND THE ROW OPENS THE CHAIN.
   *
   * Pass A left the eight listed and unopenable, and said so in a line rather
   * than offering eight rows that went nowhere. That line has gone because the
   * thing it was being honest about has: every row is the door into its own
   * chain, and the address names which one so a colleague can be sent to it.
   */
  test('every situation opens, by name, in the address', async () => {
    const user = userEvent.setup()

    for (const situation of situations) {
      const opened: ViewState[] = []
      const { unmount } = render(<SituationsView view={VIEW} onChange={(next) => opened.push(next)} />)

      await user.click(screen.getByRole('button', { name: `Situation ${situation.title}` }))
      expect(opened).toEqual([expect.objectContaining({ destination: 'situations', selected: situation.id })])
      unmount()
    }
  })

  test('a situation is starred and the agents under it are not', () => {
    render(<SituationsView view={VIEW} onChange={() => {}} />)

    for (const situation of situations) {
      const row = screen.getByText(situation.title).closest('li')
      expect(row).not.toBeNull()
      expect(within(row!).getAllByRole('img', { name: 'Situation' })).toHaveLength(1)
      expect(within(row!).getAllByRole('img', { name: 'Agent' })).toHaveLength(situation.chain.length)
    }
  })
})
