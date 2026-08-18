import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { content } from '../content'
import { TSHIRT_SIZES } from '../content/types'
import { WorkflowView } from './WorkflowView'

const anacredit = content.useCases.find((u) => u.id === 'anacredit')!
const steps = content.workflow.steps

function railStepButton(number: number) {
  return screen.getByRole('button', { name: new RegExp(`step ${number}\\b`, 'i') })
}

test('the rail shows all ten steps, in order, with their titles', () => {
  render(<WorkflowView />)
  const buttons = steps.map((s) => railStepButton(s.number))
  for (const [i, step] of steps.entries()) {
    expect(within(buttons[i]!).getByText(step.title)).toBeInTheDocument()
  }
})

test('the current step is step 1 on open, and it has an agent-driven Run button', () => {
  render(<WorkflowView />)
  expect(railStepButton(1)).toHaveAttribute('aria-current', 'step')
  expect(screen.getByRole('button', { name: /run/i })).toBeInTheDocument()
})

test('step 10 — the no-agent step — gives its reason and renders no Run button', async () => {
  render(<WorkflowView />)
  await userEvent.click(railStepButton(10));
  const closingStep = steps.find((s) => s.number === 10)!
  expect(screen.getByText(closingStep.noAgentReason!)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /run/i })).not.toBeInTheDocument()
})

test('pressing Run reveals output that was not there before', async () => {
  render(<WorkflowView />)
  const frimMapping = steps.find((s) => s.id === 'frim-mapping')!
  await userEvent.click(railStepButton(frimMapping.number))

  const firstRowLabel = frimMapping.rows[0]!.label
  expect(screen.queryByText(firstRowLabel)).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: /run/i }))
  expect(await screen.findByText(firstRowLabel)).toBeInTheDocument()
})

test('a row can be adjusted, and the edited value is what shows afterwards', async () => {
  render(<WorkflowView />)
  const frimMapping = steps.find((s) => s.id === 'frim-mapping')!
  await userEvent.click(railStepButton(frimMapping.number))
  await userEvent.click(screen.getByRole('button', { name: /run/i }))

  const row = frimMapping.rows[0]!
  const rowEl = await screen.findByTestId(`abn-workflow-row-${row.id}`)
  await userEvent.click(within(rowEl).getByRole('button', { name: /adjust/i }))

  const field = within(rowEl).getByRole('textbox', { name: /overwrite/i })
  await userEvent.clear(field)
  await userEvent.type(field, 'A hand-typed replacement value')
  await userEvent.click(within(rowEl).getByRole('button', { name: /save/i }))

  expect(within(rowEl).getByText('A hand-typed replacement value')).toBeInTheDocument()
  expect(within(rowEl).queryByText(row.proposal)).not.toBeInTheDocument()
})

test('an open question accepts an answer', async () => {
  render(<WorkflowView />)
  const step = steps.find((s) => s.rows.some((r) => r.uncertainty !== undefined))!
  await userEvent.click(railStepButton(step.number))
  await userEvent.click(screen.getByRole('button', { name: /run/i }))

  const uncertainRow = step.rows.find((r) => r.uncertainty !== undefined)!
  const rowEl = await screen.findByTestId(`abn-workflow-row-${uncertainRow.id}`)
  const answerField = within(rowEl).getByRole('textbox', { name: /your answer/i })
  await userEvent.type(answerField, 'Twelve months, per the regulation.')
  expect(answerField).toHaveValue('Twelve months, per the regulation.')
})

test('the business-needs step shows the same figures as useCases.ts', async () => {
  render(<WorkflowView />)
  expect(screen.getByText(String(anacredit.requirementCount))).toBeInTheDocument()
  expect(screen.getByText(String(anacredit.datasets.length))).toBeInTheDocument()
})

test('no step leaks programme vocabulary: no "initiative", no owner name, no build-size letter', async () => {
  const ownerNames = content.initiatives.flatMap((i) => i.owners.map((o) => o.fullName))
  render(<WorkflowView />)

  for (const step of steps) {
    await userEvent.click(railStepButton(step.number));
    if (step.agents.length > 0) {
      const runBtn = screen.queryByRole('button', { name: /run/i })
      if (runBtn) await userEvent.click(runBtn)
    }
    const text = document.body.textContent ?? ''
    expect(text.toLowerCase()).not.toContain('initiative')
    for (const name of ownerNames) {
      expect(text).not.toContain(name)
    }
    for (const size of TSHIRT_SIZES) {
      const re = new RegExp(`\\b${size}\\b`)
      expect(re.test(text)).toBe(false)
    }
  }
})

test('a discreet line states the output is prepared in advance', () => {
  render(<WorkflowView />)
  expect(screen.getByText(/prepared in advance/i)).toBeInTheDocument()
})
