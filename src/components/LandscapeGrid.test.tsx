import { render, screen, within } from '@testing-library/react'
import { LandscapeGrid } from './LandscapeGrid'
import { content } from '../content'

test('renders one row per step and one column per band, plus the row-header column', () => {
  render(<LandscapeGrid />)
  // Header row + one row per step.
  expect(screen.getAllByRole('row')).toHaveLength(content.steps.length + 1)
  // One column header per band, plus the row-header (step) column.
  expect(screen.getAllByRole('columnheader')).toHaveLength(content.bands.length + 1)
  // One row header per step.
  expect(screen.getAllByRole('rowheader')).toHaveLength(content.steps.length)
})

test('a cell that should be produces is labelled as such', () => {
  render(<LandscapeGrid />)
  const step2 = content.steps.find((s) => s.number === 2)!
  const touch = step2.bands.find((b) => b.relation === 'produces')!
  const band = content.bands.find((b) => b.id === touch.band)!
  expect(screen.getByRole('cell', { name: `Step 2 produces in ${band.label}` })).toBeInTheDocument()
})

test('a step that only consults has no produces cell', () => {
  render(<LandscapeGrid />)
  // Step 1 only consults, on every band it touches.
  const step1 = content.steps.find((s) => s.number === 1)!
  expect(step1.bands.every((b) => b.relation === 'consults')).toBe(true)

  const rows = screen.getAllByRole('row')
  const step1Row = rows.find((row) => within(row).queryByText('Step 1') !== null)!
  expect(within(step1Row).queryByRole('cell', { name: /produces/i })).not.toBeInTheDocument()
  // But it does carry consults cells.
  expect(within(step1Row).getAllByRole('cell', { name: /consults/i }).length).toBeGreaterThan(0)
})

test('every touched band/step pair gets an accessible cell name of the right shape', () => {
  render(<LandscapeGrid />)
  for (const step of content.steps) {
    for (const touch of step.bands) {
      const band = content.bands.find((b) => b.id === touch.band)!
      expect(
        screen.getByRole('cell', { name: `Step ${step.number} ${touch.relation} in ${band.label}` })
      ).toBeInTheDocument()
    }
  }
})
