import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { content } from '../content'
import { BrainstormingHubView } from './BrainstormingHubView'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')
}

test('lists every owner session plus the overview, and nothing else', () => {
  render(<BrainstormingHubView onOpen={() => {}} showFullNames />)
  for (const initiative of content.initiatives) {
    expect(screen.getByRole('button', { name: new RegExp(escapeRegExp(initiative.title), 'i') })).toBeInTheDocument()
  }
  expect(screen.getByRole('button', { name: /overview/i })).toBeInTheDocument()
  expect(screen.getAllByRole('button')).toHaveLength(content.initiatives.length + 1)
})

test('reports which session was opened', async () => {
  const onOpen = vi.fn()
  render(<BrainstormingHubView onOpen={onOpen} showFullNames />)
  await userEvent.click(screen.getByRole('button', { name: /translation/i }))
  expect(onOpen).toHaveBeenCalledWith('translation')
})

test('reports the overview', async () => {
  const onOpen = vi.fn()
  render(<BrainstormingHubView onOpen={onOpen} showFullNames />)
  await userEvent.click(screen.getByRole('button', { name: /overview/i }))
  expect(onOpen).toHaveBeenCalledWith('overview')
})

test('names the owner in full when that is allowed', () => {
  render(<BrainstormingHubView onOpen={() => {}} showFullNames />)
  expect(screen.getByText(/Willem Klomp/)).toBeInTheDocument()
})

test('falls back to initials when full names are withheld', () => {
  render(<BrainstormingHubView onOpen={() => {}} showFullNames={false} />)
  expect(screen.queryByText(/Willem Klomp/)).not.toBeInTheDocument()
  expect(screen.getByText(/\bWK\b/)).toBeInTheDocument()
})
