import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { content } from '../content'
import { StartView } from './StartView'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')
}

test('shows the three section headings', () => {
  render(<StartView onSelect={() => {}} showFullNames />)
  expect(screen.getByRole('heading', { name: /^brainstorming$/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /^mt storyline$/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /^demo$/i })).toBeInTheDocument()
})

test('shows one card per initiative plus the overview', () => {
  render(<StartView onSelect={() => {}} showFullNames />)
  for (const initiative of content.initiatives) {
    expect(screen.getByRole('button', { name: new RegExp(escapeRegExp(initiative.title), 'i') })).toBeInTheDocument()
  }
  expect(screen.getByRole('button', { name: /overview/i })).toBeInTheDocument()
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

test('shows a workflow entrance and reports its selection', async () => {
  const onSelect = vi.fn()
  render(<StartView onSelect={onSelect} showFullNames />)
  const button = screen.getByRole('button', { name: /data requirements workflow/i })
  expect(button).toBeInTheDocument()
  await userEvent.click(button)
  expect(onSelect).toHaveBeenCalledWith('workflow')
})

test('the four owner sessions and the overview sit under the brainstorming heading', () => {
  render(<StartView onSelect={() => {}} showFullNames />)
  const heading = screen.getByRole('heading', { name: /^brainstorming$/i })
  const section = heading.closest('section')
  expect(section).not.toBeNull()
  const scoped = within(section as HTMLElement)
  for (const initiative of content.initiatives) {
    expect(scoped.getByRole('button', { name: new RegExp(escapeRegExp(initiative.title), 'i') })).toBeInTheDocument()
  }
  expect(scoped.getByRole('button', { name: /overview/i })).toBeInTheDocument()
})

test('the workflow entrance sits under the demo heading', () => {
  render(<StartView onSelect={() => {}} showFullNames />)
  const heading = screen.getByRole('heading', { name: /^demo$/i })
  const section = heading.closest('section')
  expect(section).not.toBeNull()
  expect(
    within(section as HTMLElement).getByRole('button', { name: /data requirements workflow/i }),
  ).toBeInTheDocument()
})

test('the MT storyline card is present, marked as not yet built, and is not a button', () => {
  render(<StartView onSelect={() => {}} showFullNames />)
  const heading = screen.getByRole('heading', { name: /^mt storyline$/i })
  const section = heading.closest('section')
  expect(section).not.toBeNull()
  const scoped = within(section as HTMLElement)
  expect(scoped.getByText(/not built yet/i)).toBeInTheDocument()
  expect(scoped.queryByRole('button')).not.toBeInTheDocument()
})
