import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { StartView } from './StartView'

test('shows one card per initiative plus the overview', () => {
  render(<StartView onSelect={() => {}} showFullNames />)
  expect(screen.getAllByRole('button')).toHaveLength(5)
})

test('shows full names when allowed', () => {
  render(<StartView onSelect={() => {}} showFullNames />)
  expect(screen.getByText(/Willem Klomp/)).toBeInTheDocument()
})

test('shows initials when full names are withheld', () => {
  render(<StartView onSelect={() => {}} showFullNames={false} />)
  expect(screen.queryByText(/Willem Klomp/)).not.toBeInTheDocument()
  expect(screen.getByText(/\bWK\b/)).toBeInTheDocument()
})

test('reports the selected initiative', async () => {
  const onSelect = vi.fn()
  render(<StartView onSelect={onSelect} showFullNames />)
  await userEvent.click(screen.getByRole('button', { name: /translation/i }))
  expect(onSelect).toHaveBeenCalledWith('translation')
})

test('reports the overview selection', async () => {
  const onSelect = vi.fn()
  render(<StartView onSelect={onSelect} showFullNames />)
  await userEvent.click(screen.getByRole('button', { name: /overview/i }))
  expect(onSelect).toHaveBeenCalledWith('overview')
})
