import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ChangeView, touchpoints } from './ChangeView'
import { STEPS } from './NewUseCaseFlow'
import { RequirementsView } from '../RequirementsView'
import { declaredTouchpoints } from '../touchpointDeclarations'
import { SessionProvider } from '../../ui/SessionContext'
import { DEFAULT_VIEW, type ViewState } from '../../routes'
import { capabilityById } from '../../model/capabilities'

/**
 * THE ONE PATH A VISITOR USES RATHER THAN WATCHES.
 *
 * These tests walk it the way a person does — type a name, select an article,
 * draw a scope, raise it, decide a row — because every interesting failure on
 * this screen is a failure of the sequence rather than of a function. A step
 * that renders correctly in isolation and cannot be reached from the one
 * before it is a step nobody sees.
 *
 * The two that matter most are the fifth and the eleventh. The fifth is the
 * moment the whole argument lands in one sentence; the eleventh is the claim
 * that a report a visitor raised is indistinguishable from the ten that
 * shipped — which is only worth making if a screen that knows nothing about
 * the Change trigger can be shown counting it.
 */

const AT: ViewState = { ...DEFAULT_VIEW, destination: 'requirements', do: 'change', askedPeriod: '2026-06' }

/**
 * The whole app's state loop in miniature. The flow writes the step and the
 * report id into the view and reads them back out, so a test that held the
 * view still would be testing a screen the environment never renders.
 */
function Harness({ start, also }: { start: ViewState; also?: 'requirements' }) {
  const [view, setView] = useState(start)

  return (
    <SessionProvider storage={null}>
      <ChangeView view={view} onChange={setView} />
      {also === 'requirements' && <RequirementsView view={{ ...view, destination: 'requirements' }} onChange={setView} />}
    </SessionProvider>
  )
}

function renderChange(start: ViewState = AT, also?: 'requirements') {
  render(<Harness start={start} also={also} />)
}

/**
 * Everything the person supplies, in the order the screen asks for it: the
 * request, the internal steering clause as the basis, and a scope.
 */
async function supplyAndRaise(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Raise a reporting demand' }))

  await user.type(screen.getByLabelText('What is it called'), 'CRE concentration MI')
  await user.type(
    screen.getByLabelText('Describe your data need in your own words'),
    'A monthly view of default status and collateral value with days past due behind it.',
  )

  await user.selectOptions(screen.getByLabelText('Regulation or policy'), 'credit-risk-definitions-policy')
  await user.selectOptions(screen.getByLabelText('Down to the article'), 'credit-risk-definitions-policy:cl-5-1')
  await user.click(screen.getByRole('button', { name: 'Add this article as a basis' }))

  await user.click(screen.getByRole('button', { name: 'Next — the scope' }))
  await user.click(within(screen.getByTestId('scope-entities')).getByRole('button', { name: /Mainbank/ }))
  await user.click(screen.getByRole('button', { name: 'Raise it — and see what the agent makes of it' }))
}

describe('the three doors', () => {
  test('offers all three ways something new arrives', () => {
    renderChange()
    const doors = screen.getByTestId('change-doors')

    expect(within(doors).getByRole('heading', { name: 'A report somebody wants' })).toBeInTheDocument()
    expect(within(doors).getByRole('heading', { name: 'A change to a report that exists' })).toBeInTheDocument()
    expect(within(doors).getByRole('heading', { name: 'A change at the source' })).toBeInTheDocument()
  })

  /**
   * The queue is on the screen before anything is raised, and it says so
   * rather than being absent. An empty queue that renders as nothing tells a
   * visitor the environment has no queue.
   */
  test('shows an empty queue explained rather than a blank', () => {
    renderChange()
    expect(screen.getByTestId('queue-empty-state')).toHaveTextContent('Nothing is waiting on anybody')
  })
})

