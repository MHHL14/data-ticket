import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { content, activityById, roleById, workflowActivities } from '../content'
import { TSHIRT_SIZES } from '../content/types'
import { emptySession } from '../session/store'
import type { SessionState } from '../session/types'
import { WorkflowView } from './WorkflowView'

const anacredit = content.useCases.find((u) => u.id === 'anacredit')!
const steps = content.workflow.steps

/**
 * The view is controlled — it hands its session upwards, exactly as the app
 * does — so the tests drive it through the same loop rather than reaching
 * inside it.
 */
function Harness() {
  const [session, setSession] = useState<SessionState>(emptySession())
  return <WorkflowView session={session} onSession={setSession} />
}

function setup() {
  render(<Harness />)
}

function stepButton(number: number) {
  return screen.getByRole('button', { name: new RegExp(`step ${number}\\b`, 'i') })
}

async function openActivity(id: string) {
  const activity = activityById(id)
  await userEvent.click(stepButton(activity.stepNumber))
  const strip = within(screen.getByRole('group', { name: /activities inside this step/i }))
  await userEvent.click(strip.getByRole('button', { name: new RegExp(activity.title, 'i') }))
  return activity
}

/**
 * A persona's surname initial ("Pieter S.") is a stand-alone capital letter
 * and would otherwise trip the build-size check below. Names are allowed on
 * these screens; t-shirt sizes are not, and the two must not be confused.
 */
function withoutPersonaNames(text: string): string {
  return content.roles.reduce((stripped, role) => stripped.split(role.persona.name).join(''), text)
}

test('the rail shows the six official change steps, in order, with their real titles', () => {
  setup()
  expect(screen.getAllByRole('button', { name: /^step \d/i })).toHaveLength(6)
  for (const step of steps) {
    expect(within(stepButton(step.number)).getByText(step.title)).toBeInTheDocument()
  }
  expect(screen.queryByRole('button', { name: /step 7/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /step 10/i })).not.toBeInTheDocument()
})

test('opens on step 1 and on the first activity inside it', () => {
  setup()
  expect(stepButton(1)).toHaveAttribute('aria-current', 'step')
  expect(screen.getByRole('heading', { name: 'Business needs' })).toBeInTheDocument()
  expect(screen.getAllByText('1.1').length).toBeGreaterThan(0)
})

test('a step offers its activities, numbered inside the step rather than as steps of their own', async () => {
  setup()
  await userEvent.click(stepButton(3))
  const strip = screen.getByRole('group', { name: /activities inside this step/i })
  for (const activity of steps[2]!.activities) {
    expect(within(strip).getByText(activity.title)).toBeInTheDocument()
    expect(within(strip).getByText(`3.${activity.sequence}`)).toBeInTheDocument()
  }
})

test('what the human supplies comes before any output, and locks once the agents have run', async () => {
  setup()
  const need = screen.getByLabelText(/describe your data need/i)
  await userEvent.type(need, 'Group-level size classification.')
  expect(need).toHaveValue('Group-level size classification.')

  await userEvent.click(screen.getByRole('button', { name: /derive data requirements/i }))
  expect(await screen.findByTestId('abn-activity-output-business-needs')).toBeInTheDocument()
  expect(screen.getByLabelText(/describe your data need/i)).toBeDisabled()
})

test('the action is named for the work everywhere, and the word "Run" appears nowhere', async () => {
  setup()
  for (const activity of workflowActivities) {
    await openActivity(activity.id)
    expect(screen.queryByRole('button', { name: /^run$/i })).not.toBeInTheDocument()
    if (activity.actionLabel !== undefined) {
      expect(screen.getByRole('button', { name: new RegExp(activity.actionLabel, 'i') })).toBeInTheDocument()
    }
  }
})

