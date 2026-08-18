import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { ActivityPanel, type ActivityHandlers } from './ActivityPanel'
import { activityById, nextActivity, platformsForStep, roleById } from '../content'
import type { ActivityState } from '../session/types'
import { addRow, editRow, initialActivityState, runActivity } from '../session/workflowSession'

const mapping = activityById('frim-mapping')
const closing = activityById('use-case-delivery')

function handlers(): ActivityHandlers {
  return {
    onToggleOption: vi.fn(),
    onText: vi.fn(),
    onImport: vi.fn(),
    onRun: vi.fn(),
    onMarkRow: vi.fn(),
    onEditRow: vi.fn(),
    onAnswerRow: vi.fn(),
    onAddRow: vi.fn(),
    onRequestReview: vi.fn(),
    onApprove: vi.fn(),
  }
}

function setup(activity = mapping, state?: ActivityState) {
  const spies = handlers()
  render(
    <ActivityPanel
      activity={activity}
      state={state ?? initialActivityState(activity)}
      next={nextActivity(activity.id)}
      isRunning={false}
      handlers={spies}
    />,
  )
  return spies
}

test('leads with the number, the title and the one line', () => {
  setup()
  expect(screen.getByText('2.1')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: mapping.title })).toBeInTheDocument()
  expect(screen.getByText(mapping.oneLine)).toBeInTheDocument()
})

test('shows all three RACI roles without being asked, and the person behind each named one', () => {
  setup()
  const raci = screen.getByLabelText(/who is responsible/i)
  expect(within(raci).getByText('Responsible')).toBeInTheDocument()
  expect(within(raci).getByText('Accountable')).toBeInTheDocument()
  expect(within(raci).getByText('Reviewer')).toBeInTheDocument()
  expect(within(raci).getByText(mapping.raci.reviewer.name)).toBeInTheDocument()
  expect(within(raci).getByText(roleById('lexicon-expert').persona.name)).toBeInTheDocument()
})

test('the action button is named for the work, and pressing it runs the activity', async () => {
  const spies = setup()
  const button = screen.getByRole('button', { name: new RegExp(mapping.actionLabel!, 'i') })
  expect(screen.queryByRole('button', { name: /^run$/i })).not.toBeInTheDocument()
  await userEvent.click(button)
  expect(spies.onRun).toHaveBeenCalled()
})

test('no output is on screen until the action has been pressed', () => {
  setup()
  expect(screen.queryByText(mapping.rows[0]!.proposal)).not.toBeInTheDocument()
  expect(screen.queryByTestId(`abn-activity-output-${mapping.id}`)).not.toBeInTheDocument()
})

test('once it has run, every row shows with its reasoning and its agent', () => {
  setup(mapping, runActivity(initialActivityState(mapping)))
  for (const row of mapping.rows) {
    const el = screen.getByTestId(`abn-activity-row-${row.id}`)
    expect(within(el).getByText(row.proposal)).toBeInTheDocument()
    expect(within(el).getByText(row.reasoning)).toBeInTheDocument()
  }
  expect(screen.getAllByText('Lexicon Matcher').length).toBeGreaterThan(0)
})

test('the summary line is computed from the rows, not typed in', () => {
  setup(mapping, runActivity(initialActivityState(mapping)))
  const summary = screen.getByTestId(`abn-activity-summary-${mapping.id}`).textContent ?? ''
  expect(summary).toContain(`Rows: ${mapping.rows.length}`)
  expect(summary).toContain('Datasets:')
})

test('a filter narrows the rows and the summary line follows it', async () => {
  setup(mapping, runActivity(initialActivityState(mapping)))
  await userEvent.click(screen.getByRole('button', { name: /settled only/i }))
  const settled = mapping.rows.filter((row) => row.attention === 'settled')
  expect(screen.getByTestId(`abn-activity-summary-${mapping.id}`).textContent).toContain(`Rows: ${settled.length}`)
  expect(screen.queryByTestId(`abn-activity-row-${mapping.rows.find((r) => r.attention === 'new')!.id}`)).toBeNull()
})

test('the tabs come from the rows themselves', async () => {
  setup(mapping, runActivity(initialActivityState(mapping)))
  const group = mapping.rows[0]!.group!
  await userEvent.click(screen.getByRole('button', { name: group }))
  expect(screen.getByTestId(`abn-activity-summary-${mapping.id}`).textContent).toContain('Datasets: 1')
})

