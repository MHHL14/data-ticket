import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { content } from '../content'
import { StartView } from './StartView'

test('shows the three section headings', () => {
  render(<StartView onSelect={() => {}} showFullNames />)
  expect(screen.getByRole('heading', { name: /^brainstorming$/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /^mt storyline$/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /^demo$/i })).toBeInTheDocument()
})

/* The point of the front page: one choice out of three. Anything that adds a
   fourth way out of this screen has turned it back into a menu. */
test('offers exactly two ways in — the third is not built yet', () => {
  render(<StartView onSelect={() => {}} showFullNames />)
  expect(screen.getAllByRole('button')).toHaveLength(2)
})

test('does not list the individual sessions — those live one click in', () => {
  render(<StartView onSelect={() => {}} showFullNames />)
  for (const initiative of content.initiatives) {
    expect(screen.queryByText(initiative.title)).not.toBeInTheDocument()
  }
  expect(screen.queryByText(/Willem Klomp/)).not.toBeInTheDocument()
})

test('the brainstorming tile opens the sessions, and says how many there are', async () => {
  const onSelect = vi.fn()
  render(<StartView onSelect={onSelect} showFullNames />)
  const tile = screen.getByRole('button', { name: /brainstorming/i })
  expect(tile).toHaveTextContent(new RegExp(`${content.initiatives.length} sessions`))
  await userEvent.click(tile)
  expect(onSelect).toHaveBeenCalledWith('brainstorming')
})

test('the demo tile opens the workflow', async () => {
  const onSelect = vi.fn()
  render(<StartView onSelect={onSelect} showFullNames />)
  await userEvent.click(screen.getByRole('button', { name: /demo/i }))
  expect(onSelect).toHaveBeenCalledWith('workflow')
})

test('the MT storyline tile is marked not yet built, and is not clickable', () => {
  render(<StartView onSelect={() => {}} showFullNames />)
  expect(screen.getByText(/not built yet/i)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /mt storyline/i })).not.toBeInTheDocument()
})

test('the demo tile counts the steps of the real process, not a hard-coded number', () => {
  render(<StartView onSelect={() => {}} showFullNames />)
  expect(screen.getByRole('button', { name: /demo/i })).toHaveTextContent(/6 steps/)
})