describe('raising a demand', () => {
  test('asks the person for everything before any agent runs', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Raise a reporting demand' }))

    expect(screen.getByLabelText('Describe your data need in your own words')).toBeInTheDocument()
    expect(screen.getByLabelText('Down to the article')).toBeInTheDocument()
    /* Nothing has derived, so no step past the second is reachable. */
    expect(within(screen.getByTestId('flow-steps')).getByRole('button', { name: /Requirements/ })).toBeDisabled()
  })

  test('names all eleven steps', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Raise a reporting demand' }))

    expect(STEPS).toHaveLength(11)
    for (const step of STEPS) {
      expect(within(screen.getByTestId('flow-steps')).getByRole('button', { name: new RegExp(step.label) })).toBeInTheDocument()
    }
  })

  /** A basis is selected out of the library, down to the article, and shows what it can cite. */
  test('turns a selected article into a citable basis', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Raise a reporting demand' }))

    await user.selectOptions(screen.getByLabelText('Regulation or policy'), 'capital-requirements')
    await user.selectOptions(screen.getByLabelText('Down to the article'), 'capital-requirements:art-178')
    await user.click(screen.getByRole('button', { name: 'Add this article as a basis' }))

    const selected = screen.getByTestId('selected-basis')
    expect(within(selected).getByText('Citable')).toBeInTheDocument()
    expect(selected).toHaveTextContent('Article 178')
  })

  /** And something the library does not hold goes in, marked as what it is. */
  test('takes a basis outside the library and says it cannot cite it', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Raise a reporting demand' }))

    await user.type(screen.getByLabelText('In your own words, what it rests on'), 'A desk note.')
    await user.click(screen.getByRole('button', { name: 'Add it as outside the library' }))

    expect(within(screen.getByTestId('selected-basis')).getByText('Outside the library')).toBeInTheDocument()
  })

  test('will not scope a report that has no name, or raise one with no entity', async () => {
    const user = userEvent.setup()
    renderChange()
    await user.click(screen.getByRole('button', { name: 'Raise a reporting demand' }))

    expect(screen.getByRole('button', { name: 'Next — the scope' })).toBeDisabled()
    await user.type(screen.getByLabelText('What is it called'), 'A report')
    await user.click(screen.getByRole('button', { name: 'Next — the scope' }))

    expect(screen.getByRole('button', { name: /Raise it/ })).toBeDisabled()
  })
})

describe('what the agent makes of it', () => {
  test('sorts the derived rows into the three piles, saying what put each there', async () => {
    const user = userEvent.setup()
    renderChange()
    await supplyAndRaise(user)

    const piles = screen.getByTestId('piles')
    expect(within(piles).getByText('The term exists')).toBeInTheDocument()
    expect(within(piles).getByText('Asks for a derivation')).toBeInTheDocument()
    expect(within(piles).getByText('A new term')).toBeInTheDocument()
    expect(piles).toHaveTextContent('From the basis you selected')
    expect(piles).toHaveTextContent('From what you wrote in your own words')
  })

  test('offers each row as a proposal with its basis and its uncertainty', async () => {
    const user = userEvent.setup()
    renderChange()
    await supplyAndRaise(user)
    await user.click(screen.getByRole('button', { name: 'Decide them, row by row' }))

    const card = screen.getByTestId('proposal-requirement:user-1:default-status')
    expect(within(card).getByTestId('proposal-confidence')).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Accept' })).toBeInTheDocument()
  })

  /**
   * THE MOMENT THIS PATH EXISTS FOR.
   *
   * Not that a conflict is detected — that it is *said*, in a sentence a
   * person who has never seen this environment before understands, with the
   * reports that stop reconciling named underneath it.
   */
  test('says which definition of the term this report has just become', async () => {
    const user = userEvent.setup()
    renderChange()
    await supplyAndRaise(user)
    await user.click(screen.getByRole('button', { name: 'Decide them, row by row' }))
    await user.click(within(screen.getByTestId('proposal-requirement:user-1:default-status')).getByRole('button', { name: 'Accept' }))
    await user.click(screen.getByRole('button', { name: 'What this does to the rest of the estate' }))

    const conflict = screen.getByTestId('conflict-default-status')
    expect(conflict).toHaveTextContent('You have just created the fourth definition of default status.')

    const breaks = screen.getByTestId('breaks-default-status')
    expect(breaks).toHaveTextContent('FINREP F 18.00')
    expect(breaks).toHaveTextContent('Mar 2023')
    expect(breaks).toHaveTextContent('IFRS 9 ECL')
  })

  test('says plainly when nothing was decided yet rather than counting over nothing', async () => {
    const user = userEvent.setup()
    renderChange()
    await supplyAndRaise(user)
    await user.click(within(screen.getByTestId('flow-steps')).getByRole('button', { name: /Conflicts/ }))

    expect(screen.getByRole('button', { name: 'Back to deciding the rows' })).toBeInTheDocument()
  })

  test('answers the seven degrees over the rows that were taken, in one line first', async () => {
    const user = userEvent.setup()
    renderChange()
    await supplyAndRaise(user)
    await user.click(screen.getByRole('button', { name: 'Decide them, row by row' }))
    await user.click(within(screen.getByTestId('proposal-requirement:user-1:default-status')).getByRole('button', { name: 'Accept' }))
    await user.click(within(screen.getByTestId('flow-steps')).getByRole('button', { name: /Availability/ }))

    expect(screen.getByTestId('portfolio-picture')).toHaveTextContent('usable tomorrow')
    expect(screen.getByTestId('degree-default-status')).toBeInTheDocument()
  })

  /**
   * The handover, and the thing that makes the lead time real: it does not
   * resolve. Every request is on a named desk and stays there.
   */
  test('puts the approvals on named desks and leaves them requested', async () => {
    const user = userEvent.setup()
    renderChange()
    await supplyAndRaise(user)
    await user.click(screen.getByRole('button', { name: 'Decide them, row by row' }))
    await user.click(within(screen.getByTestId('proposal-requirement:user-1:default-status')).getByRole('button', { name: 'Accept' }))
    await user.click(within(screen.getByTestId('flow-steps')).getByRole('button', { name: /Approval/ }))

    const queue = screen.getByTestId('queue')
    expect(queue).toHaveTextContent('Waiting on the lexicon owner')
    expect(within(queue).getAllByText('Requested').length).toBeGreaterThan(0)
    expect(within(queue).queryByRole('button')).not.toBeInTheDocument()
  })
})