test('a row can be adjusted, and the panel asks for the new text', async () => {
  const spies = setup(mapping, runActivity(initialActivityState(mapping)))
  const row = mapping.rows[0]!
  const el = screen.getByTestId(`abn-activity-row-${row.id}`)
  await userEvent.click(within(el).getByRole('button', { name: /adjust/i }))
  const field = within(el).getByRole('textbox', { name: /overwrite the proposal/i })
  await userEvent.clear(field)
  await userEvent.type(field, 'What a person wrote')
  await userEvent.click(within(el).getByRole('button', { name: /save/i }))
  expect(spies.onEditRow).toHaveBeenCalledWith(row.id, 'What a person wrote')
})

test('an adjusted row is marked as adjusted, so the screen never passes it off as agent output', () => {
  const row = mapping.rows[0]!
  setup(mapping, editRow(runActivity(initialActivityState(mapping)), row.id, 'Rewritten'))
  const el = screen.getByTestId(`abn-activity-row-${row.id}`)
  expect(el.dataset.origin).toBe('adjusted')
  expect(within(el).getByText(/adjusted by you/i)).toBeInTheDocument()
})

test('a row added by hand is marked as such and carries no agent byline', () => {
  const state = addRow(runActivity(initialActivityState(mapping)), {
    id: 'by-hand-1',
    label: 'The one the agent missed',
    proposal: 'Typed in by a person.',
  })
  setup(mapping, state)
  const el = screen.getByTestId('abn-activity-row-by-hand-1')
  expect(el.dataset.origin).toBe('by-hand')
  expect(within(el).getByText('Added by hand')).toBeInTheDocument()
  expect(within(el).getByText(/no agent proposed this/i)).toBeInTheDocument()
})

test('adding a row by hand is offered on the output, and reports the new row', async () => {
  const spies = setup(mapping, runActivity(initialActivityState(mapping)))
  await userEvent.click(screen.getByRole('button', { name: /add a row by hand/i }))
  await userEvent.type(screen.getByLabelText(/what is it/i), 'Missing requirement')
  await userEvent.type(screen.getByLabelText(/what should it say/i), 'Needs its own term')
  await userEvent.click(screen.getByRole('button', { name: /^add row$/i }))
  expect(spies.onAddRow).toHaveBeenCalledWith('Missing requirement', 'Needs its own term')
})

test('export is offered on the output — these people live in spreadsheets', () => {
  setup(mapping, runActivity(initialActivityState(mapping)))
  expect(screen.getByRole('button', { name: /export/i })).toBeInTheDocument()
})

test('review is a workflow: it names the reviewer and is requested, not pressed', async () => {
  const spies = setup()
  const review = within(screen.getByTestId('abn-review'))
  expect(review.getByText(/not yet submitted/i)).toBeInTheDocument()
  expect(review.getByText(roleById('lexicon-expert').persona.name, { exact: false })).toBeInTheDocument()
  await userEvent.click(review.getByRole('button', { name: /request review/i }))
  expect(spies.onRequestReview).toHaveBeenCalled()
})

test('a pending review says plainly that nothing moves until a person looks at it', () => {
  setup(mapping, { ...initialActivityState(mapping), review: 'pending' })
  expect(screen.getByText(/waiting/i)).toBeInTheDocument()
  expect(screen.getByText(/no agent shortens/i)).toBeInTheDocument()
})

test('an approved activity that changes hands names who it went on to', () => {
  const dq = activityById('dq-requirements')
  setup(dq, { ...initialActivityState(dq), review: 'approved' })
  expect(screen.getByText(/approved by/i)).toBeInTheDocument()
  expect(screen.getByText(/handed on to/i)).toBeInTheDocument()
})

test('an approved activity whose next step is the same desk says so instead of faking a handover', () => {
  setup(mapping, { ...initialActivityState(mapping), review: 'approved' })
  expect(screen.getByText(/stays on this desk/i)).toBeInTheDocument()
  expect(screen.queryByText(/handed on to/i)).not.toBeInTheDocument()
})

test('what the step reads from and writes to is read out of the platform map, existing marked apart from to-build', () => {
  setup()
  const panel = screen.getByLabelText(/reads from and writes back to/i)
  for (const platform of platformsForStep(mapping.stepNumber, 'reads')) {
    expect(within(panel).getAllByText(platform.name).length).toBeGreaterThan(0)
  }
  expect(within(panel).getAllByText(/to build/i).length).toBeGreaterThan(0)
  expect(within(panel).getAllByText(/exists/i).length).toBeGreaterThan(0)
})

test('where no agent works, the panel says so and offers no action button', () => {
  setup(closing)
  expect(screen.getByText(/no agent works on this activity/i)).toBeInTheDocument()
  expect(screen.getByText(closing.noAgentReason!)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /run|derive|match|assemble/i })).not.toBeInTheDocument()
})

test('the no-agent activity still asks the human for what only a human can give', () => {
  setup(closing)
  expect(screen.getByLabelText(/restate the original question/i)).toBeInTheDocument()
})
