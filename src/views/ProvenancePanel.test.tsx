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
  test('the per-consumer figures add up to the total the page states', () => {
    for (const period of ['2024-06', CURRENT_PERIOD]) {
      const { unmount } = render(<ProvenancePanel view={{ ...DEFAULT_VIEW, period }} onChange={() => {}} />)

      const total = useCases.reduce((sum, useCase) => sum + requirementsForUseCase(useCase.id, period).length, 0)
      expect(total).toBe(requirementTotal(period))

      for (const useCase of useCases) {
        const section = screen.getByTestId(`tier-${useCase.provenance}`)
        expect(section).toHaveTextContent(`${useCase.name} — ${requirementsForUseCase(useCase.id, period).length}`)
      }

      unmount()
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