/**
 * THE ACCEPTANCE TEST OF THE WHOLE TRIGGER.
 *
 * A report a visitor raised has to be indistinguishable from the ten that
 * shipped, so it is checked on a screen that has never heard of the Change
 * trigger: the requirements list, counting consumers and searching them by
 * name, rendered beside the flow over one session.
 */
describe('the use case is real', () => {
  test('joins the consumer list and the requirement total on a screen that knows nothing about it', async () => {
    const user = userEvent.setup()
    renderChange(AT, 'requirements')

    const before = Number(screen.getByTestId('caption-demand').textContent!.match(/(\d+) requirements/)![1])

    await supplyAndRaise(user)
    await user.click(screen.getByRole('button', { name: 'Decide them, row by row' }))
    await user.click(within(screen.getByTestId('proposal-requirement:user-1:default-status')).getByRole('button', { name: 'Accept' }))

    const after = Number(screen.getByTestId('caption-demand').textContent!.match(/(\d+) requirements/)![1])
    expect(after).toBe(before + 1)
  })

  test('appears in the reports asking for the datum it took', async () => {
    const user = userEvent.setup()
    renderChange(AT, 'requirements')
    await supplyAndRaise(user)
    await user.click(screen.getByRole('button', { name: 'Decide them, row by row' }))
    await user.click(within(screen.getByTestId('proposal-requirement:user-1:default-status')).getByRole('button', { name: 'Accept' }))

    await user.click(within(screen.getByTestId('flow-steps')).getByRole('button', { name: /It exists/ }))
    expect(screen.getByTestId('exists-facts')).toHaveTextContent('In the consumer list')
  })

  /** Withdrawing it takes every figure back. A report you cannot take back was never freely raised. */
  test('withdrawing it returns every figure to where it was', async () => {
    const user = userEvent.setup()
    renderChange(AT, 'requirements')

    const before = screen.getByTestId('caption-demand').textContent
    await supplyAndRaise(user)
    await user.click(screen.getByRole('button', { name: 'Decide them, row by row' }))
    await user.click(within(screen.getByTestId('proposal-requirement:user-1:default-status')).getByRole('button', { name: 'Accept' }))
    await user.click(within(screen.getByTestId('flow-steps')).getByRole('button', { name: /It exists/ }))
    await user.click(screen.getByRole('button', { name: 'Withdraw this report' }))

    expect(screen.getByTestId('caption-demand').textContent).toBe(before)
  })
})

describe('what it declares', () => {
  test('every touchpoint it declares is collected, and names a capability that exists', () => {
    for (const touchpoint of touchpoints) {
      expect(declaredTouchpoints).toContainEqual(touchpoint)
      expect(capabilityById(touchpoint.capabilityId)).toBeDefined()
    }
  })

  test('the intake says which capability each derived answer would need', async () => {
    const user = userEvent.setup()
    renderChange()
    await supplyAndRaise(user)

    expect(screen.getByText(/Requires · /)).toBeInTheDocument()
  })
})
