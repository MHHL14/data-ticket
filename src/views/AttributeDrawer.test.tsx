import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AttributeDrawer } from './AttributeDrawer'

describe('AttributeDrawer', () => {
  test('answers all four block questions', () => {
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    expect(screen.getByRole('heading', { name: 'What it means' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Where it comes from' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'How it gets built' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Can we trust it, and can we prove it' })).toBeInTheDocument()
  })

  test('shows the definition that held at the chosen period', () => {
    const { rerender } = render(<AttributeDrawer attributeId="default-status" period="2022-06" onClose={() => {}} />)
    const early = screen.getByTestId('definition').textContent

    rerender(<AttributeDrawer attributeId="default-status" period="2024-06" onClose={() => {}} />)
    expect(screen.getByTestId('definition').textContent).not.toBe(early)
  })

  test('names the conflict and dates it', () => {
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    expect(screen.getByTestId('conflict')).toHaveTextContent('2023-03')
  })

  test('lists coverage per delivering entity', () => {
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    expect(screen.getByText('Mainbank')).toBeInTheDocument()
    expect(screen.getByText('Clearing')).toBeInTheDocument()
  })

  /**
   * The availability answer sits directly above the table it is derived
   * from, so the two must be readable together. It is decided on the weakest
   * entity past its first year; the entities still onboarding are named
   * rather than silently left out, because an answer that skips two of six
   * entities without saying so is the same defect as one that averaged them
   * away.
   */
  test('names the entity the availability answer rests on', () => {
    render(<AttributeDrawer attributeId="forbearance-status" period="2026-06" onClose={() => {}} />)
    expect(screen.getByTestId('availability-basis')).toHaveTextContent('Neuflize')
  })

  test('names the entities still onboarding rather than dropping them', () => {
    render(<AttributeDrawer attributeId="forbearance-status" period="2026-06" onClose={() => {}} />)
    const basis = screen.getByTestId('availability-basis')
    expect(basis).toHaveTextContent('AAHG')
    expect(basis).toHaveTextContent('Clearing')
  })

  test('marks an onboarding entity in the coverage table', () => {
    render(<AttributeDrawer attributeId="forbearance-status" period="2026-06" onClose={() => {}} />)
    expect(screen.getAllByText(/onboarding/i).length).toBeGreaterThanOrEqual(1)
  })

  test('shows fewer entities as at an early period', () => {
    render(<AttributeDrawer attributeId="default-status" period="2022-01" onClose={() => {}} />)
    expect(screen.queryByText('Clearing')).not.toBeInTheDocument()
  })

  test('names what produced each answer and which registers do not exist yet', () => {
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    expect(screen.getAllByText(/Produced by/).length).toBeGreaterThanOrEqual(4)
    expect(screen.getAllByText('to build').length).toBeGreaterThanOrEqual(1)
  })

  test('handles an attribute with no term at all', () => {
    render(<AttributeDrawer attributeId="legacy-risk-indicator" period="2026-06" onClose={() => {}} />)
    expect(screen.getByTestId('definition')).toHaveTextContent(/no lexicon term/i)
  })

  test('closes', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={onClose} />)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })
})
