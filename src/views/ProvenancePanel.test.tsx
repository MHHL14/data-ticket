import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProvenancePanel } from './ProvenancePanel'
import { DEFAULT_VIEW } from '../routes'
import { useCases } from '../model/useCases'
import type { Provenance } from '../model/types'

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
