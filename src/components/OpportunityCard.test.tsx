import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { OpportunityCard } from './OpportunityCard'
import { content } from '../content'

const opportunity = content.opportunities[0]!

test('always shows what stays with the human', () => {
  render(<OpportunityCard opportunity={opportunity} response={null} onRespond={() => {}} />)
  expect(screen.getByText(/what stays with you/i)).toBeInTheDocument()
})

test('shows the build and value estimates', () => {
  render(<OpportunityCard opportunity={opportunity} response={null} onRespond={() => {}} />)
  expect(screen.getByLabelText(/build effort/i)).toBeInTheDocument()
  expect(screen.getByLabelText(/value/i)).toBeInTheDocument()
})

test('shows which lever this opportunity pulls', () => {
  render(<OpportunityCard opportunity={opportunity} response={null} onRespond={() => {}} />)
  expect(screen.getByLabelText(/lever/i)).toBeInTheDocument()
})

test('offers exactly three verdicts', () => {
  render(<OpportunityCard opportunity={opportunity} response={null} onRespond={() => {}} />)
  expect(screen.getByRole('button', { name: /i believe in this/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /cannot work/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /can work if/i })).toBeInTheDocument()
})

test('asks for a reason when the verdict is blocked', async () => {
  const onRespond = vi.fn()
  render(<OpportunityCard opportunity={opportunity} response={null} onRespond={onRespond} />)
  await userEvent.click(screen.getByRole('button', { name: /cannot work/i }))
  expect(onRespond).toHaveBeenCalledWith(expect.objectContaining({ verdict: 'blocked' }))
})

test('asks for a condition when the verdict is conditional', () => {
  const response = { opportunityId: opportunity.id, verdict: 'conditional' as const, note: '', buildSize: null, materialitySize: null }
  render(<OpportunityCard opportunity={opportunity} response={response} onRespond={() => {}} />)
  expect(screen.getByRole('textbox')).toBeInTheDocument()
})

test('does not ask for a note when the verdict is believe', () => {
  const response = { opportunityId: opportunity.id, verdict: 'believe' as const, note: '', buildSize: null, materialitySize: null }
  render(<OpportunityCard opportunity={opportunity} response={response} onRespond={() => {}} />)
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
})

test('marks the chosen verdict as pressed', () => {
  const response = { opportunityId: opportunity.id, verdict: 'believe' as const, note: '', buildSize: null, materialitySize: null }
  render(<OpportunityCard opportunity={opportunity} response={response} onRespond={() => {}} />)
  expect(screen.getByRole('button', { name: /i believe in this/i })).toHaveAttribute('aria-pressed', 'true')
})

test('keeps an existing note when the verdict is changed', async () => {
  const onRespond = vi.fn()
  const response = { opportunityId: opportunity.id, verdict: 'blocked' as const, note: 'no access to the domain models', buildSize: null, materialitySize: null }
  render(<OpportunityCard opportunity={opportunity} response={response} onRespond={onRespond} />)
  await userEvent.click(screen.getByRole('button', { name: /can work if/i }))
  expect(onRespond).toHaveBeenCalledWith(expect.objectContaining({ verdict: 'conditional', note: 'no access to the domain models' }))
})