test('pressing the action reveals output that was not there before', async () => {
  setup()
  const mapping = await openActivity('frim-mapping')
  const firstLabel = mapping.rows[0]!.label
  expect(screen.queryByText(firstLabel)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: new RegExp(mapping.actionLabel!, 'i') }))
  expect(await screen.findByText(firstLabel)).toBeInTheDocument()
})

test('a row can be adjusted, and afterwards the screen shows the edit and says it was yours', async () => {
  setup()
  const mapping = await openActivity('frim-mapping')
  await userEvent.click(screen.getByRole('button', { name: new RegExp(mapping.actionLabel!, 'i') }))

  const row = mapping.rows[0]!
  const el = await screen.findByTestId(`abn-activity-row-${row.id}`)
  await userEvent.click(within(el).getByRole('button', { name: /adjust/i }))
  const field = within(el).getByRole('textbox', { name: /overwrite the proposal/i })
  await userEvent.clear(field)
  await userEvent.type(field, 'A hand-typed replacement value')
  await userEvent.click(within(el).getByRole('button', { name: /save/i }))

  const after = screen.getByTestId(`abn-activity-row-${row.id}`)
  expect(within(after).getByText('A hand-typed replacement value')).toBeInTheDocument()
  expect(within(after).queryByText(row.proposal)).not.toBeInTheDocument()
  expect(after.dataset.origin).toBe('adjusted')
  expect(screen.getByTestId('abn-activity-summary-frim-mapping').textContent).toContain('Adjusted by you: 1')
})

test('a row added by hand is counted separately, never as something an agent produced', async () => {
  setup()
  const mapping = await openActivity('frim-mapping')
  await userEvent.click(screen.getByRole('button', { name: new RegExp(mapping.actionLabel!, 'i') }))
  await userEvent.click(await screen.findByRole('button', { name: /add a row by hand/i }))
  await userEvent.type(screen.getByLabelText(/what is it/i), 'The one nobody modelled')
  await userEvent.type(screen.getByLabelText(/what should it say/i), 'Needs a term of its own')
  await userEvent.click(screen.getByRole('button', { name: /^add row$/i }))

  expect(screen.getByText('The one nobody modelled')).toBeInTheDocument()
  const summary = screen.getByTestId('abn-activity-summary-frim-mapping').textContent ?? ''
  expect(summary).toContain('Added by hand: 1')
  expect(summary).toContain(`Rows: ${mapping.rows.length + 1}`)
})

test('an open question accepts an answer', async () => {
  setup()
  const activity = workflowActivities.find((a) => a.rows.some((r) => r.uncertainty !== undefined))!
  await openActivity(activity.id)
  await userEvent.click(screen.getByRole('button', { name: new RegExp(activity.actionLabel!, 'i') }))

  const row = activity.rows.find((r) => r.uncertainty !== undefined)!
  const el = await screen.findByTestId(`abn-activity-row-${row.id}`)
  const answer = within(el).getByRole('textbox', { name: /your answer/i })
  await userEvent.type(answer, 'Twelve months, per the regulation.')
  expect(answer).toHaveValue('Twelve months, per the regulation.')
})

test('the persona chip names whoever the current activity belongs to', async () => {
  setup()
  const chip = () => screen.getByTestId('abn-whoami')
  expect(within(chip()).getByText(roleById('grid-user').persona.name)).toBeInTheDocument()

  await openActivity('frim-mapping')
  expect(within(chip()).getByText(roleById('requirements-modelling').persona.name)).toBeInTheDocument()
})

test('approving hands the request on: it visibly leaves, lands with the next person, and the persona switches', async () => {
  setup()
  const activity = await openActivity('dq-requirements')
  const next = workflowActivities[workflowActivities.indexOf(activity) + 1]!
  const nextPerson = roleById(next.performedBy)

  await userEvent.click(screen.getByRole('button', { name: new RegExp(activity.actionLabel!, 'i') }))
  await userEvent.click(await screen.findByRole('button', { name: /request review/i }))
  await userEvent.click(screen.getByRole('button', { name: /approve as/i }))

  const handover = screen.getByTestId('abn-handover')
  expect(within(handover).getByText(/leaves/i)).toBeInTheDocument()
  expect(within(handover).getByText(nextPerson.persona.name)).toBeInTheDocument()

  await userEvent.click(within(handover).getByRole('button', { name: /continue as/i }))
  expect(within(screen.getByTestId('abn-whoami')).getByText(nextPerson.persona.name)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: next.title })).toBeInTheDocument()
})

