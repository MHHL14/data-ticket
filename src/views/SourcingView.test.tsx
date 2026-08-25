import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SourcingView, touchpoints } from './SourcingView'
import { declaredTouchpoints } from './touchpointDeclarations'
import { DEFAULT_VIEW } from '../routes'
import type { ViewState } from '../routes'
import { attributes } from '../model/attributes'
import { sourcesAsAt, contestedAttributeIds } from '../model/sources'
import { sourcingGapCount, dependencyOnSource } from '../derive/sourcing'
import { entities, deliversIn, stillOnboarding } from '../model/entities'
import { domains } from '../model/domains'
import { capabilities, capabilityById } from '../model/capabilities'

/**
 * Two tabs in one block, because "where does it originate" and "who sends it
 * to us" are different questions about different objects. These tests pin the
 * two things that would quietly stop being true: that the URL carries which
 * tab a reader is on, and that both tabs recompute at the period rather than
 * filtering a fixed list.
 */

const AT_2022: ViewState = { ...DEFAULT_VIEW, destination: 'sourcing', askedPeriod: '2022-01' }
const AT_2026: ViewState = { ...DEFAULT_VIEW, destination: 'sourcing', askedPeriod: '2026-06' }
const ENTITIES_2026: ViewState = { ...AT_2026, tab: 'entities' }

function sourcesTable() {
  return screen.getByRole('table', { name: 'Registers of record' })
}

function entitiesTable() {
  return screen.getByRole('table', { name: 'Entities delivering into the estate' })
}

function bodyRows(table: HTMLElement) {
  return within(table).getAllByRole('row').slice(1)
}

