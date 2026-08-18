import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { RolePickerView } from './RolePickerView'
import { changeSteps, roleById, roles } from '../content'

test('asks who you are and offers all seven people', () => {
  render(<RolePickerView onPick={() => {}} />)
  expect(screen.getByRole('heading', { name: /who are you today/i })).toBeInTheDocument()
  expect(screen.getAllByRole('button')).toHaveLength(roles.length)
})

test('every card names the person, their job and their team', () => {
  render(<RolePickerView onPick={() => {}} />)
  for (const role of roles) {
    const card = screen.getByRole('button', { name: new RegExp(role.persona.name.replace('.', '\\.')) })
    expect(within(card).getByText(role.persona.jobTitle)).toBeInTheDocument()
    expect(within(card).getByText(role.persona.department)).toBeInTheDocument()
  }
})

test('every card carries an avatar standing in for that person', () => {
  render(<RolePickerView onPick={() => {}} />)
  for (const role of roles) {
    expect(screen.getByRole('img', { name: new RegExp(role.persona.jobTitle) })).toBeInTheDocument()
  }
})

test('a card states the steps that person owns, with the real step titles', () => {
  render(<RolePickerView onPick={() => {}} />)
  const integration = roleById('common-data-integration')
  const card = screen.getByRole('button', { name: new RegExp(integration.persona.name.replace('.', '\\.')) })
  expect(within(card).getByText(/steps 4–5/i)).toBeInTheDocument()
  expect(within(card).getByText(/Apply common transformation logic and integration/)).toBeInTheDocument()
})

test('the requester\'s two steps are shown as the two ends of the chain, not a range', () => {
  render(<RolePickerView onPick={() => {}} />)
  const requester = roleById('grid-user')
  const card = screen.getByRole('button', { name: new RegExp(requester.persona.name.replace('.', '\\.')) })
  expect(within(card).getByText(/steps 1 and 6/i)).toBeInTheDocument()
})

test('the process it places people against is six steps, and no card mentions a seventh', () => {
  render(<RolePickerView onPick={() => {}} />)
  expect(changeSteps).toHaveLength(6)
  expect(screen.queryByText(/step 7/i)).not.toBeInTheDocument()
  expect(screen.queryByText(/governance flow/i)).not.toBeInTheDocument()
})

test('picking a card reports that role — there is no explainer screen in between', async () => {
  const onPick = vi.fn()
  render(<RolePickerView onPick={onPick} />)
  await userEvent.click(screen.getByRole('button', { name: /Annelies K\./ }))
  expect(onPick).toHaveBeenCalledWith('lexicon-expert')
})

test('says plainly that the agents prepare and a person still decides', () => {
  render(<RolePickerView onPick={() => {}} />)
  expect(screen.getByText(/the person decides/i)).toBeInTheDocument()
})

test('shows no programme vocabulary', () => {
  const { container } = render(<RolePickerView onPick={() => {}} />)
  const text = container.textContent ?? ''
  expect(text).not.toMatch(/\binitiative\b/i)
  expect(text).not.toMatch(/\blever\b/i)
  expect(text).not.toMatch(/\bbusiness case\b/i)
})