test('approving into the same desk says the work stays put, rather than faking a crossing', async () => {
  setup()
  const activity = await openActivity('frim-mapping')
  await userEvent.click(screen.getByRole('button', { name: new RegExp(activity.actionLabel!, 'i') }))
  await userEvent.click(await screen.findByRole('button', { name: /request review/i }))
  await userEvent.click(screen.getByRole('button', { name: /approve as/i }))

  const handover = screen.getByTestId('abn-handover')
  expect(within(handover).getByText(/stays on this desk/i)).toBeInTheDocument()
  expect(within(handover).queryByText(/leaves/i)).not.toBeInTheDocument()
})

test('review is a workflow with a named reviewer, not a single button', async () => {
  setup()
  const review = () => within(screen.getByTestId('abn-review'))
  expect(review().getByText(/not yet submitted/i)).toBeInTheDocument()
  expect(review().getByText(activityById('business-needs').raci.reviewer.name)).toBeInTheDocument()
  await userEvent.click(review().getByRole('button', { name: /request review/i }))
  expect(review().getByText(/waiting/i)).toBeInTheDocument()
})

test('the last activity has no agent, says why, and ends the chain rather than handing on', async () => {
  setup()
  const closing = await openActivity('use-case-delivery')
  expect(screen.getByText(closing.noAgentReason!)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /continue →/i })).toBeDisabled()

  await userEvent.click(screen.getByRole('button', { name: /request review/i }))
  await userEvent.click(screen.getByRole('button', { name: /approve as/i }))
  expect(within(screen.getByTestId('abn-handover')).getByText(/end of the chain/i)).toBeInTheDocument()
})

test('the reads and writes come off the platform map, with what does not exist yet marked', async () => {
  setup()
  const panel = screen.getByLabelText(/reads from and writes back to/i)
  expect(within(panel).getAllByText(/to build/i).length).toBeGreaterThan(0)
  expect(within(panel).getAllByText(/exists/i).length).toBeGreaterThan(0)
})

test('the figures on screen match useCases.ts rather than being typed into the component', () => {
  setup()
  const figures = screen.getByLabelText(/figures for this activity/i)
  expect(within(figures).getByText(String(anacredit.requirementCount))).toBeInTheDocument()
  expect(within(figures).getByText(String(anacredit.datasets.length))).toBeInTheDocument()
  expect(within(figures).getByText(String(anacredit.entityCoverage.length))).toBeInTheDocument()
})

test('no activity leaks programme vocabulary: no "initiative", no owner name, no build-size letter', async () => {
  const ownerNames = content.initiatives.flatMap((i) => i.owners.map((o) => o.fullName))
  setup()

  for (const activity of workflowActivities) {
    await openActivity(activity.id)
    if (activity.actionLabel !== undefined) {
      const button = screen.queryByRole('button', { name: new RegExp(activity.actionLabel, 'i') })
      if (button) await userEvent.click(button)
    }
    const text = document.body.textContent ?? ''
    expect(text.toLowerCase()).not.toContain('initiative')
    for (const name of ownerNames) expect(text).not.toContain(name)
    const sizeHaystack = withoutPersonaNames(text)
    for (const size of TSHIRT_SIZES) expect(new RegExp(`\\b${size}\\b`).test(sizeHaystack)).toBe(false)
  }
})

test('a discreet line states the output is prepared in advance and no file is read', () => {
  setup()
  expect(screen.getByText(/prepared in advance/i)).toBeInTheDocument()
})
