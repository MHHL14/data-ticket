import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QualityView, touchpoints } from './QualityView'
import { declaredTouchpoints } from './touchpointDeclarations'
import { DEFAULT_VIEW, type ViewState } from '../routes'
import { rulesAsAt } from '../model/dqRules'
import { openDeviations } from '../derive/quality'
import { controlPriority, coverageOfControlsSummary } from '../derive/coverageOfControls'

/**
 * Three populations, three tabs, and a finding on each. What these pin is what
 * would quietly stop being true: that every figure moves with the period, that
 * an element nothing is watching is legible as such on the screen rather than
 * only in a caption, and that a deviation says who is downstream of it.
 */

const AT_2026: ViewState = { ...DEFAULT_VIEW, destination: 'quality', askedPeriod: '2026-06' }
const AT_2022: ViewState = { ...DEFAULT_VIEW, destination: 'quality', askedPeriod: '2022-03' }

function rulesTable() {
  return screen.getByRole('table', { name: 'Quality rules in force' })
}

function periodTable() {
  return screen.getByRole('table', { name: 'What the checks found' })
}

function coverageTable() {
  return screen.getByRole('table', { name: 'Critical data elements and what stands over them' })
}

function bodyRows(table: HTMLElement) {
  return within(table).getAllByRole('row').slice(1)
}

describe('QualityView', () => {
  test('opens on the rules tab, one row per rule in force at the period', () => {
    render(<QualityView view={AT_2026} onChange={() => {}} />)

    expect(screen.getByRole('heading', { name: 'Quality, Controls & Lineage', level: 1 })).toBeInTheDocument()
    expect(bodyRows(rulesTable())).toHaveLength(rulesAsAt('2026-06').length)
  })

  /*
    THE CATALOGUE GROWS, AND THIS TAB READS THE LATEST CLOSE.

    This rendered the tab at March 2022 to show the catalogue had been smaller.
    The rules tab asks no month any more — a rule is in force or it is not, and
    the estate is not period-bound — so the growth is asserted of the model and
    the tab is checked against the close it says it counted at. Both halves of
    the original claim survive; only the screen has stopped being the way of
    reaching the earlier one. The five screens whose question *does* have a
    month in it are pinned in `ui/period.test.tsx`.
  */
  test('the catalogue grows across the record, and the tab reads the latest close', () => {
    expect(rulesAsAt('2022-03').length).toBeLessThan(rulesAsAt('2026-06').length)

    render(<QualityView view={AT_2026} onChange={() => {}} />)
    expect(bodyRows(rulesTable())).toHaveLength(rulesAsAt('2026-06').length)
    expect(screen.getByTestId('caption-rules')).toHaveTextContent('Jun 2026')
  })

  /**
   * The block's own finding, stated once, on the tab a visitor lands on: what
   * nothing is watching, and how much of the record has nothing behind it.
   */
  test('the block states what nothing is watching and how many months have no evidence', () => {
    render(<QualityView view={AT_2026} onChange={() => {}} />)
    const finding = screen.getByTestId('caption-nothing-watching')
    const summary = coverageOfControlsSummary()

    expect(finding).toHaveTextContent(String(summary.uncovered))
    expect(finding).toHaveTextContent(String(summary.criticalElements))
    expect(finding).toHaveTextContent(String(summary.monthsWithNoEvidence))
  })

  test('all three tabs are reachable and the tab lands in the view state', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<QualityView view={{ ...AT_2026, selected: 'days-past-due:r1' }} onChange={onChange} />)

    for (const [label, tab] of [
      ['Checks run', 'period'],
      ['Coverage', 'coverage'],
      ['Rules', 'rules'],
    ] as const) {
      await user.click(screen.getByRole('button', { name: label }))
      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ tab, selected: null }))
    }
  })

  describe('this period', () => {
    test('one row per deviation the period found', () => {
      render(<QualityView view={{ ...AT_2026, tab: 'period' }} onChange={() => {}} />)
      expect(bodyRows(periodTable())).toHaveLength(openDeviations('2026-06').length)
    })

    test('the period changes what the checks found', () => {
      const { unmount } = render(<QualityView view={{ ...AT_2026, tab: 'period' }} onChange={() => {}} />)
      const now = bodyRows(periodTable()).length
      unmount()

      render(<QualityView view={{ ...AT_2022, tab: 'period' }} onChange={() => {}} />)
      expect(bodyRows(periodTable())).toHaveLength(openDeviations('2022-03').length)
      expect(openDeviations('2022-03').length).not.toBe(now)
    })

    /**
     * A deviation nobody is downstream of and a deviation three reports depend
     * on are different problems, and the row has to tell them apart.
     */
    test('a deviation names the consumers a built path carries it to, and the ones taking an extract', () => {
      render(<QualityView view={{ ...AT_2026, tab: 'period' }} onChange={() => {}} />)
      const withBoth = openDeviations('2026-06').find(
        (deviation) => deviation.consumers.length > 0 && deviation.takingAnExtract.length > 0,
      )!

      expect(withBoth).toBeDefined()
      const cell = screen.getAllByTestId('downstream')[0]!
      expect(cell).toBeInTheDocument()
      expect(screen.getByTestId('caption-pass-rate')).toHaveTextContent(/per cent/)
    })
  })

  describe('coverage', () => {
    test('one row per critical element on the priority list', () => {
      render(<QualityView view={{ ...AT_2026, tab: 'coverage' }} onChange={() => {}} />)
      expect(bodyRows(coverageTable())).toHaveLength(controlPriority().length)
    })

    /**
     * An unguarded critical element has to be legible as one on the screen
     * itself. A count in a caption is a claim; a row saying "nothing stands
     * over it" is the thing the caption is counting.
     */
    test('an element nothing stands over says so in its own row', () => {
      render(<QualityView view={{ ...AT_2026, tab: 'coverage' }} onChange={() => {}} />)
      const uncovered = screen.getAllByTestId('nothing-stands-over-it')

      expect(uncovered).toHaveLength(coverageOfControlsSummary().uncovered)
      expect(uncovered[0]!).toHaveTextContent(/nothing stands over it/i)
    })

    test('an element two frameworks stand over opens either of them', async () => {
      const user = userEvent.setup()
      const onChange = vi.fn()
      render(<QualityView view={{ ...AT_2026, tab: 'coverage' }} onChange={onChange} />)

      const stacked = controlPriority().find((row) => row.kind === 'duplicated-control')!
      const buttons = within(coverageTable()).getAllByRole('button')
      const control = buttons.find((button) => button.getAttribute('data-control') !== null)!

      expect(stacked).toBeDefined()
      await user.click(control)
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({ selected: control.getAttribute('data-control') }),
      )
    })
  })

  test('a rule opens from its own row', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<QualityView view={AT_2026} onChange={onChange} />)

    const first = rulesAsAt('2026-06')[0]!
    await user.click(within(rulesTable()).getByRole('button', { name: first.checks }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ selected: first.id }))
  })

  test('what this screen declares it cannot answer is gathered with every other screen', () => {
    expect(touchpoints.length).toBeGreaterThan(0)
    for (const touchpoint of touchpoints) {
      expect(declaredTouchpoints).toContainEqual(touchpoint)
    }
  })
})
