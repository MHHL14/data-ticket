import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProvenancePanel } from './ProvenancePanel'
import { DEFAULT_VIEW } from '../routes'
import { useCases } from '../model/useCases'
import { requirementsForUseCase } from '../model/requirements'
import { requirementTotal } from '../derive/counts'
import { CURRENT_PERIOD } from '../model/periods'
import type { Provenance } from '../model/types'
import { PROVENANCE_TIERS } from '../model/provenance'
import { entities, entityById } from '../model/entities'
import { SessionProvider } from '../ui/SessionContext'

function countIn(tier: Provenance): number {
  return useCases.filter((useCase) => useCase.provenance === tier).length
}

describe('ProvenancePanel', () => {
  test('states all three tiers', () => {
    render(<ProvenancePanel view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByRole('heading', { name: /Where these numbers come from/i })).toBeInTheDocument()
    expect(screen.getByTestId('tier-established')).toBeInTheDocument()
    expect(screen.getByTestId('tier-derived')).toBeInTheDocument()
    expect(screen.getByTestId('tier-assumed')).toBeInTheDocument()
  })

  /**
   * Every figure on this page is counted from the model, including the ones
   * about the model. A page arguing that nothing here is written down must
   * not itself write anything down.
   */
  test('counts the consumers and the tiers in its own prose too', () => {
    render(<ProvenancePanel view={DEFAULT_VIEW} onChange={() => {}} />)
    const header = screen.getByRole('heading', { level: 1 }).parentElement!

    expect(header).toHaveTextContent(`the ${useCases.length} of them add up to`)
    expect(header).not.toHaveTextContent(/the ten of them/i)
    expect(header).toHaveTextContent(`one of ${PROVENANCE_TIERS.length} provenance tiers`)
  })

  test('counts the consumers in each tier rather than stating them', () => {
    render(<ProvenancePanel view={DEFAULT_VIEW} onChange={() => {}} />)
    for (const tier of ['established', 'derived', 'assumed'] as const) {
      const section = screen.getByTestId(`tier-${tier}`)
      expect(section).toHaveTextContent(`${countIn(tier)} of ${useCases.length}`)
      for (const useCase of useCases.filter((candidate) => candidate.provenance === tier)) {
        expect(section).toHaveTextContent(useCase.name)
      }
    }
  })

  /**
   * The figure beside each consumer used to be its declared total on a page
   * whose headline is the requirements raised as at the chosen period, so at
   * any period but the last the ten numbers summed to 558 under a headline of
   * 461. A page arguing that the arithmetic can be checked has to survive
   * being checked.
   */
  /*
    The page reads the latest close now rather than a switch in the top bar, so
    the screen is rendered once and the arithmetic is checked at two periods
    through the model the screen counts from — which is what the test was ever
    really about. The rendered figures are checked against that close below.
  */
  test('the per-consumer figures add up to the total the page states', () => {
    /*
      The arithmetic itself is checked at two months, because it was wrong at
      every month but the last and a page arguing that its figures can be
      checked has to survive being checked at more than one.
    */
    for (const period of ['2024-06', CURRENT_PERIOD]) {
      const total = useCases.reduce((sum, useCase) => sum + requirementsForUseCase(useCase.id, period).length, 0)
      expect(total).toBe(requirementTotal(period))
    }

    /* And the rendered page adds up, at the close it says it counted at. */
    render(<ProvenancePanel view={DEFAULT_VIEW} onChange={() => {}} />)
    for (const useCase of useCases) {
      const section = screen.getByTestId(`tier-${useCase.provenance}`)
      expect(section).toHaveTextContent(
        `${useCase.name} — ${requirementsForUseCase(useCase.id, CURRENT_PERIOD).length}`,
      )
    }
  })

  test('names the one anchor a reader can verify for themselves', () => {
    render(<ProvenancePanel view={DEFAULT_VIEW} onChange={() => {}} />)
    const established = screen.getByTestId('tier-established')
    expect(within(established).getByText(/AnaCredit/)).toBeInTheDocument()
    expect(established).toHaveTextContent(/publicly|published/i)
  })

  test('is not a dead end', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ProvenancePanel view={{ ...DEFAULT_VIEW, about: true }} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /Back to/ }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ about: false }))
  })
})

/**
 * AN OBJECTION TURNED INTO A CONTRIBUTION.
 *
 * The most valuable thing that can happen in the room this is shown in is
 * somebody saying "that coverage figure is wrong". The page that only labels
 * the figure an assumption ends that conversation politely. The page that lets
 * them set it to what they believe, and recounts in front of them, turns it
 * into the most useful five minutes of the session.
 */
function Adjustable() {
  return (
    <SessionProvider storage={null}>
      <ProvenancePanel view={DEFAULT_VIEW} onChange={() => {}} />
    </SessionProvider>
  )
}

