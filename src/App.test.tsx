import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import { content } from './content'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')
}

test('opens on the start screen, which is three tiles and nothing else', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: /big ticket data/i })).toBeInTheDocument()
  expect(screen.getAllByRole('button')).toHaveLength(2)
})

test('the owner sessions and the overview sit one click in, behind brainstorming', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /brainstorming/i }))
  for (const initiative of content.initiatives) {
    expect(screen.getByRole('button', { name: new RegExp(escapeRegExp(initiative.title), 'i') })).toBeInTheDocument()
  }
  expect(screen.getByRole('button', { name: /overview/i })).toBeInTheDocument()
})

test('selecting an entry point shows a placeholder with a way back', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /brainstorming/i }))
  await userEvent.click(screen.getByRole('button', { name: /overview/i }))
  expect(screen.getByText(/overview/i)).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: /back to start/i }))
  expect(screen.getByRole('heading', { name: /big ticket data/i })).toBeInTheDocument()
})

test('the start screen offers three ways in, one of them not yet built', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: /^brainstorming$/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /^mt storyline$/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /^demo$/i })).toBeInTheDocument()
  expect(screen.getByText(/not built yet/i)).toBeInTheDocument()
})

test('the demo tile opens the role picker — you choose who you are before anything else', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /demo/i }))
  expect(screen.getByRole('heading', { name: /who are you today/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /back to start/i })).toBeInTheDocument()
})
