import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FlowView } from './FlowView'
import { content } from '../content'

test('shows every step when no filter is applied', () => {
  render(<FlowView stepNumbers={null} />)
  expect(screen.getAllByRole('article')).toHaveLength(7)
})

test('shows only the steps of one initiative when filtered', () => {
  render(<FlowView stepNumbers={[1, 2]} />)
  expect(screen.getAllByRole('article')).toHaveLength(2)
})

test('preserves process order regardless of the order stepNumbers is given in', () => {
  render(<FlowView stepNumbers={[5, 3]} />)
  const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
  const step3Index = headings.findIndex((h) => h?.includes(content.steps.find((s) => s.number === 3)!.title))
  const step5Index = headings.findIndex((h) => h?.includes(content.steps.find((s) => s.number === 5)!.title))
  expect(step3Index).toBeGreaterThanOrEqual(0)
  expect(step5Index).toBeGreaterThan(step3Index)
})

test('marks the human gates as stopping points', () => {
  render(<FlowView stepNumbers={null} />)
  const gates = content.flow.filter((n) => n.humanGate !== null)
  expect(screen.getAllByText(/a person decides here/i).length).toBe(gates.length)
})

test('marks steps with no human gate as not gated', () => {
  render(<FlowView stepNumbers={[4]} />)
  expect(screen.queryByText(/a person decides here/i)).not.toBeInTheDocument()
})

test('names the agents acting in each step', () => {
  render(<FlowView stepNumbers={[1]} />)
  expect(screen.getByText(/Model Agent/)).toBeInTheDocument()
})

test('offers to open the agent screen on steps that have one', () => {
  render(<FlowView stepNumbers={[1]} />)
  expect(screen.getByRole('button', { name: /open/i })).toBeInTheDocument()
})

test('offers no agent-screen button on steps without one', () => {
  render(<FlowView stepNumbers={[4, 6, 7]} />)
  expect(screen.queryByRole('button', { name: /open/i })).not.toBeInTheDocument()
})

test('opens the intake agent screen from step 1 and it renders its rows', async () => {
  render(<FlowView stepNumbers={null} />)
  const intakeScreen = content.agentScreens.find((s) => s.id === 'intake')!
  await userEvent.click(screen.getByRole('button', { name: /open the intake scan screen/i }))
  expect(screen.getByText(intakeScreen.rows[0]!.label)).toBeInTheDocument()
})

test('every step that has an agent screen offers a way to open it, for all four', () => {
  render(<FlowView stepNumbers={null} />)
  for (const s of content.agentScreens) {
    expect(screen.getByRole('button', { name: new RegExp(`open the ${s.title}`, 'i') })).toBeInTheDocument()
  }
})
