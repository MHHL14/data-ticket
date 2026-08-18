import { render, screen, within } from '@testing-library/react'
import { OverviewView, deriveComponents } from './OverviewView'
import { emptySession } from '../session/store'
import { content } from '../content'
import type { SessionState } from '../session/types'

function setup(session: SessionState = emptySession()) {
  return render(<OverviewView session={session} showFullNames />)
}

test('renders the full flow, unfiltered', () => {
  setup()
  expect(screen.getAllByRole('article')).toHaveLength(content.steps.length)
})

test('renders the landscape grid, one cell per touched step/band pair', () => {
  setup()
  const step2 = content.steps.find((s) => s.number === 2)!
  const touch = step2.bands.find((b) => b.relation === 'produces')!
  const band = content.bands.find((b) => b.id === touch.band)!
  expect(screen.getByRole('cell', { name: `Step 2 produces in ${band.label}` })).toBeInTheDocument()
})

test('says the landscape mapping is derived, to be checked with the data architect', () => {
  setup()
  expect(screen.getByText(/this step-to-landscape mapping is derived/i)).toBeInTheDocument()
  expect(screen.getAllByText(/data architect/i).length).toBeGreaterThan(0)
})

test('with an empty session it says so rather than showing zeros', () => {
  setup(emptySession())
  expect(screen.getByText(/no session input/i)).toBeInTheDocument()
  expect(screen.queryByText(/believed/i)).not.toBeInTheDocument()
  expect(screen.queryByText(/ruled out/i)).not.toBeInTheDocument()
})

test('with a conditional response, the condition text appears', () => {
  const session = emptySession()
  session.responses.push({
    opportunityId: 'machine-readable-sourcing-agreements',
    verdict: 'conditional',
    note: 'Only if the DSA template is redesigned first',
    buildSize: null,
    materialitySize: null,
  })
  setup(session)
  expect(screen.getByText(/only if the dsa template is redesigned first/i)).toBeInTheDocument()
})

test('with an addition, the owner is credited', () => {
  const session = emptySession()
  session.additions.push({
    id: 'own-1',
    initiativeId: 'sourcing',
    stepNumber: 3,
    title: 'Reuse the previous sourcing agreement',
    note: '',
  })
  setup(session)
  const item = screen.getByText(/reuse the previous sourcing agreement/i).closest('li')!
  expect(within(item).getByText(/christel rademan/i)).toBeInTheDocument()
})

test('counts how many initiatives have any input at all', () => {
  const session = emptySession()
  session.responses.push({
    opportunityId: 'machine-readable-sourcing-agreements', // initiative: sourcing
    verdict: 'believe',
    note: '',
    buildSize: null,
    materialitySize: null,
  })
  setup(session)
  expect(screen.getByText(/1 of 4 initiatives/i)).toBeInTheDocument()
})

test('the components section lists components ordered by how many opportunities wait on them', () => {
  setup()
  const components = deriveComponents()
  expect(components.length).toBeGreaterThan(1)
  for (let i = 0; i < components.length - 1; i++) {
    expect(components[i]!.opportunityCount).toBeGreaterThanOrEqual(components[i + 1]!.opportunityCount)
  }

  const table = screen.getByRole('table', { name: /components/i })
  const rows = within(table)
    .getAllByRole('row')
    .filter((row) => within(row).queryByRole('rowheader') !== null)
  expect(rows.length).toBe(components.length)
  const renderedLabels = rows.map((row) => within(row).getByRole('rowheader').textContent)
  expect(renderedLabels).toEqual(components.map((c) => c.label))
})

test('no component carries a status value', () => {
  setup()
  const statusCells = screen.getAllByTestId('component-status')
  expect(statusCells.length).toBeGreaterThan(0)
  for (const cell of statusCells) {
    expect(cell).toBeEmptyDOMElement()
  }
})
