import { render, screen, within } from '@testing-library/react'
import { AgentsView } from './AgentsView'
import { agents, agentsUnder } from '../model/agents'
import { blocks } from '../model/blocks'

describe('AgentsView', () => {
  test('owns the heading the nav entry promises', () => {
    render(<AgentsView />)
    expect(screen.getByRole('heading', { level: 1, name: 'All agents' })).toBeInTheDocument()
  })

  /**
   * The nav says twelve. A screen behind a counted nav figure that lists
   * eleven of them is the nav disagreeing with the screen, so the screen lists
   * whatever the catalogue files as an agent rather than a set written out
   * here.
   */
  test('lists every agent the catalogue files as one', () => {
    render(<AgentsView />)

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
    render(<AgentsView />)

    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings).toEqual(blocks.map((block) => block.label))
  })

  test('each agent sits under the block it is listed beneath', () => {
    render(<AgentsView />)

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
    render(<AgentsView />)
    expect(screen.queryByText('One integrated workflow')).toBeNull()
  })
})
