import { render, screen, within } from '@testing-library/react'
import { StepPanel } from './StepPanel'
import { content } from '../content'
import { emptySession } from '../session/store'

const step = content.steps[0]!

test('renders the three layers in order', () => {
  render(<StepPanel step={step} initiativeId="translation" session={emptySession()} onSession={() => {}} />)
  const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
  expect(headings).toEqual(['How this works today', 'What it costs', 'What could change'])
})

test('names who is responsible, accountable and who reviews', () => {
  render(<StepPanel step={step} initiativeId="translation" session={emptySession()} onSession={() => {}} />)
  const today = screen.getByRole('region', { name: /how this works today/i })
  // Scoped to the RACI field itself, not the narrative — steps 3 and 7 do not
  // name anyone in their opening sentence, so the field must carry this on its own.
  const responsibleItem = within(today).getByText('Responsible').closest('.abn-step-panel__raci-item')
  expect(responsibleItem).not.toBeNull()
  expect(responsibleItem).toHaveTextContent(/responsible[^]*GRID/i)
  expect(within(today).getByText(new RegExp(step.accountable, 'i'))).toBeInTheDocument()
  expect(within(today).getByText(new RegExp(step.reviewer, 'i'))).toBeInTheDocument()
})

test('shows what happens to the demo attributes in this step', () => {
  render(<StepPanel step={step} initiativeId="translation" session={emptySession()} onSession={() => {}} />)
  const today = screen.getByRole('region', { name: /how this works today/i })
  expect(within(today).getByText(/Enterprise size indicator/i)).toBeInTheDocument()
})

test('lists only the opportunities of this initiative and step, in sequence', () => {
  render(<StepPanel step={step} initiativeId="translation" session={emptySession()} onSession={() => {}} />)
  const region = screen.getByRole('region', { name: /what could change/i })
  const expected = content.opportunities
    .filter((o) => o.initiativeId === 'translation' && o.stepNumber === step.number)
    .sort((a, b) => a.sequence - b.sequence)
  for (const opportunity of expected) {
    expect(within(region).getByText(opportunity.title)).toBeInTheDocument()
  }
})

test('does not show opportunities from another initiative', () => {
  render(<StepPanel step={step} initiativeId="translation" session={emptySession()} onSession={() => {}} />)
  const region = screen.getByRole('region', { name: /what could change/i })
  const foreign = content.opportunities.find((o) => o.initiativeId !== 'translation')!
  expect(within(region).queryByText(foreign.title)).not.toBeInTheDocument()
})

test('says so plainly when a step has no opportunities for this initiative', () => {
  const lateStep = content.steps.find((s) => s.number === 7)!
  render(<StepPanel step={lateStep} initiativeId="translation" session={emptySession()} onSession={() => {}} />)
  const region = screen.getByRole('region', { name: /what could change/i })
  expect(within(region).getByText(/nothing proposed here yet/i)).toBeInTheDocument()
})

test('records a verdict against the session', async () => {
  const userEvent = (await import('@testing-library/user-event')).default
  let session = emptySession()
  render(<StepPanel step={step} initiativeId="translation" session={session} onSession={(next) => { session = next }} />)
  const region = screen.getByRole('region', { name: /what could change/i })
  await userEvent.click(within(region).getAllByRole('button', { name: /i believe in this/i })[0]!)
  expect(session.responses).toHaveLength(1)
  expect(session.responses[0]!.verdict).toBe('believe')
})
