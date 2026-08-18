import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { QueueView } from './QueueView'
import { queueForRole, requestLabel, roleById, stepFor } from '../content'
import type { RoleId } from '../content'

function setup(roleId: RoleId = 'data-sourcing') {
  const onSwitchRole = vi.fn()
  const onOpenWalkthrough = vi.fn()
  render(<QueueView role={roleById(roleId)} onSwitchRole={onSwitchRole} onOpenWalkthrough={onOpenWalkthrough} />)
  const rows = () => within(screen.getByRole('list', { name: /your queue/i })).getAllByRole('listitem')
  return { onSwitchRole, onOpenWalkthrough, rows }
}

const role = roleById('data-sourcing')

test('opens on the queue of whoever you are, and says what they are accountable for', () => {
  setup()
  expect(screen.getByRole('heading', { name: /your queue/i })).toBeInTheDocument()
  expect(screen.getByText(role.accountableFor)).toBeInTheDocument()
  expect(screen.getByText(role.persona.name)).toBeInTheDocument()
})

test("shows every item in this role's queue and nothing from anybody else's", () => {
  const { rows } = setup()
  expect(rows()).toHaveLength(queueForRole(role.id).length)
})

test('lists the longest wait first — the order the person would actually work it', () => {
  const { rows } = setup()
  const waits = rows().map((row) => {
    const match = /(\d+) days? here/.test(row.textContent ?? '')
    expect(match).toBe(true)
    return Number((row.textContent ?? '').match(/(\d+) days? here/)![1])
  })
  expect([...waits].sort((a, b) => b - a)).toEqual(waits)
})

test('names the step and the sub-activity inside it, since a step is not one piece of work', () => {
  const { rows } = setup()
  const item = queueForRole(role.id)[0]!
  const first = within(rows()[0]!)
  expect(first.getByText(`Step ${item.stepNumber} of 6`)).toBeInTheDocument()
  expect(first.getByText(stepFor(item.stepNumber).title)).toBeInTheDocument()
  expect(first.getByText(item.activity)).toBeInTheDocument()
})

test('an item an agent has prepared shows the preparation and still asks for a decision', () => {
  setup()
  const prepared = queueForRole(role.id).find((item) => item.agentPrepared !== null)!
  expect(screen.getByText(prepared.agentPrepared!)).toBeInTheDocument()
  expect(screen.getByText(prepared.needsYou)).toBeInTheDocument()
})

test('an item nothing has run on says so, and is marked apart from the rest', () => {
  const { rows } = setup()
  const unstarted = queueForRole(role.id).filter((item) => item.agentPrepared === null)
  expect(unstarted.length).toBeGreaterThan(0)
  expect(screen.getAllByText(/nothing prepared yet/i)).toHaveLength(unstarted.length)
  expect(rows().filter((row) => row.dataset.unstarted === 'true')).toHaveLength(unstarted.length)
})

test('counts the queue and the longest wait in the band at the top', () => {
  setup()
  const items = queueForRole(role.id)
  const band = screen.getByRole('list', { name: /at a glance/i })
  expect(within(band).getByText(String(items.length))).toBeInTheDocument()
  expect(within(band).getByText(String(Math.max(...items.map((item) => item.waitingDays))))).toBeInTheDocument()
})

test('switching role is reachable from the persona chip', async () => {
  const { onSwitchRole } = setup()
  await userEvent.click(screen.getByRole('button', { name: /switch role/i }))
  expect(onSwitchRole).toHaveBeenCalled()
})

test('opening the walkthrough names the request it actually follows', async () => {
  const { onOpenWalkthrough } = setup()
  await userEvent.click(screen.getByRole('button', { name: new RegExp(requestLabel('anacredit')) }))
  expect(onOpenWalkthrough).toHaveBeenCalled()
})

test('a different role gets a different queue', () => {
  const { rows } = setup('lexicon-expert')
  expect(rows()).toHaveLength(queueForRole('lexicon-expert').length)
  expect(screen.getByText(roleById('lexicon-expert').persona.name)).toBeInTheDocument()
})

test('shows no programme vocabulary', () => {
  const { container } = render(
    <QueueView role={roleById('common-data-integration')} onSwitchRole={() => {}} onOpenWalkthrough={() => {}} />,
  )
  const text = container.textContent ?? ''
  expect(text).not.toMatch(/\binitiative\b/i)
  expect(text).not.toMatch(/\bstep 7\b/i)
})
