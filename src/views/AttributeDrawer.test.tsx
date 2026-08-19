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
