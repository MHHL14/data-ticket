import { render, screen, within } from '@testing-library/react'
import { EntityDrawer, touchpoints } from './EntityDrawer'
import { declaredTouchpoints } from './touchpointDeclarations'
import { DRAWER_QUESTIONS } from '../ui/ObjectDrawer'
import { capabilities, capabilityById } from '../model/capabilities'
import { entities, entityById, historyDepth } from '../model/entities'
import { agreementFor, amendmentsAsAt, scopeAsAt } from '../model/agreements'
import { ONBOARDING_RAMP_MONTHS } from '../model/deliveries'
import { MODEL_MINIMUM_MONTHS, entitiesShortOfModelHistory } from '../derive/timeliness'

/**
 * Four answers about a delivering entity, and the thing only an entity has: a
 * strip across every month it has delivered, so the shape of what arrives is
 * visible rather than described.
 */

function drawer(entityId: string, period = '2026-06') {
  return render(<EntityDrawer entityId={entityId} period={period} onClose={() => {}} />)
}

function cells() {
  return within(screen.getByTestId('history-strip')).getAllByTestId('history-cell')
}

describe('EntityDrawer downstream of the feed', () => {
  /**
   * The build section used to end by saying what happens after the feed was
   * not modelled. It is now — so it says where the delivery lands, and, only
   * where it is true, that this entity's lateness is what pushed the month
   * past the close. Counted from every failure instead, the same sentence told
   * five entities in March 2025 that their delivery had broken two rebuilds
   * that failed on an unrelated schema change.
   */
  test('the entity whose late delivery pushed the month past the close says so', () => {
    render(<EntityDrawer entityId="clearing" period="2026-06" onClose={() => {}} />)
    const downstream = screen.getByTestId('downstream')

    expect(downstream).toHaveTextContent(/landed last, 2 days behind the deadline/i)
    expect(downstream).toHaveTextContent(/2 of the month’s rebuilds finished after the books closed/i)
  })

  test('an entity that delivered on time is not told it broke anything', () => {
    render(<EntityDrawer entityId="mainbank" period="2026-06" onClose={() => {}} />)
    expect(screen.getByTestId('downstream')).toHaveTextContent(/Nothing this month missed the close behind this entity/i)
  })

  /** A month whose failures had nothing to do with any delivery blames nobody. */
  test('a month whose rebuilds failed for their own reasons blames no entity', () => {
    render(<EntityDrawer entityId="mainbank" period="2025-03" onClose={() => {}} />)
    expect(screen.getByTestId('downstream')).toHaveTextContent(/Nothing this month missed the close behind this entity/i)
  })
})

