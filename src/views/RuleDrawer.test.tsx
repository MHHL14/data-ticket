import { render, screen, within } from '@testing-library/react'
import { RuleDrawer, touchpoints } from './RuleDrawer'
import { declaredTouchpoints } from './touchpointDeclarations'
import { DRAWER_QUESTIONS } from '../ui/ObjectDrawer'
import { ruleById, guardsNothingThatArrives } from '../model/dqRules'
import { runFor } from '../model/dqRuns'
import { deliversIn, entities } from '../model/entities'
import { CURRENT_PERIOD } from '../model/periods'

function section(name: string) {
  return screen.getByRole('heading', { name, level: 3 }).parentElement as HTMLElement
}

const COMPLETENESS = 'days-past-due:r1'
const NEVER_RAN = guardsNothingThatArrives()[0]!.id

describe('RuleDrawer', () => {
  test('asks the same four questions in the same order as every other object', () => {
    render(<RuleDrawer ruleId={COMPLETENESS} period={CURRENT_PERIOD} onClose={() => {}} />)
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(
      DRAWER_QUESTIONS.map((entry) => entry.question),
    )
  })

  test('an id that names nothing says so rather than throwing', () => {
    render(<RuleDrawer ruleId="nothing-of-the-sort" period={CURRENT_PERIOD} onClose={() => {}} />)
    expect(screen.getByRole('complementary', { name: /Unknown quality rule/i })).toBeInTheDocument()
  })

  test('it says what it checks and what bar it sets', () => {
    render(<RuleDrawer ruleId={COMPLETENESS} period={CURRENT_PERIOD} onClose={() => {}} />)

    expect(screen.getByTestId('checks')).toHaveTextContent(ruleById(COMPLETENESS).checks)
    expect(screen.getByTestId('threshold')).toHaveTextContent(/per cent/)
    // And it says out loud that the bar is set where the feed is.
    expect(screen.getByTestId('threshold')).toHaveTextContent(/statement about the bar/i)
  })

  /**
   * A CHECK THAT READS SIX BOOKS PRODUCES SIX ANSWERS.
   *
   * The estate figure over them is true of nobody — two entities are
   * mid-migration and fail most of what runs against them — so the fourth
   * section is the split rather than the average.
   */
  test('the fourth section answers once per delivering entity, not once for the estate', () => {
    render(<RuleDrawer ruleId={COMPLETENESS} period={CURRENT_PERIOD} onClose={() => {}} />)
    const table = screen.getByRole('table', { name: 'What this check found, entity by entity' })
    const live = entities.filter((entity) => deliversIn(entity, CURRENT_PERIOD))

    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(live.length)
    for (const entity of live) {
      expect(table).toHaveTextContent(entity.name)
    }
  })

  test('the outcome the drawer shows is the one the run record holds', () => {
    render(<RuleDrawer ruleId={COMPLETENESS} period={CURRENT_PERIOD} onClose={() => {}} />)
    const table = screen.getByRole('table', { name: 'What this check found, entity by entity' })
    const row = within(table).getAllByRole('row')[1]!
    const first = entities.filter((entity) => deliversIn(entity, CURRENT_PERIOD))[0]!

    expect(row).toHaveTextContent(runFor(COMPLETENESS, first.id, CURRENT_PERIOD).outcome.replace('not-run', 'did not run'))
  })

  /**
   * The check that has never run says why in the section that owns the reason,
   * which is where it comes from — not in the one about whether it passed.
   */
  test('a rule with nothing arriving for it says the chain has no beginning', () => {
    render(<RuleDrawer ruleId={NEVER_RAN} period={CURRENT_PERIOD} onClose={() => {}} />)

    expect(screen.getByTestId('nothing-arrives')).toHaveTextContent(/no register is registered/i)
    expect(section('Where it comes from')).toHaveTextContent(/never had anything to read/i)
  })

  test('it names the frameworks that ask to be shown it, or says none does', () => {
    render(<RuleDrawer ruleId={COMPLETENESS} period={CURRENT_PERIOD} onClose={() => {}} />)
    expect(screen.getByTestId('controls')).toHaveTextContent(/framework/i)
  })

  test('what this drawer declares it cannot answer is gathered with every other screen', () => {
    expect(touchpoints.length).toBeGreaterThan(0)
    for (const touchpoint of touchpoints) expect(declaredTouchpoints).toContainEqual(touchpoint)
  })
})
