import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ChangeView, touchpoints } from './ChangeView'
import { readsLine, STEPS } from './NewUseCaseFlow'
import { RequirementsView } from '../RequirementsView'
import { declaredTouchpoints } from '../touchpointDeclarations'
import { SessionProvider } from '../../ui/SessionContext'
import { DEFAULT_VIEW, type ViewState } from '../../routes'
import { capabilityById } from '../../model/capabilities'
import { registerById } from '../../model/registers'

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

/**
 * WHERE A VISITOR ACTUALLY ARRIVES.
 *
 * With the flow already named, because that is the only way any address
 * reaches this screen: `App.tsx` draws `ChangeView` where the URL carries a
 * `flow=`, and the three onward links under *Derive data requirements* each
 * write one. There used to be a chooser underneath — three doors, a heading
 * reading *Change*, the queue — and these tests entered through it. It had been
 * unreachable since the triggers became actions inside the blocks, so a test
 * clicking its way in was rehearsing a route no visitor has.
 */
const AT: ViewState = {
  ...DEFAULT_VIEW,
  destination: 'requirements',
  do: 'change',
  askedPeriod: '2026-06',
  flow: 'new',
  step: 1,
}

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

/**
 * WHAT REPLACED "THE THREE DOORS".
 *
 * Two tests stood here: one asserting the chooser offered all three ways
 * something new arrives, and one asserting the queue underneath it explained
 * itself rather than rendering blank. Both passed, and both were rehearsing a
 * screen no address could reach — `App.tsx` draws this component only where the
 * URL carries a `flow=`, and every value of `flow` routes past the chooser. The
 * chooser is gone; what these assert now is the thing that is actually true of
 * this file, which is that it routes.
 *
 * The two claims the deleted tests were protecting did not go with them. The
 * three ways in are the three onward links under *Derive data requirements*,
 * asserted in `deriveDataRequirements.test.tsx`; the queue and its empty state
 * are the second agent of *Check the approval queue*, asserted in
 * `runActions.test.ts` and in `Queue.test.tsx`.
 */
describe('the three flows', () => {
  test('routes each flow to its own screen and draws no chooser of its own', () => {
    renderChange({ ...AT, flow: 'new', step: 1 })
    expect(screen.getByRole('heading', { name: 'Raise a reporting demand' })).toBeInTheDocument()
    expect(screen.queryByTestId('change-doors')).not.toBeInTheDocument()
  })

  test('opens a change to a report that already exists', () => {
    renderChange({ ...AT, flow: 'delta', step: 1 })
    expect(screen.getByTestId('delta-flow')).toBeInTheDocument()
  })

  test('opens a change traced back from a register', () => {
    renderChange({ ...AT, flow: 'source', step: 1 })
    expect(screen.getByTestId('source-change-flow')).toBeInTheDocument()
  })
})