function fieldFor(entityId: string): HTMLInputElement {
  return within(screen.getByTestId(`assumption-${entityId}`)).getByRole('spinbutton') as HTMLInputElement
}

describe('the assumptions a reader can disagree with', () => {
  test('offers every delivering entity, at the figure the record assumes', () => {
    render(<Adjustable />)

    for (const entity of entities) {
      const row = screen.getByTestId(`assumption-${entity.id}`)
      expect(row).toHaveTextContent(entity.name)
      expect(fieldFor(entity.id).value).toBe(String(Math.round(entity.targetCoverage * 100)))
    }
  })

  /** Named, so that the control is not six unlabelled boxes to a screen reader. */
  test('every field says which entity it is for', () => {
    render(<Adjustable />)
    for (const entity of entities) {
      expect(within(screen.getByTestId(`assumption-${entity.id}`)).getByLabelText(new RegExp(entity.name, 'i'))).toBe(
        fieldFor(entity.id),
      )
    }
  })

  /**
   * VISIBLE AS AN ADJUSTMENT, NOT AS A NEW RECORD.
   *
   * A control that silently replaced 98% with 60% would have turned a labelled
   * assumption into an unannounced one — the exact failure the three tiers
   * above it exist to prevent.
   */
  test('shows an adjusted figure as an adjustment, beside what the record assumed', async () => {
    const user = userEvent.setup()
    render(<Adjustable />)
    const row = screen.getByTestId('assumption-mainbank')

    expect(row).not.toHaveTextContent(/you set this/i)

    await user.clear(fieldFor('mainbank'))
    await user.type(fieldFor('mainbank'), '60')

    expect(row).toHaveTextContent(/you set this/i)
    expect(row).toHaveTextContent(`${Math.round(entityById('mainbank').targetCoverage * 100)}%`)
  })

  test('says how many assumptions have been moved, and nothing when none have', async () => {
    const user = userEvent.setup()
    render(<Adjustable />)

    expect(screen.queryByTestId('assumptions-adjusted')).not.toBeInTheDocument()

    await user.clear(fieldFor('ics'))
    await user.type(fieldFor('ics'), '20')

    expect(screen.getByTestId('assumptions-adjusted')).toHaveTextContent('1')
  })

  /**
   * The whole reason it is worth building. A control that moved its own number
   * and nothing else would be a slider, and the reader who used it would learn
   * that the environment does not in fact recount.
   */
  test('the figure counted from the assumptions moves when one is adjusted', async () => {
    const user = userEvent.setup()
    render(<Adjustable />)

    const before = screen.getByTestId('assumptions-recount').textContent
    await user.clear(fieldFor('mainbank'))
    await user.type(fieldFor('mainbank'), '5')

    expect(screen.getByTestId('assumptions-recount').textContent).not.toBe(before)
  })

  test('putting them back restores every figure, and the page says nothing is adjusted', async () => {
    const user = userEvent.setup()
    render(<Adjustable />)

    const before = screen.getByTestId('assumptions-recount').textContent
    await user.clear(fieldFor('mainbank'))
    await user.type(fieldFor('mainbank'), '5')
    await user.click(screen.getByRole('button', { name: /back to the assumed figures/i }))

    expect(screen.getByTestId('assumptions-recount').textContent).toBe(before)
    expect(screen.getByTestId('assumption-mainbank')).not.toHaveTextContent(/you set this/i)
    expect(fieldFor('mainbank').value).toBe(String(Math.round(entityById('mainbank').targetCoverage * 100)))
    expect(screen.queryByTestId('assumptions-adjusted')).not.toBeInTheDocument()
  })

  /** Nothing to put back is not a button that does nothing. */
  test('offers nothing to put back until something has been moved', async () => {
    const user = userEvent.setup()
    render(<Adjustable />)

    expect(screen.queryByRole('button', { name: /back to the assumed figures/i })).not.toBeInTheDocument()

    await user.clear(fieldFor('aahg'))
    await user.type(fieldFor('aahg'), '80')

    expect(screen.getByRole('button', { name: /back to the assumed figures/i })).toBeInTheDocument()
  })

  /**
   * A number that came from a person, typed into a box. The field cannot be
   * the place a percentage above a whole book enters the environment.
   */
  test('will not take a figure that is not a share of a book', async () => {
    const user = userEvent.setup()
    render(<Adjustable />)

    await user.clear(fieldFor('clearing'))
    await user.type(fieldFor('clearing'), '400')

    expect(screen.getByTestId('assumption-clearing')).not.toHaveTextContent('400')
    expect(Number(fieldFor('clearing').value)).toBeLessThanOrEqual(100)
  })
})
