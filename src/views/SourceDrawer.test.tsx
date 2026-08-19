import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SourceDrawer, touchpoints } from './SourceDrawer'
import { declaredTouchpoints } from './touchpointDeclarations'
import { DRAWER_QUESTIONS } from '../ui/ObjectDrawer'
import { capabilityById } from '../model/capabilities'
import { goldenSourceAsAt } from '../derive/sourcing'
import { sourceById } from '../model/sources'

/**
 * Four answers about a register of record, and the two the estate cannot give
 * — which are stated rather than left as empty headings, because half the
 * value of this environment is saying "we do not have this" quickly and out
 * loud.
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
   * The forward reference to the next block. An empty section under a heading
   * makes the same statement as an honest sentence and looks like a bug.
   */
  test('the section on data products says they are not modelled yet rather than rendering blank', () => {
    drawer('arrears-register')
    const build = screen.getByTestId('not-known-build')

    expect(build).toHaveTextContent(/not modelled/i)
    expect(build).toHaveTextContent(/Integration/i)
    expect(build.textContent?.trim().length).toBeGreaterThan(40)
  })

  test('the trust section counts what is known and says plainly what is not', () => {
    drawer('arrears-register')
    const assurance = screen.getByTestId('assurance')

    expect(assurance).toHaveTextContent(/critical data element/i)
    expect(assurance).toHaveTextContent(/no quality rule is modelled/i)
    expect(assurance).toHaveTextContent(/lineage/i)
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