describe('raising a demand', () => {
  test('asks the person for everything before any agent runs', async () => {
    const user = userEvent.setup()
    renderChange()

    expect(screen.getByLabelText('Describe your data need in your own words')).toBeInTheDocument()
    expect(screen.getByLabelText('Down to the article')).toBeInTheDocument()
    /* Nothing has derived, so no step past the second is reachable. */
    expect(within(screen.getByTestId('flow-steps')).getByRole('button', { name: /Requirements/ })).toBeDisabled()
  })

  /**
   * A STEP ASKED FOR DIRECTLY, WITH NOTHING BEHIND IT.
   *
   * Nine of the eleven steps stand on a raised demand, and a link to any of
   * them — which is the only way to reach one cold, and exactly what a shared
   * link is — drew the title, the rail, the step's question and then nothing.
   * Nine addresses this environment accepts and no screen fills. It is the
   * contradiction `model/destinations.ts` says this environment cannot survive,
   * arrived at from the other end: not a destination with no screen but a
   * screen with no body.
   *
   * Swept over every step rather than over the two somebody thought of, so a
   * twelfth step is checked the day it is declared.
   */
  test.each(STEPS.filter((step) => step.n >= 3).map((step) => [step.n, step.label] as const))(
    'step %i asked for cold says why it is empty rather than drawing nothing',
    (n) => {
      renderChange({ ...AT, flow: 'new', step: n })

      expect(screen.getByTestId('flow-nothing-raised')).toBeInTheDocument()
    },
  )

  test('names all eleven steps', async () => {
    const user = userEvent.setup()
    renderChange()

    expect(STEPS).toHaveLength(11)
    for (const step of STEPS) {
      expect(within(screen.getByTestId('flow-steps')).getByRole('button', { name: new RegExp(step.label) })).toBeInTheDocument()
    }
  })

  /** A basis is selected out of the library, down to the article, and shows what it can cite. */
  test('turns a selected article into a citable basis', async () => {
    const user = userEvent.setup()
    renderChange()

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

    await user.type(screen.getByLabelText('In your own words, what it rests on'), 'A desk note.')
    await user.click(screen.getByRole('button', { name: 'Add it as outside the library' }))

    expect(within(screen.getByTestId('selected-basis')).getByText('Outside the library')).toBeInTheDocument()
  })

  /**
   * §4's mode B, in the flow that has always asked for a list. It used to ask
   * how many rows the file had and resolve three quarters of that number to the
   * estate's most-asked-for attributes — a plausible figure standing in for work
   * nobody had done. Now the lines are matched, and what could not be placed is
   * printed as it was written: that is the finding, and it is not that the datum
   * is missing but that nobody can tell whether it is.
   */
  test('matches the list you brought line by line, and prints what it could not place', async () => {
    const user = userEvent.setup()
    renderChange()

    await user.type(screen.getByLabelText('What is it called'), 'CRE concentration MI')
    await user.type(screen.getByLabelText('What is the list called'), 'cre-mi-requirements.csv')
    await user.type(
      screen.getByLabelText('The names on it, one to a line'),
      'Forbearance status\nCounterparty vibe score, monthly',
    )

    await user.click(screen.getByRole('button', { name: 'Next — the scope' }))
    await user.click(within(screen.getByTestId('scope-entities')).getByRole('button', { name: /Mainbank/ }))
    await user.click(screen.getByRole('button', { name: 'Raise it — and see what the agent makes of it' }))

    const residue = screen.getByTestId('import-residue')
    expect(residue).toHaveTextContent('1 of 2 lines names nothing here')
    /*
      Quoted whole, comma and all. In a file a comma separates columns; in a box
      headed *one name to a line* it is part of a name, and cutting it there
      would put half of somebody's phrase in the residue.
    */
    expect(residue).toHaveTextContent('“Counterparty vibe score, monthly”')
    /* And the line it did place is not among them. */
    expect(residue).not.toHaveTextContent('Forbearance status')
  })

  test('will not scope a report that has no name, or raise one with no entity', async () => {
    const user = userEvent.setup()
    renderChange()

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

    /*
      One clause, not the word *usable*. This asked for *usable tomorrow*, and
      the single row accepted here needs a decision — so the assertion was only
      passing while the line printed *0 of these are usable tomorrow*, a clause
      about no rows at all. What the test is about is that the picture comes
      first and is counted: it names one of the three costs, over the row that
      was taken.
    */
    expect(screen.getByTestId('portfolio-picture')).toHaveTextContent(
      /1 (?:is usable tomorrow|needs a decision|needs a delivery agreement)/,
    )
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

    /*
      Asked of the whole line rather than of its opening words. "Requires ·" and
      the agent's name are separate nodes now — the name carries a robot beside
      it and is therefore an element of its own — so a text query over the two
      together finds nothing. What the test is about is unchanged: the panel
      says which capability its answer would need, and now says that it is an
      agent.
    */
    const requires = document.querySelectorAll('.callout__requires')
    expect(requires.length).toBeGreaterThan(0)
    for (const line of requires) {
      expect(line).toHaveTextContent(/^Requires · /)
      expect(within(line as HTMLElement).getByRole('img', { name: 'Agent' })).toBeInTheDocument()
    }
  })

  /**
   * AND IT ONLY SAYS WHAT IS MISSING WHERE SOMETHING IS.
   *
   * The same line ends *Reads A · B · C — of which N do not exist today*, and
   * that clause was unguarded. Four of the capabilities this flow stands on
   * read only registers that already exist, so those panels printed *of which
   * 0 do not exist today* — a clause that subtracts nothing, about a set with
   * nothing in it, on the screen whose subject is what would have to be built.
   *
   * Asked of `readsLine` over every capability the flow declares rather than
   * of a rendered panel, because the panels that print nought sit past a
   * demand and a derivation: a rule that can only be reached by walking eight
   * steps is a rule nothing checks. Both branches are asserted to be reached,
   * so this cannot pass against a catalogue in which the case has gone away.
   */
  test('a capability that reads nothing unbuilt says nothing about what is unbuilt', () => {
    const reading = touchpoints.map((touchpoint) => capabilityById(touchpoint.capabilityId))
    const complete = reading.filter((capability) =>
      capability.reads.every((id) => registerById(id).status !== 'to-build'),
    )

    expect(complete.length).toBeGreaterThan(0)
    expect(complete.length).toBeLessThan(reading.length)

    for (const capability of reading) {
      const said = readsLine(capability)
      const missing = said.match(/of which (\d+) do not exist today/)

      if (complete.includes(capability)) expect(missing, said).toBeNull()
      else expect(Number(missing?.[1]), said).toBeGreaterThan(0)
    }
  })
})
