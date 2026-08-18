import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import { content } from './content'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')
}

test('opens on the start screen with an entry point per initiative plus the overview', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: /change process/i })).toBeInTheDocument()
  for (const initiative of content.initiatives) {
    expect(screen.getByRole('button', { name: new RegExp(escapeRegExp(initiative.title), 'i') })).toBeInTheDocument()
  }
  expect(screen.getByRole('button', { name: /overview/i })).toBeInTheDocument()
})

test('selecting an entry point shows a placeholder with a way back', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /overview/i }))
  expect(screen.getByText(/overview/i)).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: /back to start/i }))
  expect(screen.getByRole('heading', { name: /change process/i })).toBeInTheDocument()
})

test('the start screen offers three ways in, one of them not yet built', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: /^brainstorming$/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /^mt storyline$/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /^demo$/i })).toBeInTheDocument()
  expect(screen.getByText(/not built yet/i)).toBeInTheDocument()
})

test('the workflow entrance opens the demo', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /data requirements workflow/i }))
  expect(screen.getByRole('button', { name: /back to start/i })).toBeInTheDocument()
})
