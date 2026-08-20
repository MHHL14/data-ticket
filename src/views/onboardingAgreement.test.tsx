import { render, screen, within } from '@testing-library/react'
import { SourcingView } from './SourcingView'
import { AttributeDrawer } from './AttributeDrawer'
import { DEFAULT_VIEW } from '../routes'
import type { Period } from '../model/periods'
import { entities, stillOnboarding } from '../model/entities'

/**
 * TWO SCREENS, ONE WORD, AND A VISITOR WHO CAN HOLD BOTH OPEN.
 *
 * The sourcing screen names the entities still onboarding; every attribute
 * drawer names them again, one click away, in the line that says what the
 * seven-degree answer was decided on. They were computed twice and they
 * disagreed for the whole of 2022: the screen applied the edge-of-the-record
 * clause — you cannot onboard before the record starts — and the drawer did
 * not, so one said "2 are in steady state, every figure below is a steady-state
 * figure" while the other named nobody as onboarding and quietly judged the
 * answer on entities it had just called migration cases.
 *
 * These tests do not check either screen's own arithmetic. They check that the
 * two answers are the same answer, at the month the record opens, at a month
 * inside its first year, and at the month a visitor lands on.
 */

const PERIODS: Period[] = ['2022-01', '2022-06', '2026-06']

/** The entities the sourcing screen marks as onboarding, read off the rendered table. */
function onboardingOnSourcingScreen(period: Period): string[] {
  const { unmount } = render(
    <SourcingView view={{ ...DEFAULT_VIEW, destination: 'sourcing', tab: 'entities', askedPeriod: period }} onChange={() => {}} />,
  )

  const table = screen.getByRole('table', { name: 'Entities delivering into the estate' })
  const names = within(table)
    .getAllByRole('row')
    .slice(1)
    .filter((row) => row.textContent?.includes('onboarding'))
    .map((row) => within(row).getByRole('button').textContent ?? '')

  unmount()
  return names
}

/** The entities an attribute drawer marks as onboarding in its coverage table. */
function onboardingInAttributeDrawer(period: Period): string[] {
  const { container, unmount } = render(
    <AttributeDrawer attributeId="days-past-due" period={period} onClose={() => {}} />,
  )

  const names = [...container.querySelectorAll('.minitable tbody tr')]
    .filter((row) => row.textContent?.includes('onboarding'))
    .map((row) => row.querySelector('td')?.textContent?.replace('onboarding', '') ?? '')

  unmount()
  return names
}

describe('who is onboarding, asked on two screens', () => {
  test('the sourcing screen and an attribute drawer name the same entities', () => {
    for (const period of PERIODS) {
      expect(onboardingInAttributeDrawer(period)).toEqual(onboardingOnSourcingScreen(period))
    }
  })

  test('and both name the entities the model calls onboarding', () => {
    for (const period of PERIODS) {
      const expected = entities.filter((entity) => stillOnboarding(entity, period)).map((entity) => entity.name)
      expect(onboardingOnSourcingScreen(period)).toEqual(expected)
      expect(onboardingInAttributeDrawer(period)).toEqual(expected)
    }
  })

  /**
   * The specific contradiction, pinned in the words a visitor actually reads.
   * In January 2022 the sourcing caption claims every figure below it is a
   * steady-state figure; the drawer must not answer the same month by saying
   * it judged entities merely "delivering at this period", which is what it
   * said while it thought nobody had completed a first year.
   */
  test('neither screen calls the opening month a migration month', () => {
    const { unmount } = render(
      <SourcingView
        view={{ ...DEFAULT_VIEW, destination: 'sourcing', tab: 'entities', askedPeriod: '2022-01' }}
        onChange={() => {}}
      />,
    )
    expect(screen.getByTestId('caption-steady')).toHaveTextContent('2 are in steady state')
    expect(screen.getByTestId('caption-steady')).toHaveTextContent('Every figure below is a steady-state figure')
    unmount()

    render(<AttributeDrawer attributeId="days-past-due" period="2022-01" onClose={() => {}} />)
    expect(screen.getByTestId('availability-basis')).not.toHaveTextContent(/delivering at this period/i)
  })
})
