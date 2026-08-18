import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'

test('opens on the start screen with five entry points', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: /change process/i })).toBeInTheDocument()
  expect(screen.getAllByRole('button')).toHaveLength(5)
})

test('selecting an entry point shows a placeholder with a way back', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /overview/i }))
  expect(screen.getByText(/overview/i)).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: /back to start/i }))
  expect(screen.getByRole('heading', { name: /change process/i })).toBeInTheDocument()
})
