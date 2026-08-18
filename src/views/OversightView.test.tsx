import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { OversightView } from './OversightView'
import { changeSteps, queueForRole, requestLabel, requestsInFlight, roleById } from '../content'
import type { RoleId } from '../content'

function setup(roleId: RoleId) {
  const onSwitchRole = vi.fn()
  const onOpenWalkthrough = vi.fn()
  const utils = render(
    <OversightView role={roleById(roleId)} onSwitchRole={onSwitchRole} onOpenWalkthrough={onOpenWalkthrough} />,
  )
  return { ...utils, onSwitchRole, onOpenWalkthrough }
}

test('neither oversight role gets a task list', () => {
  for (const roleId of ['dcgs', 'data-product-owner'] as const) {
    const { unmount } = setup(roleId)
    expect(screen.queryByRole('heading', { name: /your queue/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/needs you/i)).not.toBeInTheDocument()
    unmount()
  }
})

test('both show what that person watches, and the two watch different things', () => {
  const { unmount } = setup('dcgs')
  expect(screen.getByText(roleById('dcgs').watches!)).toBeInTheDocument()
  unmount()

  setup('data-product-owner')
  expect(screen.getByText(roleById('data-product-owner').watches!)).toBeInTheDocument()
  expect(screen.queryByText(roleById('dcgs').watches!)).not.toBeInTheDocument()
})

test('governance watches the standard: the quality rules per request, and the gap', () => {
  setup('dcgs')
  const table = screen.getByRole('table')
  for (const request of requestsInFlight()) {
    expect(within(table).getByRole('rowheader', { name: requestLabel(request.useCaseId) })).toBeInTheDocument()
  }
  expect(screen.getByRole('columnheader', { name: /no rule yet/i })).toBeInTheDocument()
})

test('governance sets the requirements and never runs the checks — the screen says so', () => {
  setup('dcgs')
  expect(screen.getByText(/tells you whether the standard held, not whether the checks were executed/i)).toBeInTheDocument()
  expect(screen.getByText(new RegExp(roleById('common-data-integration').persona.name.replace('.', '\\.')))).toBeInTheDocument()
})

test('the lineage trail covers the six steps and calls the governance flow a lane, not a step', () => {
  setup('dcgs')
  const trail = document.querySelectorAll('.abn-oversight__trail-step')
  expect(trail).toHaveLength(changeSteps.length)
  expect(screen.getByText(/is not a step of its own/i)).toBeInTheDocument()
})

test('the chain owner watches throughput: where each request sits and who has it', () => {
  setup('data-product-owner')
  for (const request of requestsInFlight()) {
    expect(screen.getByText(requestLabel(request.useCaseId))).toBeInTheDocument()
  }
  expect(screen.getByText(/nothing here is yours to do/i)).toBeInTheDocument()
})

test('the chain owner sees where the queue is building, per desk', () => {
  setup('data-product-owner')
  const desks = document.querySelectorAll('.abn-oversight__desk')
  expect(desks).toHaveLength(4)
  // Scoped to the one desk: two desks can legitimately hold the same count,
  // so an unscoped match would pass on a view that labelled every desk alike.
  const sourcingRole = roleById('data-sourcing')
  const desk = [...desks].find((d) => d.textContent?.includes(sourcingRole.persona.name))
  expect(desk).toBeDefined()
  expect(within(desk as HTMLElement).getByText(`${queueForRole('data-sourcing').length} waiting`)).toBeInTheDocument()
})

test('the two screens do not show the same figures', () => {
  const { unmount } = setup('dcgs')
  const governance = screen.getByRole('list', { name: /at a glance/i }).textContent
  unmount()

  setup('data-product-owner')
  const chain = screen.getByRole('list', { name: /at a glance/i }).textContent
  expect(governance).not.toBe(chain)
})

test('switching role is reachable from the persona chip', async () => {
  const { onSwitchRole } = setup('dcgs')
  await userEvent.click(screen.getByRole('button', { name: /switch role/i }))
  expect(onSwitchRole).toHaveBeenCalled()
})

test('opening the walkthrough names the request it actually follows', async () => {
  const { onOpenWalkthrough } = setup('data-product-owner')
  await userEvent.click(screen.getByRole('button', { name: new RegExp(requestLabel('anacredit')) }))
  expect(onOpenWalkthrough).toHaveBeenCalled()
})
