import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { ProcessBar } from './ProcessBar'
import { content } from '../content'

test('shows all seven steps regardless of which are highlighted', () => {
  render(<ProcessBar highlightedSteps={[1, 2]} activeStep={1} onSelect={() => {}} />)
  for (const step of content.steps) {
    expect(screen.getByRole('button', { name: new RegExp(`step ${step.number}`, 'i') })).toBeInTheDocument()
  }
})

test('marks steps outside the initiative as dimmed', () => {
  render(<ProcessBar highlightedSteps={[1, 2]} activeStep={1} onSelect={() => {}} />)
  expect(screen.getByRole('button', { name: /step 4/i })).toHaveAttribute('data-dimmed', 'true')
  expect(screen.getByRole('button', { name: /step 2/i })).toHaveAttribute('data-dimmed', 'false')
})

test('marks the active step', () => {
  render(<ProcessBar highlightedSteps={[1, 2]} activeStep={2} onSelect={() => {}} />)
  expect(screen.getByRole('button', { name: /step 2/i })).toHaveAttribute('aria-current', 'step')
})

test('reports the selected step number', async () => {
  const onSelect = vi.fn()
  render(<ProcessBar highlightedSteps={[1, 2]} activeStep={1} onSelect={onSelect} />)
  await userEvent.click(screen.getByRole('button', { name: /step 2/i }))
  expect(onSelect).toHaveBeenCalledWith(2)
})

test('a dimmed step is still reachable', async () => {
  const onSelect = vi.fn()
  render(<ProcessBar highlightedSteps={[1, 2]} activeStep={1} onSelect={onSelect} />)
  await userEvent.click(screen.getByRole('button', { name: /step 5/i }))
  expect(onSelect).toHaveBeenCalledWith(5)
})
