import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { ContextInputs } from './ContextInputs'
import { activityById } from '../content'
import { initialActivityState } from '../session/workflowSession'

const activity = activityById('business-needs')

function setup(disabled = false) {
  const onToggleOption = vi.fn()
  const onText = vi.fn()
  const onImport = vi.fn()
  render(
    <ContextInputs
      inputs={activity.contextInputs}
      state={initialActivityState(activity)}
      onToggleOption={onToggleOption}
      onText={onText}
      onImport={onImport}
      disabled={disabled}
    />,
  )
  return { onToggleOption, onText, onImport }
}

test('states plainly that the agents work inside what you give them', () => {
  setup()
  expect(screen.getByText(/the agents work inside what you give them/i)).toBeInTheDocument()
})

test('every declared input is rendered as a control, with its help text', () => {
  setup()
  for (const input of activity.contextInputs) {
    expect(screen.getByText(input.help)).toBeInTheDocument()
  }
})

test('a multi-select renders one tickable option per declared option, pre-ticked from the defaults', () => {
  setup()
  const entities = activity.contextInputs.find((input) => input.id === 'entities')!
  if (entities.kind !== 'selection') throw new Error('expected a selection')
  const group = screen.getByRole('group', { name: entities.label })
  const boxes = within(group).getAllByRole('checkbox')
  expect(boxes).toHaveLength(entities.options.length)
  expect(boxes.every((box) => (box as HTMLInputElement).checked)).toBe(true)
})

test('the report picker is a one-of-these choice, not a pile of tickboxes', () => {
  setup()
  const report = activity.contextInputs.find((input) => input.id === 'report')!
  const group = screen.getByRole('group', { name: report.label })
  expect(within(group).getAllByRole('radio')).toHaveLength(
    report.kind === 'selection' ? report.options.length : 0,
  )
})

test('the specific template within a regulation is offered, not just the regulation', () => {
  setup()
  expect(screen.getByRole('radio', { name: /FINREP F 18\.00/ })).toBeInTheDocument()
})

test('unticking an option reports the change rather than swallowing it', async () => {
  const { onToggleOption } = setup()
  await userEvent.click(screen.getByRole('checkbox', { name: /Mainbank/ }))
  expect(onToggleOption).toHaveBeenCalledWith('entities', 'Mainbank', true)
})

test('the free-text box takes what you type', async () => {
  const { onText } = setup()
  await userEvent.type(screen.getByLabelText(/describe your data need/i), 'W')
  expect(onText).toHaveBeenCalledWith('need', 'W')
})

test('the import is a real drop zone naming the formats it takes', () => {
  setup()
  const file = screen.getByLabelText(/drop a file here/i)
  expect(file).toHaveAttribute('accept', '.csv,.xlsx')
})

test('everything locks once the agents have run, so the output cannot outlive its context', () => {
  setup(true)
  expect(screen.getByLabelText(/describe your data need/i)).toBeDisabled()
  expect(screen.getByRole('checkbox', { name: /Mainbank/ })).toBeDisabled()
})

test('an activity with no context inputs renders nothing at all', () => {
  const { container } = render(
    <ContextInputs
      inputs={[]}
      state={initialActivityState(activityById('gap-analysis'))}
      onToggleOption={() => {}}
      onText={() => {}}
      onImport={() => {}}
      disabled={false}
    />,
  )
  expect(container).toBeEmptyDOMElement()
})