describe('SourcingView', () => {
  test('opens on the sources tab, one row per register standing at the period', () => {
    render(<SourcingView view={AT_2026} onChange={() => {}} />)

    expect(screen.getByRole('heading', { name: 'Sourcing', level: 1 })).toBeInTheDocument()
    expect(bodyRows(sourcesTable())).toHaveLength(sourcesAsAt('2026-06').length)
  })

  /**
   * A source found in a session has to be sendable, and a link that lands on
   * the other tab is not the same finding.
   */
  test('the tab the visitor picks goes into the view state, and the selection does not travel with it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SourcingView view={{ ...AT_2026, selected: 'arrears-register' }} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'Delivering entities' }))

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ tab: 'entities', selected: null }))
  })

  test('a view state naming the entities tab renders it, and marks it as the one open', () => {
    render(<SourcingView view={ENTITIES_2026} onChange={() => {}} />)

    expect(entitiesTable()).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Registers of record' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delivering entities' })).toHaveAttribute('aria-current', 'page')
  })

  /**
   * An entity that had not onboarded delivered nothing to report, and a row of
   * zeroes for it would be a delivery of nothing rather than the absence of
   * one — the two read identically on a screen.
   */
  test('the entities tab shows only the entities live at the period', () => {
    const { rerender } = render(<SourcingView view={ENTITIES_2026} onChange={() => {}} />)
    expect(bodyRows(entitiesTable())).toHaveLength(6)

    rerender(<SourcingView view={{ ...AT_2022, tab: 'entities' }} onChange={() => {}} />)
    const early = bodyRows(entitiesTable())

    expect(early).toHaveLength(entities.filter((entity) => deliversIn(entity, '2022-01')).length)
    expect(early).toHaveLength(2)
    expect(entitiesTable()).toHaveTextContent('Mainbank')
    expect(entitiesTable()).not.toHaveTextContent('Clearing')
  })

  /**
   * A register stood up in May 2024 has no business on a list drawn as at
   * 2023, and one retired that month has no business on a list drawn today.
   * Both directions, because a period switch that only adds is a filter.
   */
  /*
    The registers tab asks no month — a register of record is where a datum is
    established, not something that happens in a month — so the narrowing in
    both directions is asserted of the model, and the tab is checked against
    the close it names. Both halves of the original claim survive; only the
    screen has stopped being the way of reaching the earlier one.
  */
  test('the standing register list narrows in both directions, and the tab reads the latest close', () => {
    const early = sourcesAsAt('2022-01').map((source) => source.name)
    const now = sourcesAsAt('2026-06').map((source) => source.name)

    expect(early).toContain('the legacy collateral register')
    expect(early).not.toContain('the collections and recovery register')
    expect(now).not.toContain('the legacy collateral register')
    expect(now).toContain('the collections and recovery register')

    render(<SourcingView view={AT_2026} onChange={() => {}} />)
    expect(sourcesTable()).not.toHaveTextContent('the legacy collateral register')
    expect(sourcesTable()).toHaveTextContent('the collections and recovery register')
    expect(screen.getByTestId('caption-sources')).toHaveTextContent('Jun 2026')
  })

  test('the attribute count per register is the count derived for that period', () => {
    render(<SourcingView view={AT_2026} onChange={() => {}} />)
    const row = within(sourcesTable()).getByRole('row', { name: /the arrears and past-due register/ })

    expect(row).toHaveTextContent(String(dependencyOnSource('arrears-register', '2026-06').attributeCount))
  })

  /**
   * THE CONSUMER COUNT IS NOT A COLUMN.
   *
   * Counted through the attributes it comes out at 9 or 10 for every register
   * in the estate — truthful, and a column whose every row says the same thing
   * tells a reader nothing while taking the width that the count which does
   * vary needs.
   */
  test('the register table prints the columns that vary and not the one that does not', () => {
    render(<SourcingView view={AT_2026} onChange={() => {}} />)
    const headers = within(sourcesTable())
      .getAllByRole('columnheader')
      .map((header) => header.textContent)

    expect(headers).toEqual(['Register', 'Domain', 'The record for', 'Attributes', 'Contested', 'Agreements'])
    expect(headers).not.toContain('Consumers')
  })

  /**
   * "In scope · 16" is sixteen of something the header does not name. Read by
   * somebody outside this department it could be attributes, sources, months
   * or reports, and there is nothing on the screen to settle it. One word.
   */
  test('the entity table prints what an entity is asked about, in units it names', () => {
    render(<SourcingView view={ENTITIES_2026} onChange={() => {}} />)
    const headers = within(entitiesTable())
      .getAllByRole('columnheader')
      .map((header) => header.textContent)

    expect(headers).toEqual([
      'Entity',
      'Delivering since',
      'Attributes in scope',
      'Completeness',
      'Days late',
      'History',
      'Amendments',
    ])
  })

  /**
   * Nobody decided which of the two registers answers, and the screen must not
   * decide either — but it must say that the question is open, and only in the
   * months in which it is.
   */
  test('the registers that both claim one attribute are marked, and only from the month they do', () => {
    /*
      "Only from the month they do" is a property of the derivation, and the
      registers tab no longer offers a way to render an earlier one — so the
      earlier half is asserted where the month still exists.
    */
    expect(contestedAttributeIds('2022-01')).toHaveLength(0)
    expect(contestedAttributeIds('2026-06').length).toBeGreaterThan(0)

    render(<SourcingView view={AT_2026} onChange={() => {}} />)
    const contestedRows = bodyRows(sourcesTable()).filter((row) => within(row).queryByTestId('contested') !== null)
    expect(contestedRows.length).toBe(2)
    expect(contestedRows.map((row) => row.textContent).join(' ')).toContain('the arrears and past-due register')
  })

  test('picking a register selects it, and picking an entity selects that', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { rerender } = render(<SourcingView view={AT_2026} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'the arrears and past-due register' }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ selected: 'arrears-register' }))

    rerender(<SourcingView view={ENTITIES_2026} onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Mainbank' }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ selected: 'mainbank' }))
  })

  test('the selected row is marked on whichever tab it belongs to', () => {
    render(<SourcingView view={{ ...AT_2026, selected: 'arrears-register' }} onChange={() => {}} />)
    const marked = bodyRows(sourcesTable()).filter((row) => row.getAttribute('aria-selected') === 'true')

    expect(marked).toHaveLength(1)
    expect(marked[0]).toHaveTextContent('the arrears and past-due register')
  })

  /**
   * ONE FUNCTION, TWO READERS — and this is the first moment two blocks count
   * the same population. The requirements screen prints the unsourced count
   * beside its orphans; this one calls the same function for its gaps, and the
   * day they stop agreeing the environment has lost the argument it is made of.
   */
  test('the sources caption counts the attributes with a register behind them and the ones without', () => {
    render(<SourcingView view={AT_2026} onChange={() => {}} />)
    const caption = screen.getByTestId('caption-sourced')

    expect(caption).toHaveTextContent(String(attributes.length - sourcingGapCount()))
    expect(caption).toHaveTextContent(String(sourcingGapCount()))
  })

  test('the entities caption counts steady state against still onboarding', () => {
    render(<SourcingView view={ENTITIES_2026} onChange={() => {}} />)
    const live = entities.filter((entity) => deliversIn(entity, '2026-06'))
    const steady = live.filter((entity) => !stillOnboarding(entity, '2026-06'))
    const caption = screen.getByTestId('caption-steady')

    expect(steady).toHaveLength(4)
    expect(caption).toHaveTextContent(String(steady.length))
    expect(caption).toHaveTextContent(String(live.length - steady.length))
  })

  /**
   * The record opens in January 2022; it does not open with these two arriving.
   * Judged on twelve months alone the caption read "0 in steady state, 2 still
   * onboarding — migration figures rather than steady-state ones" directly
   * above deliveries of 96% and 93%, which is the screen arguing with its own
   * table. It is the edge-of-the-record mistake the delivery generator already
   * paid for once.
   */
  test('an entity already delivering when the record opened is not called onboarding', () => {
    render(<SourcingView view={{ ...AT_2022, tab: 'entities' }} onChange={() => {}} />)

    expect(screen.getByTestId('caption-steady')).toHaveTextContent('2 are in steady state')
    expect(entitiesTable()).not.toHaveTextContent('onboarding')
  })

  /*
    ONE OF THE TWO TABS ASKS A MONTH, AND THE OTHER STATES ONE.

    This asserted that both captions moved with the switch in the top bar.
    There is no such switch: what arrived, how completely and how late is a
    question about a month, so the delivering-entities tab asks one and its
    caption moves with it; a register of record is not an event in a month, so
    the registers tab counts at the latest close and says which close that is.
  */
  test('the entities caption moves with the month that tab asks for', () => {
    const { rerender } = render(<SourcingView view={ENTITIES_2026} onChange={() => {}} />)
    const entitiesNow = screen.getByTestId('caption-entities').textContent

    rerender(<SourcingView view={{ ...AT_2022, tab: 'entities' }} onChange={() => {}} />)
    expect(screen.getByTestId('caption-entities').textContent).not.toBe(entitiesNow)
  })

  test('the registers caption names the close it counted at', () => {
    render(<SourcingView view={AT_2026} onChange={() => {}} />)
    expect(screen.getByTestId('caption-sources')).toHaveTextContent('as at Jun 2026')
  })

  test('a query matching nothing says so on each tab rather than showing an empty table', () => {
    const { rerender } = render(<SourcingView view={{ ...AT_2026, query: 'zzzz' }} onChange={() => {}} />)
    expect(screen.getByTestId('empty')).toHaveTextContent(/zzzz/)
    expect(screen.queryByRole('table', { name: 'Registers of record' })).not.toBeInTheDocument()

    rerender(<SourcingView view={{ ...ENTITIES_2026, query: 'zzzz' }} onChange={() => {}} />)
    expect(screen.getByTestId('empty')).toHaveTextContent(/zzzz/)
    expect(screen.queryByRole('table', { name: 'Entities delivering into the estate' })).not.toBeInTheDocument()
  })

  /**
   * The one sentence on this screen nobody could check. Every other figure here
   * is counted at the period; this one was typed out as a word, and it reads
   * exactly like the counted ones — which is how a written figure survives.
   */
  test('the entities empty state counts the estate rather than spelling it out', () => {
    render(<SourcingView view={{ ...ENTITIES_2026, query: 'zzzz' }} onChange={() => {}} />)
    const empty = screen.getByTestId('empty')

    expect(empty).toHaveTextContent(`${entities.length} entities deliver into this estate`)
    expect(empty).not.toHaveTextContent(/six entities/i)
  })

  test('the sources caption counts the domains rather than stating them', () => {
    render(<SourcingView view={AT_2026} onChange={() => {}} />)
    expect(screen.getByTestId('caption-sources')).toHaveTextContent(`across the ${domains.length} domains`)
  })

  test('a query that matches filters rather than empties', () => {
    render(<SourcingView view={{ ...AT_2026, query: 'arrears' }} onChange={() => {}} />)
    const rows = bodyRows(sourcesTable())

    expect(rows.length).toBeGreaterThan(0)
    expect(rows.length).toBeLessThan(sourcesAsAt('2026-06').length)
  })

  /**
   * THE ONE FIGURE ON THIS SCREEN WITH NOBODY BEHIND IT, PINNED.
   *
   * A book delivering less than the scope it signed for used to be a declared
   * place here, against an agreement agent that had inherited it from the
   * capability the owners modelled for watching deliveries and then did not
   * select. `touchpoints.test.ts` pins that the declaration did not simply
   * move on to the next nearest survivor. Nothing pinned the other half of the
   * decision: this finding could go back to reporting its fraction and saying
   * nothing about who would notice it, and the screen would stop showing what
   * the selection cost without a single assertion going red.
   *
   * The claim is pinned rather than the wording. Nothing on the selected list
   * answers this, so no capability in the catalogue may be named here and
   * there is nothing to click through to — a link would be this environment
   * offering a way through to something nobody is building.
   */
  test('the books delivering short of what they signed say nothing on the selected list finds them', () => {
    render(<SourcingView view={ENTITIES_2026} onChange={() => {}} />)
    const unanswered = screen.getByTestId('delivery-unanswered')

    expect(unanswered).toHaveTextContent(/nothing on the selected list/i)
    expect(within(unanswered).queryAllByRole('button')).toHaveLength(0)
    for (const capability of capabilities) expect(unanswered).not.toHaveTextContent(capability.name)
  })

  /**
   * The count of places a capability is needed is the sum of what the screens
   * say about themselves, so a declaration that never reaches the collector is
   * a number quietly one too low on the screen whose whole argument is the
   * number.
   */
  test('what this screen cannot answer on its own is declared and collected', () => {
    expect(touchpoints.length).toBeGreaterThan(0)

    for (const touchpoint of touchpoints) {
      expect(capabilityById(touchpoint.capabilityId).status).toBe('to-build')
      expect(declaredTouchpoints).toContainEqual(touchpoint)
    }
  })
})
