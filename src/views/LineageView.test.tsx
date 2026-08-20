import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LineageView, touchpoints } from './LineageView'
import { declaredTouchpoints } from './touchpointDeclarations'
import { DEFAULT_VIEW, type ViewState } from '../routes'
import { lineageNodeId, walk } from '../derive/lineage'
import { reconciliationsFor } from '../derive/reconciliation'
import { CURRENT_PERIOD } from '../model/periods'

const AT: ViewState = { ...DEFAULT_VIEW, destination: 'quality', tab: 'lineage', period: CURRENT_PERIOD }
const ANCHOR = lineageNodeId('attribute', 'default-status')

function draw(view: Partial<ViewState> = {}, onChange: (next: ViewState) => void = () => {}) {
  render(<LineageView view={{ ...AT, ...view }} onChange={onChange} tabs={null} />)
}

function steps() {
  return screen.getAllByTestId('graph-step').map((item) => item.textContent)
}

describe('LineageView', () => {
  test('the chain renders one node per step of the walk', () => {
    draw()
    const expected = walk(ANCHOR, 'upstream', CURRENT_PERIOD, 2)

    expect(screen.getAllByTestId('graph-node')).toHaveLength(expected.steps.length)
    expect(screen.getAllByTestId('graph-step')).toHaveLength(expected.steps.length)
    expect(screen.getByTestId('caption-chain')).toHaveTextContent(`${expected.steps.length} steps`)
  })

  /**
   * The two directions are the same walk with the arrows turned round, so the
   * chain a reader sees has to turn round with them — and the first step stays
   * the datum they anchored on either way.
   */
  test('reversing the direction reverses what the chain reaches', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    draw({}, onChange)

    const upstream = steps()
    await user.click(screen.getByRole('button', { name: 'What breaks if this changes' }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ direction: 'downstream', depth: undefined }))

    screen.getByRole('button', { name: 'Where did this come from' })
    render(<LineageView view={{ ...AT, direction: 'downstream' }} onChange={() => {}} tabs={null} />)

    const downstream = screen.getAllByTestId('graph-step').map((item) => item.textContent)
    expect(downstream[0]).toBe(upstream[0])
    expect(downstream.slice(1)).not.toEqual(upstream.slice(1))
  })

  test('depth binds the walk, and the caption says whether it did', () => {
    draw({ depth: 1 })
    expect(screen.getAllByTestId('graph-node')).toHaveLength(walk(ANCHOR, 'upstream', CURRENT_PERIOD, 1).steps.length)
    expect(screen.getByTestId('caption-chain')).toHaveTextContent(/there is more beyond it/i)
  })

  /**
   * A break is not a warning about the drawing, it is a fact about the chain,
   * and the switch is what decides whether the reader is being shown it.
   */
  test('the missing switch names the break and the step it sits at', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    draw({ node: lineageNodeId('attribute', 'collateral-value'), depth: 1 }, onChange)

    expect(screen.queryByTestId('break')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show what is missing' }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ missing: true }))

    render(
      <LineageView
        view={{ ...AT, node: lineageNodeId('attribute', 'collateral-value'), depth: 1, missing: true }}
        onChange={() => {}}
        tabs={null}
      />,
    )

    expect(screen.getAllByTestId('break').length).toBeGreaterThan(0)
    expect(screen.getAllByTestId('break')[0]!).toHaveTextContent(/Realign the pledge identifiers/i)
  })

  /**
   * THE EDGES THE ESTATE DOES NOT HOLD.
   *
   * A consumer with no built path still gets the figure. The switch draws that
   * path dashed, because an impact analysis run off the built paths alone
   * would fail to warn every one of those people.
   */
  test('the missing switch draws the extract paths nothing models', () => {
    const { container } = render(
      <LineageView
        view={{ ...AT, node: lineageNodeId('attribute', 'days-past-due'), direction: 'downstream', depth: 2, missing: true }}
        onChange={() => {}}
        tabs={null}
      />,
    )

    const chain = walk(lineageNodeId('attribute', 'days-past-due'), 'downstream', CURRENT_PERIOD, 2)
    expect(chain.takingAnExtract.length).toBeGreaterThan(0)
    expect(container.querySelectorAll('.graph__edge--missing').length).toBeGreaterThanOrEqual(
      chain.takingAnExtract.length,
    )
  })

  test('a node opens its own drawer, and only the kinds that have one are controls', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    draw({}, onChange)

    const figure = screen.getByRole('figure', { name: /the chain for/i })
    const node = within(figure).getAllByRole('button')[0]!

    await user.click(node)
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ selected: node.getAttribute('data-node') }))

    // Every control in the drawing names an object that has a drawer of its own.
    for (const button of within(figure).getAllByRole('button')) {
      expect(button.getAttribute('data-node')).toMatch(
        /^(attribute|source|entity|data-product|transformation|rule|control):/,
      )
    }
  })

  test('the anchor can be changed to a report, and the change lands in the view state', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    draw({}, onChange)

    await user.selectOptions(screen.getByLabelText('Chain for'), lineageNodeId('use-case', 'anacredit'))
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ node: lineageNodeId('use-case', 'anacredit'), selected: null }),
    )
  })

  test('an anchor the estate does not hold says so rather than drawing nothing', () => {
    draw({ node: 'attribute:does-not-exist' })
    expect(screen.getByTestId('caption-chain')).toHaveTextContent(/no chain to draw/i)
    expect(screen.queryByTestId('graph')).not.toBeInTheDocument()
  })

  /**
   * The full answer to the conflict the very first screen shows: not that two
   * consumers disagree, but where they part company — and that the data
   * underneath them is the same data.
   */
  test('where two reports on the anchored term stop agreeing is stated, with the point they part at', () => {
    draw()
    const rows = reconciliationsFor('default-status', CURRENT_PERIOD)

    expect(rows.length).toBeGreaterThan(0)
    expect(screen.getAllByTestId('divergence')).toHaveLength(rows.length)
    expect(screen.getAllByTestId('divergence')[0]!).toHaveTextContent(rows[0]!.divergences[0]!.where)
  })

  test('a term nothing is read differently on shows no reconciliation at all', () => {
    draw({ node: lineageNodeId('attribute', 'gross-carrying-amount') })
    expect(screen.queryByTestId('divergence')).not.toBeInTheDocument()
  })

  test('what this screen declares it cannot answer is gathered with every other screen', () => {
    expect(touchpoints.length).toBeGreaterThan(0)
    for (const touchpoint of touchpoints) expect(declaredTouchpoints).toContainEqual(touchpoint)
  })
})