describe('EntityDrawer', () => {
  test('asks the same four questions, in the same order, as every other object', () => {
    drawer('mainbank')
    const headings = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)

    expect(headings).toEqual(DRAWER_QUESTIONS.map((question) => question.question))
  })

  test('names what it delivers, under which agreement, with every amendment', () => {
    drawer('mainbank')
    const agreement = agreementFor('mainbank')

    expect(screen.getByRole('complementary', { name: 'Mainbank' })).toBeInTheDocument()
    expect(screen.getByTestId('scope')).toHaveTextContent(String(scopeAsAt(agreement, '2026-06').length))
    expect(within(screen.getByTestId('amendments')).getAllByRole('listitem')).toHaveLength(
      amendmentsAsAt(agreement, '2026-06').length,
    )
  })

  test('an amendment that had not been signed yet is not shown as though it had', () => {
    drawer('mainbank', '2022-06')
    expect(screen.queryByTestId('amendments')).not.toBeInTheDocument()
    expect(screen.getByTestId('no-amendments')).toBeInTheDocument()
  })

  test('names the registers it is authorised to deliver against', () => {
    drawer('mainbank')
    expect(within(screen.getByTestId('authorised-sources')).getAllByRole('listitem')).toHaveLength(
      agreementFor('mainbank').authorisedSourceIds.length,
    )
  })

  /**
   * The one nobody sees today, because seeing it means reading a signed
   * document against a registration table: the authorised source list still
   * names the register that was retired in May 2024, and nothing has ever
   * compared the two.
   */
  test('a register whose registration was withdrawn is marked where it is still named', () => {
    const { rerender } = drawer('mainbank')
    expect(screen.getByTestId('withdrawn-source')).toHaveTextContent(/withdrawn/i)

    rerender(<EntityDrawer entityId="mainbank" period="2023-06" onClose={() => {}} />)
    expect(screen.queryByTestId('withdrawn-source')).not.toBeInTheDocument()
  })

  /**
   * ONE CELL PER PERIOD IT WAS LIVE, AND NONE BEFORE. A strip padded to a
   * fixed 54 would show four years of nothing for an entity acquired last
   * year and read as four years of failure.
   */
  test('the history strip has one cell per month the entity delivered, and none before', () => {
    const { rerender } = drawer('mainbank')
    expect(cells()).toHaveLength(historyDepth(entityById('mainbank'), '2026-06'))
    expect(cells()).toHaveLength(54)

    rerender(<EntityDrawer entityId="clearing" period="2026-06" onClose={() => {}} />)
    expect(cells()).toHaveLength(historyDepth(entityById('clearing'), '2026-06'))
    expect(cells()).toHaveLength(6)
  })

  test('at an earlier period the strip is shorter', () => {
    const { rerender } = drawer('mainbank', '2026-06')
    const now = cells().length

    rerender(<EntityDrawer entityId="mainbank" period="2023-06" onClose={() => {}} />)
    expect(cells().length).toBeLessThan(now)
    expect(cells()).toHaveLength(historyDepth(entityById('mainbank'), '2023-06'))
  })

  /**
   * A STATUS THAT IS ONLY A COLOUR IS NOT A STATUS.
   *
   * The strip was fifty-four empty spans distinguished by three fills, with the
   * sentence behind each one in a `title` attribute. A tooltip is not an
   * answer: it needs a mouse, it never appears on a touch screen, it does not
   * print, and it is not in the accessibility tree at all — so for a reader
   * using a screen reader the strip said nothing whatsoever, and for a
   * colour-blind reader it said three things they had to decode against a
   * legend four inches below.
   *
   * The automated pass cannot see this. An empty span with a tooltip breaks no
   * rule; it is simply a picture of an answer.
   */
  test('every cell in the strip carries its month, its completeness and its lateness as text', () => {
    drawer('ics')

    for (const cell of cells()) {
      expect(cell.textContent).toMatch(/\d{4}/)
      expect(cell.textContent).toMatch(/%/)
      expect(cell.textContent).toMatch(/on time|late|nothing arrived/i)
    }
  })

  /** And the strip as a whole is a list, so a screen reader can be told how long it is. */
  test('the strip is a list of months rather than a row of coloured boxes', () => {
    drawer('mainbank')
    const strip = screen.getByTestId('history-strip')

    /* Five years, each a list item, each holding a list of its months. */
    expect(within(strip).getAllByRole('listitem')).toHaveLength(54 + 5)
    expect(cells().every((cell) => cell.tagName === 'LI')).toBe(true)
    expect(screen.getByRole('list', { name: /every month .* has delivered/i })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: /in 2023$/i })).toBeInTheDocument()
  })

  /**
   * And the three states are told apart by something other than their colour,
   * for the reader who is looking at it rather than hearing it: the same strip
   * printed in grey, or seen by somebody who cannot separate the green from the
   * yellow, still has three distinguishable cells.
   */
  test('the three states differ by more than their fill', () => {
    drawer('ics')
    const tones = new Set(cells().map((cell) => cell.getAttribute('data-tone')))

    expect(tones.size).toBeGreaterThan(1)
    for (const cell of cells()) {
      expect(['met', 'short', 'late']).toContain(cell.getAttribute('data-tone'))
    }
  })

  test('each cell says which month it is, how complete it was and whether it was late', () => {
    drawer('ics')
    const january = cells().find((cell) => cell.getAttribute('title')?.startsWith('Jan 2023'))!

    expect(january).toHaveAttribute('title', expect.stringContaining('%'))
    expect(january.getAttribute('title')).toMatch(/2 days late/)
  })

  /**
   * Derived from the onboarding dates, stated for the two entities it is true
   * of and for no others — a screen that warned about every entity would be
   * telling a model team something they cannot act on.
   */
  test('the model-depth finding appears for the two shallow entities and not for the others', () => {
    const short = entitiesShortOfModelHistory('2026-06').map((verdict) => verdict.entityId)
    expect(short).toEqual(['aahg', 'clearing'])

    const { rerender } = drawer('clearing')
    expect(screen.getByTestId('model-depth')).toHaveTextContent(String(MODEL_MINIMUM_MONTHS))

    rerender(<EntityDrawer entityId="mainbank" period="2026-06" onClose={() => {}} />)
    expect(screen.queryByTestId('model-depth')).not.toBeInTheDocument()
    expect(screen.getByTestId('assurance')).toHaveTextContent(/five years/i)
  })

  /**
   * The pattern is found by reading the deliveries rather than written down
   * beside them, and the drawer has to name the months so a reader can check
   * it against the strip above.
   */
  test('a recurring pattern is reported for the entity that has one', () => {
    const { rerender } = drawer('ics')
    expect(screen.getByTestId('patterns')).toHaveTextContent(/January/)

    rerender(<EntityDrawer entityId="mainbank" period="2026-06" onClose={() => {}} />)
    expect(screen.getByTestId('patterns')).toHaveTextContent(/never|nothing|no late/i)
  })

  /**
   * THE ONE QUESTION IN THIS DRAWER WITH NOBODY BEHIND IT, PINNED.
   *
   * The capability that watched a delivery series month after month was not
   * selected, and `touchpoints.test.ts` pins that its declaration for this
   * place did not move onto whichever survivor was standing nearest. Nothing
   * pinned the other half of that decision: the patterns callout could lose
   * its closing line and go back to a strip with nothing said under it, and
   * what the selection cost would disappear from this screen without a single
   * assertion noticing.
   *
   * The claim is pinned rather than the wording. The question is answered by
   * nothing on the selected list, which means no capability in the catalogue
   * may be named here and there is nothing to click through to — a link would
   * be the environment offering a way through to something nobody is building.
   */
  test('the pattern the series shows says nothing on the selected list answers it', () => {
    drawer('ics')
    const unanswered = screen.getByTestId('patterns-unanswered')

    expect(unanswered).toHaveTextContent(/nothing on the selected list/i)
    expect(within(unanswered).queryAllByRole('button')).toHaveLength(0)
    for (const capability of capabilities) expect(unanswered).not.toHaveTextContent(capability.name)
  })

  test('the provenance line names the capability that would answer whether the history is deep enough', () => {
    drawer('mainbank')
    expect(screen.getByTestId('produced-by-assurance')).toHaveTextContent(
      capabilityById('availability-readiness').name,
    )
  })

  test('an id naming no entity explains itself rather than throwing', () => {
    expect(() => drawer('not-an-entity')).not.toThrow()
    expect(screen.getByRole('complementary', { name: /unknown/i })).toHaveTextContent('not-an-entity')
  })

  /**
   * Every figure in this environment is counted, and this one was typed out as
   * a word. It reads exactly like the counted ones and it is the only sentence
   * here nobody could check — a seventh entity would leave it saying six, in
   * the panel whose whole job is to explain that an id does not exist.
   */
  /**
   * The length of the onboarding ramp is a fact about the generated deliveries.
   * This sentence stated it as a word — "the first six cells" — a few files away
   * from the arithmetic that produces it, so shortening the ramp would have left
   * the drawer pointing at cells that no longer ramp.
   */
  test('the ramp sentence counts the ramp rather than stating its length', () => {
    drawer('clearing')
    expect(screen.getByRole('complementary', { name: 'Clearing' })).toHaveTextContent(
      `the ramp is the first ${ONBOARDING_RAMP_MONTHS} cells of the strip below`,
    )
  })

  test('the estate is counted here too, not spelled out', () => {
    drawer('not-an-entity')
    const panel = screen.getByRole('complementary', { name: /unknown/i })

    expect(panel).toHaveTextContent(`${entities.length} entities deliver into this estate`)
    expect(panel).not.toHaveTextContent(/six entities/i)
  })

  test('what this drawer cannot answer on its own is declared and collected', () => {
    expect(touchpoints.length).toBeGreaterThan(0)

    for (const touchpoint of touchpoints) {
      expect(capabilityById(touchpoint.capabilityId).status).toBe('to-build')
      expect(declaredTouchpoints).toContainEqual(touchpoint)
    }
  })
})
