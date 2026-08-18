import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { PersonaBar } from './PersonaBar'
import { content, roleById } from '../content'

test('names the person you currently are, with their job and team', () => {
  const role = roleById('data-sourcing')
  render(<PersonaBar role={role} onSwitchRole={() => {}} />)
  expect(screen.getByText(role.persona.name)).toBeInTheDocument()
  expect(screen.getByText(new RegExp(role.persona.jobTitle))).toBeInTheDocument()
  expect(screen.getByText(new RegExp(role.persona.department))).toBeInTheDocument()
})

test('sets the wordmark as text — the brand mark is never recoloured for a dark bar', () => {
  const { container } = render(<PersonaBar role={roleById('grid-user')} onSwitchRole={() => {}} />)
  expect(screen.getByText('ABN AMRO')).toBeInTheDocument()
  expect(container.querySelector('img')).toBeNull()
})

test('names the product from the workflow, not from a string typed in here', () => {
  render(<PersonaBar role={roleById('grid-user')} onSwitchRole={() => {}} />)
  expect(screen.getByText(content.workflow.context.productName)).toBeInTheDocument()
})

test('switching role is reachable from the chip itself', async () => {
  const onSwitchRole = vi.fn()
  render(<PersonaBar role={roleById('dcgs')} onSwitchRole={onSwitchRole} />)
  await userEvent.click(screen.getByRole('button', { name: /switch role/i }))
  expect(onSwitchRole).toHaveBeenCalledTimes(1)
})

test('shows the avatar of whichever persona it was given', () => {
  const role = roleById('dcgs')
  render(<PersonaBar role={role} onSwitchRole={() => {}} />)
  expect(screen.getByRole('img', { name: new RegExp(role.persona.name) })).toBeInTheDocument()
})
