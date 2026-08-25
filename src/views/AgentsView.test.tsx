import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AgentsView } from './AgentsView'
import { agents, agentsUnder, whatYouDoWith } from '../model/agents'
import { actionsRunning, soloActionsFor } from '../model/actions'
import { blocks } from '../model/blocks'
import { DEFAULT_VIEW } from '../routes'

function show() {
  const onChange = vi.fn()
  render(<AgentsView view={{ ...DEFAULT_VIEW, destination: 'agents' }} onChange={onChange} />)
  return { onChange, user: userEvent.setup() }
}

describe('AgentsView', () => {
  test('owns the heading the nav entry promises', () => {
    show()
    expect(screen.getByRole('heading', { level: 1, name: 'All agents' })).toBeInTheDocument()
  })

  /**
   * The nav says twelve. A screen behind a counted nav figure that lists
   * eleven of them is the nav disagreeing with the screen, so the screen lists
   * whatever the catalogue files as an agent rather than a set written out
   * here.
   */
  test('lists every agent the catalogue files as one', () => {
    show()

    for (const agent of agents()) {
      expect(screen.getByText(agent.name)).toBeInTheDocument()
    }
    expect(screen.getAllByTestId('agent')).toHaveLength(agents().length)
  })

  /**
   * WHERE THE FOUR BLOCKS WENT.
   *
   * They stopped being navigation and became these headings. The estate's
   * structure has to stay visible — a visitor who knew this bank as four
   * blocks must still find their bearings — and it has to stay visible in the
   * estate's own order, because a fifth arrangement of the same four names is
   * one more thing to learn.
   */
  test('groups the twelve under the four blocks, in the estate’s own order', () => {
    show()

    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings).toEqual(blocks.map((block) => block.label))
  })

  test('each agent sits under the block it is listed beneath', () => {
    show()

    for (const block of blocks) {
      const section = screen.getByTestId(`block-${block.id}`)
      for (const agent of agentsUnder(block.id)) {
        expect(within(section).getByText(agent.name)).toBeInTheDocument()
      }
    }
  })

  /**
   * The integrated workflow is one of the selected use cases and it is not an
   * agent you click — it is the environment itself. Drawn here it would read as
   * a thirteenth thing to run, and a visitor would go looking for the screen
   * where you run the whole department.
   */
  test('does not draw the integrated workflow as a thirteenth agent', () => {
    show()
    expect(screen.queryByText('One integrated workflow')).toBeNull()
  })

  /**
   * THE ROW IS THREE THINGS, AND THE SECOND OF THEM IS WHY ANYBODY OPENS THIS
   * SCREEN.
   *
   * A robot so the kind of thing is legible without reading, the name, and one
   * imperative line saying what a person does with it. The line is asked for by
   * value rather than by shape, because it is the owners' own wording and a
   * test that only checked *something italic is there* would pass on the
   * investment sentence having been pasted in.
   */
  test('every row carries its robot and the line saying what you do with it', () => {
    show()

    for (const agent of agents()) {
      const row = screen.getByText(agent.name).closest('li')
      expect(row).not.toBeNull()
      expect(within(row as HTMLElement).getByRole('img', { name: 'Agent' })).toBeInTheDocument()
      expect(within(row as HTMLElement).getByText(whatYouDoWith(agent.id))).toBeInTheDocument()
    }
  })

  /**
   * WHAT A ROW OPENS, WHERE IT OPENS ANYTHING.
   *
   * An action in which this agent is the whole of the work, and never one that
   * would set three others going that nobody asked for. Read off the
   * declarations rather than written here, so a row can never claim an action
   * the model does not hold.
   */
  test('a row with one action of its own opens it, in the block that owns it', async () => {
    const { onChange, user } = show()
    const [action] = soloActionsFor('dq-monitoring')

    await user.click(screen.getByRole('button', { name: action?.button }))

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ destination: action?.block, do: action?.trigger, selected: null }),
    )
  })

  test('every agent with actions of its own offers all of them, and nothing else does', () => {
    show()

    for (const agent of agents()) {
      const row = screen.getByText(agent.name).closest('li') as HTMLElement
      const offered = within(row)
        .queryAllByRole('button')
        .map((button) => button.textContent)

      expect(offered).toEqual(soloActionsFor(agent.id).map((action) => action.button))
    }
  })

  /**
   * A ROW THAT GOES NOWHERE SAYS SO, AND SAYS WHICH KIND OF NOWHERE.
   *
   * Seven of the twelve are only ever run with other agents beside them; one is
   * in no declared action at all. Those are different facts about the estate —
   * the second is the capability whose blast radius waits on lineage work
   * nobody selected — and a screen that drew them the same way would hide the
   * second inside the first. Neither may be drawn as a control that does
   * nothing: this environment's one unbreakable rule is that the screen and the
   * thing pointing at it never disagree.
   */
  test('a row with no action of its own says which kind of nothing it has', () => {
    show()

    for (const agent of agents()) {
      if (soloActionsFor(agent.id).length > 0) continue

      const said = screen.getByTestId(`nowhere-${agent.id}`)
      expect(said.textContent).toBe(
        actionsRunning(agent.id).length > 0 ? 'only alongside other agents' : 'no action runs it',
      )
    }
  })

  /** And the count in the note is counted off the same declarations the rows are. */
  test('the note counts the rows that open, rather than asserting a figure', () => {
    show()

    const opening = agents().filter((agent) => soloActionsFor(agent.id).length > 0).length
    expect(screen.getByTestId('how-many-open').textContent).toBe(`${opening} of the ${agents().length} open an action of their own.`)
  })

  /**
   * ONE SCREEN AT 1440×900, WHICH IS AN ACCEPTANCE CRITERION RATHER THAN A
   * PREFERENCE.
   *
   * A list you scroll is a list you no longer scan, and the whole claim of this
   * door is that a visitor sees all twelve and picks. jsdom lays nothing out,
   * so what is pinned here is the thing that decides the height: every row is
   * one grid row of three cells, and no heading carries a line under it. The
   * measurement itself was made against the real stylesheet at that size.
   */
  test('nothing on the screen costs a second line', () => {
    show()

    for (const row of screen.getAllByTestId('agent')) {
      expect(row.children).toHaveLength(3)
    }
  })

  /**
   * The four block subtitles went with the three on the other entrance. These
   * names are the bank's own vocabulary and land without help; a line
   * underneath was the screen explaining its heading rather than being the
   * screen, and four of them cost four lines of the height this list has to fit
   * inside.
   */
  test('no block heading carries a line explaining it', () => {
    show()

    for (const block of blocks) {
      expect(screen.queryByText(block.question)).toBeNull()
    }
  })
})
