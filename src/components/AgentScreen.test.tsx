import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AgentScreen } from './AgentScreen'
import { content } from '../content'

const intake = content.agentScreens.find((s) => s.id === 'intake')!
const mapping = content.agentScreens.find((s) => s.id === 'mapping')!
const sourcing = content.agentScreens.find((s) => s.id === 'sourcing')!
const quality = content.agentScreens.find((s) => s.id === 'quality')!

test('renders every row of the screen', () => {
  render(<AgentScreen screen={intake} />)
  for (const row of intake.rows) {
    expect(screen.getByText(row.label)).toBeInTheDocument()
  }
})

test('shows the reasoning for every row', () => {
  render(<AgentScreen screen={sourcing} />)
  for (const row of sourcing.rows) {
    expect(screen.getByText(row.reasoning)).toBeInTheDocument()
  }
})

test('shows the open question on an uncertain row', () => {
  render(<AgentScreen screen={intake} />)
  const uncertainRow = intake.rows.find((r) => r.uncertainty !== undefined)!
  expect(screen.getByText(uncertainRow.uncertainty!)).toBeInTheDocument()
})

test('offers exactly three human actions per row: accept, adjust, reject', () => {
  render(<AgentScreen screen={intake} />)
  const firstRow = intake.rows[0]!
  const rowEl = screen.getByTestId(`abn-agent-screen-row-${firstRow.id}`)
  expect(within(rowEl).getByRole('button', { name: /accept/i })).toBeInTheDocument()
  expect(within(rowEl).getByRole('button', { name: /adjust/i })).toBeInTheDocument()
  expect(within(rowEl).getByRole('button', { name: /reject/i })).toBeInTheDocument()
})

test('marks the chosen action as pressed, per row', async () => {
  render(<AgentScreen screen={intake} />)
  const firstRow = intake.rows[0]!
  const rowEl = screen.getByTestId(`abn-agent-screen-row-${firstRow.id}`)
  const acceptBtn = within(rowEl).getByRole('button', { name: /accept/i })
  await userEvent.click(acceptBtn)
  expect(acceptBtn).toHaveAttribute('aria-pressed', 'true')
})

test('the mapping screen shows the bucket for every row', () => {
  render(<AgentScreen screen={mapping} />)
  expect(screen.getAllByText(/matched|element expression|new term/i).length).toBeGreaterThanOrEqual(mapping.rows.length)
})

test('the mapping screen shows the portfolio bucket totals from the mapping screen data', () => {
  render(<AgentScreen screen={mapping} />)
  if (mapping.id !== 'mapping') throw new Error('unreachable')
  expect(screen.getByText(String(mapping.bucketTotals.matched))).toBeInTheDocument()
  expect(screen.getByText(String(mapping.bucketTotals.elementExpression))).toBeInTheDocument()
  expect(screen.getByText(String(mapping.bucketTotals.newTerm))).toBeInTheDocument()
})

test('the intake screen shows the portfolio picture figures', () => {
  render(<AgentScreen screen={intake} />)
  if (intake.id !== 'intake') throw new Error('unreachable')
  expect(screen.getByText(String(intake.portfolio.requirementCount))).toBeInTheDocument()
  expect(screen.getByText(String(intake.portfolio.criticalDataElements))).toBeInTheDocument()
})

test('the sourcing screen shows the contradicting candidate where one exists', () => {
  render(<AgentScreen screen={sourcing} />)
  if (sourcing.id !== 'sourcing') throw new Error('unreachable')
  const rowWithContradiction = sourcing.rows.find((r) => r.contradictingCandidate !== undefined)!
  expect(screen.getByText(rowWithContradiction.contradictingCandidate!)).toBeInTheDocument()
})

test('the sourcing screen shows the delivery agreement change per row', () => {
  render(<AgentScreen screen={sourcing} />)
  if (sourcing.id !== 'sourcing') throw new Error('unreachable')
  for (const row of sourcing.rows) {
    expect(screen.getByText(row.deliveryAgreementChange)).toBeInTheDocument()
  }
})

test('the quality screen shows every entity and its checks', () => {
  render(<AgentScreen screen={quality} />)
  if (quality.id !== 'quality') throw new Error('unreachable')
  for (const row of quality.rows) {
    const rowEl = screen.getByTestId(`abn-agent-screen-row-${row.id}`)
    expect(within(rowEl).getByText(row.entity)).toBeInTheDocument()
    for (const check of row.checks) {
      expect(within(rowEl).getByText(check.detail)).toBeInTheDocument()
    }
  }
})
