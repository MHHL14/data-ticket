import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ChangeView } from './ChangeView'
import { SessionProvider } from '../../ui/SessionContext'
import { DEFAULT_VIEW, type ViewState } from '../../routes'
import { requirementsForUseCase } from '../../model/requirements'
import { useCases } from '../../model/useCases'

/**
 * THE OTHER TWO DOORS, WALKED.
 *
 * Each one is pinned on the single claim it exists to make. A delta says what
 * does not have to be redone, and if that set were small the path would have no
 * argument. A source change says the impact before it says anything about a
 * repair, and if a repair appeared first it would be offering a fix for
 * something nobody had established.
 */

const AT: ViewState = { ...DEFAULT_VIEW, destination: 'requirements', do: 'change', askedPeriod: '2026-06' }

/**
 * The app's loop in miniature, including the part that matters for a way
 * through: when the flow sends the visitor to another block, the Change screen
 * is no longer the screen. A harness that kept rendering it would have shown a
 * link to Quality passing while a visitor sat on the same page.
 */
function Harness({ start }: { start: ViewState }) {
  const [view, setView] = useState(start)
  /*
    Change is an action inside the requirements block now, so "still on the
    Change screen" is `do === 'change'` rather than a destination of its own.
  */
  if (view.do !== 'change') return <p>Somewhere else: {view.destination}</p>

  return (
    <SessionProvider storage={null}>
      <ChangeView view={view} onChange={setView} />
    </SessionProvider>
  )
}

function renderChange(start: ViewState = AT) {
  render(<Harness start={start} />)
}

describe('a change to a report that exists', () => {
  test('offers every consumer, the visitor’s own included once they have one', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Open a report and change it' }))

    const reports = screen.getByTestId('delta-reports')
    for (const useCase of useCases) {
      expect(within(reports).getByRole('button', { name: new RegExp(useCase.name.slice(0, 12).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })).toBeInTheDocument()
    }
  })

  /**
   * The claim the path is built on, checked on the screen rather than only in
   * the derivation: adding one requirement leaves most of a report exactly
   * where it was, and the screen says so before it says anything else.
   */
  test('leads with what does not have to be redone, and that set is most of the report', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Open a report and change it' }))
    await user.click(within(screen.getByTestId('delta-reports')).getByRole('button', { name: /Credit risk MI/ }))

    const total = requirementsForUseCase('credit-risk-mi', '2026-06').length
    const untouched = Number(
      screen.getByTestId('delta-unaffected').textContent!.match(/(\d+) of \d+ requirements are untouched/)![1],
    )

    expect(untouched).toBe(total)

    /*
      An attribute built in a data product this report already draws on, which
      is the shape of change that actually disturbs something. One that shares
      neither a term nor a product genuinely disturbs nothing, and the screen
      says so — a real answer, and the wrong one to pin this claim on.
    */
    await user.selectOptions(screen.getByRole('combobox'), 'property-type')
    await user.click(screen.getByRole('button', { name: 'Add it' }))

    const after = Number(
      screen.getByTestId('delta-unaffected').textContent!.match(/(\d+) of \d+ requirements are untouched/)![1],
    )
    expect(after).toBeLessThan(total)
    expect(after).toBeGreaterThan(total / 2)
  })

  test('says what is downstream once something is actually being added', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Open a report and change it' }))
    await user.click(within(screen.getByTestId('delta-reports')).getByRole('button', { name: /Credit risk MI/ }))

    expect(screen.getByTestId('delta-downstream')).toHaveTextContent('Nothing downstream moves')

    await user.selectOptions(screen.getByRole('combobox'), 'pd-ifrs9-lifetime')
    await user.click(screen.getByRole('button', { name: 'Add it' }))

    expect(screen.getByTestId('delta-downstream')).not.toHaveTextContent('Nothing downstream moves')
  })

  test('says who else still asks for something being dropped', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Open a report and change it' }))
    await user.click(within(screen.getByTestId('delta-reports')).getByRole('button', { name: /Credit risk MI/ }))
    await user.click(within(screen.getByTestId('delta-droppable')).getAllByRole('button')[0]!)

    expect(screen.getByTestId('delta-removed')).toBeInTheDocument()
  })
})

describe('a change at the source', () => {
  test('offers both a register and an entity to start from', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Trace an impact' }))

    expect(within(screen.getByTestId('impact-sources')).getAllByRole('button').length).toBeGreaterThan(0)
    expect(within(screen.getByTestId('impact-entities')).getByRole('button', { name: 'Mainbank' })).toBeInTheDocument()
  })

  /**
   * IMPACT FIRST, AND NOT A WORD ABOUT REPAIR UNTIL IT IS THERE.
   *
   * The order on this screen is the argument, so it is pinned as an order
   * rather than as two independent presences: the repair panel must appear
   * *after* the impact panel in the document.
   */
  test('draws the blast radius before it offers a repair', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Trace an impact' }))
    await user.click(within(screen.getByTestId('impact-entities')).getByRole('button', { name: 'Mainbank' }))

    const impact = screen.getByTestId('impact')
    const repairs = screen.getByTestId('impact-repairs')

    expect(impact.compareDocumentPosition(repairs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(impact).toHaveTextContent('regulatory obligation')
  })

  test('names the regulatory reports among what it reaches', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Trace an impact' }))
    await user.click(within(screen.getByTestId('impact-entities')).getByRole('button', { name: 'Mainbank' }))

    const impact = screen.getByTestId('impact')
    expect(impact).toHaveTextContent('AnaCredit')
    expect(within(impact).getAllByText('regulatory').length).toBeGreaterThan(0)
  })

  /** Every repair names a desk, and none of them is a control the visitor can press. */
  test('puts every repair on a named desk and offers no button to settle it', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Trace an impact' }))
    await user.click(within(screen.getByTestId('impact-entities')).getByRole('button', { name: 'Mainbank' }))

    const repairs = screen.getByTestId('impact-repairs')
    expect(repairs).toHaveTextContent('Waiting on Data Sourcing')
    expect(within(within(repairs).getByTestId('queue')).queryByRole('button')).not.toBeInTheDocument()
  })

  test('carries the anchor across to the drawing rather than describing it', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Trace an impact' }))
    await user.click(within(screen.getByTestId('impact-entities')).getByRole('button', { name: 'Mainbank' }))
    await user.click(screen.getByRole('button', { name: 'See it drawn' }))

    /* It left the Change trigger entirely, which is what a way through means. */
    expect(screen.queryByTestId('source-change-flow')).not.toBeInTheDocument()
  })
})
