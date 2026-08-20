import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SourceDrawer, touchpoints } from './SourceDrawer'
import { declaredTouchpoints } from './touchpointDeclarations'
import { DRAWER_QUESTIONS } from '../ui/ObjectDrawer'
import { capabilityById } from '../model/capabilities'
import { goldenSourceAsAt } from '../derive/sourcing'
import { registrationsForSource, sourceById } from '../model/sources'
import { assuranceOf } from '../derive/quality'

/**
 * Four answers about a register of record, and the one the estate still cannot
 * give — stated rather than left as an empty heading, because half the value
 * of this environment is saying "we do not have this" quickly and out loud. It
 * was two until the data products arrived; the build section walks the chain
 * downstream now, and only the quality rules are still a block ahead.
 */

function drawer(sourceId: string, period = '2026-06') {
  return render(<SourceDrawer sourceId={sourceId} period={period} onClose={() => {}} />)
}

describe('SourceDrawer', () => {
  test('asks the same four questions, in the same order, as every other object', () => {
    drawer('arrears-register')
    const headings = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)

    expect(headings).toEqual(DRAWER_QUESTIONS.map((question) => question.question))
  })

  test('names what it is the record for, and by whose designation', () => {
    drawer('arrears-register')
    const source = sourceById('arrears-register')

    expect(screen.getByRole('complementary', { name: source.name })).toBeInTheDocument()
    expect(screen.getByTestId('record-for')).toHaveTextContent(source.recordFor)
    expect(screen.getByTestId('designation')).toHaveTextContent(/registered as an authoritative source/i)
  })

  /**
   * A store half the estate is read from that is the record of nothing. It has
   * to say so where a reader meets it, because reading a copy is the fastest
   * thing to do and that is exactly how a copy comes to be treated as a source.
   */
  test('a store that is the record of nothing says so rather than claiming a designation', () => {
    drawer('credit-risk-datamart')
    expect(screen.getByTestId('designation')).toHaveTextContent(/not registered as an authoritative source/i)
  })

  /**
   * Two registers, both registered, both in force, each counting the same
   * thing from a different event. The drawer reports the contest and names
   * what each one claims; it does not pick, because picking is a decision a
   * person takes and an environment that quietly chose would be asserting an
   * answer the bank has never agreed.
   */
  test('the contested case names both candidates and what each claims, without resolving it', () => {
    drawer('arrears-register')
    const contest = screen.getByTestId('contest-days-past-due')
    const answer = goldenSourceAsAt('days-past-due', '2026-06')

    expect(answer.candidates).toHaveLength(2)
    for (const candidate of answer.candidates) {
      expect(contest).toHaveTextContent(candidate.source.name)
      expect(contest).toHaveTextContent(candidate.claim)
    }
    expect(contest).not.toHaveTextContent(/should be used|is the correct|we recommend/i)
  })

  test('and only in the months in which two registers actually claim it', () => {
    drawer('arrears-register', '2022-01')
    expect(screen.queryByTestId('contest-days-past-due')).not.toBeInTheDocument()
    expect(screen.queryByTestId('contest-default-status')).not.toBeInTheDocument()
  })

  test('names the entities that feed it and since when, as at the period', () => {
    const { rerender } = drawer('arrears-register')
    expect(within(screen.getByTestId('feeding-entities')).getAllByRole('listitem')).toHaveLength(6)

    rerender(<SourceDrawer sourceId="arrears-register" period="2022-01" onClose={() => {}} />)
    expect(within(screen.getByTestId('feeding-entities')).getAllByRole('listitem')).toHaveLength(2)
  })

  test('a register no authorised source list names says that plainly', () => {
    drawer('market-data-store')
    expect(screen.queryByTestId('feeding-entities')).not.toBeInTheDocument()
    expect(screen.getByTestId('no-authorisation')).toHaveTextContent(/no delivery agreement/i)
  })

  /**
   * This asserted that the section said the data products were not modelled
   * yet, which was the honest answer while they were not. They are, so the
   * assertion is replaced rather than deleted: the section now walks the chain
   * downstream and names the products this register feeds. A forward reference
   * left standing after the thing it points at exists is a lie that has aged
   * into being obviously one.
   */
  test('the build section names the products this register feeds, and how readable their chains are', () => {
    drawer('arrears-register')
    const build = screen.getByTestId('feeds-products')
    const listed = screen.getByTestId('downstream-products')

    expect(build).toHaveTextContent(/transformation steps/i)
    expect(listed).toHaveTextContent('the exposure and arrears product')
    expect(listed).toHaveTextContent(/step/i)
    expect(screen.queryByTestId('not-known-build')).not.toBeInTheDocument()
  })

  /** The same section, as at a period where the chain reads it differently. */
  test('the products a register feeds move with the period', () => {
    drawer('legacy-collateral-register', '2023-06')
    expect(screen.getByTestId('downstream-products')).toHaveTextContent('the collateral and security product')
  })

  /**
   * This pinned the sentence "no quality rule is modelled in this environment
   * yet", which was true when it was written and has stopped being true. A
   * test that holds a screen to a claim the model contradicts keeps the
   * contradiction in place, so it is replaced rather than relaxed — and what
   * it replaces it with is the arithmetic itself, read from the one function
   * the attribute and product drawers read it from, because the point of this
   * section is that a visitor can hold all three open at once.
   */
  test('the trust section counts the checks, the controls and the chain over what this register feeds', () => {
    drawer('arrears-register')
    const assurance = screen.getByTestId('assurance')
    const carried = registrationsForSource('arrears-register', '2026-06').map((row) => row.attributeId)
    const summary = assuranceOf(carried, '2026-06')

    expect(assurance).toHaveTextContent(/critical data element/i)
    expect(assurance).toHaveTextContent(String(summary.guarded))
    expect(assurance).toHaveTextContent(String(summary.rules))
    expect(assurance).not.toHaveTextContent(/no quality rule is modelled/i)
  })

  /**
   * Every section ends by naming what produced it, read from this view's own
   * declarations — so a marker on screen and a declared touchpoint cannot
   * drift apart, because there is only one of them.
   */
  test('the provenance line names the golden source capability', () => {
    drawer('arrears-register')
    expect(screen.getByTestId('produced-by-meaning')).toHaveTextContent(capabilityById('golden-source').name)
    expect(screen.getByTestId('produced-by-meaning')).toHaveTextContent(/to build/i)
  })

  test('an id naming no register explains itself rather than throwing', () => {
    expect(() => drawer('not-a-register')).not.toThrow()
    expect(screen.getByRole('complementary', { name: /unknown/i })).toHaveTextContent('not-a-register')
  })

  test('closing is offered from the header', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<SourceDrawer sourceId="arrears-register" period="2026-06" onClose={onClose} />)

    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  test('what this drawer cannot answer on its own is declared and collected', () => {
    expect(touchpoints.length).toBeGreaterThan(0)

    for (const touchpoint of touchpoints) {
      expect(capabilityById(touchpoint.capabilityId).status).toBe('to-build')
      expect(declaredTouchpoints).toContainEqual(touchpoint)
    }
  })
})
