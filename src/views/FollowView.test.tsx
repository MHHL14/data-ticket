import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { FollowView } from './FollowView'
import { followedRequests, requestLabel, requestTriggers, roleById, stepFor } from '../content'

const role = roleById('grid-user')

function setup() {
  const onSwitchRole = vi.fn()
  const onOpenWalkthrough = vi.fn()
  render(<FollowView role={role} onSwitchRole={onSwitchRole} onOpenWalkthrough={onOpenWalkthrough} />)
  const rows = () => within(screen.getByRole('list', { name: /in flight/i })).getAllByRole('listitem')
  return { onSwitchRole, onOpenWalkthrough, rows }
}

test('opens on the requester\'s own requests, not on a work queue', () => {
  setup()
  expect(screen.getByRole('heading', { name: /your requests/i })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: /your queue/i })).not.toBeInTheDocument()
  expect(screen.getByText(role.persona.name)).toBeInTheDocument()
})

test('offers exactly the three triggers, and a regulatory change is not one of them', () => {
  setup()
  const panel = screen.getByRole('list', { name: /how a new request starts/i })
  const buttons = within(panel).getAllByRole('button')
  expect(buttons).toHaveLength(3)
  for (const trigger of requestTriggers) {
    expect(within(panel).getByRole('button', { name: new RegExp(trigger.label, 'i') })).toBeInTheDocument()
  }
  expect(within(panel).queryByRole('button', { name: /regulat/i })).not.toBeInTheDocument()
})

test('states the scope boundary as context rather than hiding it', () => {
  setup()
  expect(screen.getByText(/horizon scanning/i)).toBeInTheDocument()
})

test('choosing a trigger says where the request would start', async () => {
  setup()
  await userEvent.click(screen.getByRole('button', { name: /new use case/i }))
  const status = screen.getByRole('status')
  expect(status).toHaveTextContent(/new use case/i)
  expect(status).toHaveTextContent(/step 1/i)
})

test('a chosen trigger is the only one marked as chosen', async () => {
  setup()
  await userEvent.click(screen.getByRole('button', { name: /source or entity change/i }))
  const panel = screen.getByRole('list', { name: /how a new request starts/i })
  const pressed = within(panel)
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
  expect(pressed).toHaveLength(1)
  expect(pressed[0]).toHaveTextContent(/source or entity change/i)
})

test('shows each of her requests, where it hangs and who is holding it', () => {
  const { rows } = setup()
  expect(rows()).toHaveLength(followedRequests.length)

  for (const request of followedRequests) {
    const row = rows().find((node) => node.textContent?.includes(requestLabel(request.useCaseId)))!
    const scoped = within(row)
    expect(scoped.getByText(`Step ${request.stepNumber}`)).toBeInTheDocument()
    expect(scoped.getByText(stepFor(request.stepNumber).title)).toBeInTheDocument()
    expect(scoped.getByText(request.stuckOn)).toBeInTheDocument()
    expect(scoped.getByText(roleById(request.withRoleId).persona.name)).toBeInTheDocument()
  }
})

test('counts the process as six steps', () => {
  const { rows } = setup()
  expect(within(rows()[0]!).getByText('of 6')).toBeInTheDocument()
  expect(screen.queryByText(/of 10/)).not.toBeInTheDocument()
})

test('says plainly that nothing comes back until the last step', () => {
  setup()
  expect(screen.getByText(/nothing comes back to you until step 6/i)).toBeInTheDocument()
})

test('switching role is reachable from the persona chip', async () => {
  const { onSwitchRole } = setup()
  await userEvent.click(screen.getByRole('button', { name: /switch role/i }))
  expect(onSwitchRole).toHaveBeenCalled()
})

test('following the walkthrough names the request it actually follows', async () => {
  const { onOpenWalkthrough } = setup()
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`Follow ${requestLabel('anacredit')}`) }))
  expect(onOpenWalkthrough).toHaveBeenCalled()
})
