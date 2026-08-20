import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Graph, type GraphEdge, type GraphNode } from './Graph'
import { blocks } from '../model/blocks'

const NODES: GraphNode[] = [
  { id: 'a', label: 'AnaCredit', sub: 'a consumer', lane: 'requirements', openable: false },
  { id: 'b', label: 'the AnaCredit reporting data set', sub: 'a consumer data set', lane: 'integration', openable: true },
  {
    id: 'c',
    label: 'Realign the pledge identifiers',
    sub: 'a step run outside the platform by hand',
    lane: 'integration',
    openable: true,
    broken: true,
    breakSays: 'Nobody wrote down what it does.',
  },
  { id: 'd', label: 'the arrears and past-due register', sub: 'a register of record', lane: 'sourcing', openable: true },
]

const EDGES: GraphEdge[] = [
  { from: 'b', to: 'a', says: 'It was built for AnaCredit.' },
  { from: 'c', to: 'b', says: 'It writes the set.', missing: true },
  { from: 'd', to: 'c', says: 'The step reads it.' },
]

function draw(extra: Partial<Parameters<typeof Graph>[0]> = {}) {
  render(<Graph label="The chain for AnaCredit" nodes={NODES} edges={EDGES} {...extra} />)
}

describe('Graph', () => {
  test('one box per node, in four lanes named after the four blocks', () => {
    draw()

    expect(screen.getAllByTestId('graph-node')).toHaveLength(NODES.length)
    for (const block of blocks) {
      expect(screen.getByRole('figure', { name: 'The chain for AnaCredit' })).toHaveTextContent(block.label)
    }
  })

  /**
   * ACCESSIBILITY IS NOT OPTIONAL HERE.
   *
   * A graph that only works as a picture excludes anybody using a screen
   * reader, prints as an unlabelled smudge, and cannot be pasted into a
   * document. The list is not a summary of the drawing — it is the same chain,
   * in the same order, carrying the same lane, the same relation and the same
   * break.
   */
  test('the same chain exists as an ordered list, complete and in the same order', () => {
    draw()
    const list = screen.getByRole('list', { name: /the same chain as a list/i })
    const items = within(list).getAllByRole('listitem')

    expect(list.tagName).toBe('OL')
    expect(items).toHaveLength(NODES.length)

    items.forEach((item, index) => {
      const node = NODES[index]!
      expect(item).toHaveTextContent(node.label)
      expect(item).toHaveTextContent(node.sub!)
      expect(item).toHaveTextContent(blocks.find((block) => block.id === node.lane)!.label)
    })
  })

  /**
   * The relation is the edge that got here, which is not the same as the edge
   * pointing at this node: an upstream walk traverses every edge backwards, so
   * the first box has edges aimed at it and arrived through none of them.
   */
  test('each node carries the relation it was actually reached through, and the first carries none', () => {
    draw()
    const items = within(screen.getByRole('list', { name: /the same chain as a list/i })).getAllByRole('listitem')

    expect(items[0]!).not.toHaveTextContent('It was built for AnaCredit.')
    expect(items[1]!).toHaveTextContent('It was built for AnaCredit.')
    expect(items[2]!).toHaveTextContent('It writes the set.')
    expect(items[3]!).toHaveTextContent('The step reads it.')
  })

  test('a break is marked on the node and named in the list', () => {
    draw()
    const broken = screen.getAllByTestId('graph-node').find((node) => node.className.includes('graph__node--broken'))

    expect(broken).toBeDefined()
    expect(screen.getByTestId('graph-break')).toHaveTextContent('Nobody wrote down what it does.')
  })

  /** An edge the estate does not hold is dashed, and says so in words as well. */
  test('an edge the estate does not hold is drawn dashed and stated in the list', () => {
    const { container } = render(<Graph label="A chain" nodes={NODES} edges={EDGES} />)

    expect(container.querySelectorAll('.graph__edge--missing')).toHaveLength(1)
    expect(container.querySelectorAll('.graph__edge')).toHaveLength(EDGES.length)
    expect(screen.getByRole('list', { name: /the same chain as a list/i })).toHaveTextContent(
      /nothing in the estate records this step/i,
    )
  })

  /**
   * A node whose kind has no drawer is drawn as text. A control that looks
   * pressable and does nothing costs more than plain text would have.
   */
  test('only the nodes with something to open are controls', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    draw({ onSelect })

    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(NODES.filter((node) => node.openable).length)

    await user.click(buttons[0]!)
    expect(onSelect).toHaveBeenCalledWith(buttons[0]!.getAttribute('data-node'))
  })

  test('without a handler nothing is a control at all', () => {
    draw()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  test('the selected node is marked rather than merely tinted', () => {
    draw({ selected: 'd', onSelect: () => {} })
    const on = screen.getAllByTestId('graph-node').filter((node) => node.className.includes('graph__node--on'))

    expect(on).toHaveLength(1)
    expect(on[0]!).toHaveTextContent('the arrears and past-due register')
  })
})
