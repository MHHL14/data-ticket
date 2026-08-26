import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IntegrationView, touchpoints } from './IntegrationView'
import { declaredTouchpoints } from './touchpointDeclarations'
import { DEFAULT_VIEW } from '../routes'
import { unsourcedAttributes } from '../model/sources'
import { CURRENT_PERIOD } from '../model/periods'
import type { ViewState } from '../routes'
import { attributesIn, dataProductById, dataProductsAsAt } from '../model/dataProducts'
import { rebuildsIn } from '../model/rebuilds'
import { transformations, undocumentedTransformations, transformationsOutsidePlatform } from '../model/transformations'
import { capabilities, capabilityById } from '../model/capabilities'
import { initiativeById } from '../model/initiatives'
import { blocksFor } from '../model/touchpoints'
import { blocksNoInitiativeCovers } from '../derive/initiatives'
import { leadTimeFor } from '../derive/leadTime'
import { attributesInNoProduct } from '../derive/build'

const AT_2022: ViewState = { ...DEFAULT_VIEW, destination: 'integration', askedPeriod: '2022-06' }
const AT_2026: ViewState = { ...DEFAULT_VIEW, destination: 'integration', askedPeriod: '2026-06' }
const PERIOD_2026: ViewState = { ...AT_2026, tab: 'period' }

function productsTable() {
  return screen.getByRole('table', { name: 'Data products and the sets drawn from them' })
}

function rebuildsTable() {
  return screen.getByRole('table', { name: 'Rebuilds' })
}

function bodyRows(table: HTMLElement) {
  return within(table).getAllByRole('row').slice(1)
}

describe('IntegrationView', () => {
  /**
   * A FIGURE BORROWED FROM ANOTHER SCREEN IS THAT SCREEN'S FIGURE.
   *
   * The finding about attributes no product publishes ends by pointing at the
   * sourcing block — *the other 6 are the attributes the sourcing block counts
   * as having no register at all*. Sourcing counts nine, on its own screen, on
   * requirements and on the front door, and these six are nine minus the three
   * that no register feeds and a product publishes regardless. A pointer at
   * another screen's count that is not that count is worse than no pointer:
   * the reader who follows it finds the environment disagreeing with itself.
   *
   * Two claims, because the sentence makes two: the denominator is sourcing's
   * own list, and the six really are among the nine rather than merely equal in
   * number to some other filter.
   */
  test('the attributes no product publishes name the sourcing block’s own figure', () => {
    render(<IntegrationView view={AT_2026} onChange={() => {}} />)
    const unsourced = unsourcedAttributes()
    const published = new Set(
      dataProductsAsAt(CURRENT_PERIOD).flatMap((product) => attributesIn(product.id, CURRENT_PERIOD)),
    )
    const seenFromHere = unsourced.filter((attribute) => !published.has(attribute.id))

    expect(seenFromHere.length).toBeLessThan(unsourced.length)
    expect(screen.getByTestId('finding-no-product')).toHaveTextContent(
      `the other ${seenFromHere.length} are among the ${unsourced.length}`,
    )
  })

  test('opens on the products tab, one row per product standing at the period', () => {
    render(<IntegrationView view={AT_2026} onChange={() => {}} />)

    expect(screen.getByRole('heading', { name: 'Integration & Products', level: 1 })).toBeInTheDocument()
    expect(bodyRows(productsTable())).toHaveLength(dataProductsAsAt('2026-06').length)
  })

  /*
    THE STANDING LIST IS AS AT A CLOSE, AND THE PRODUCTS TAB READS THE LATEST.

    This rerendered the tab at June 2022 to show a product that did not exist
    yet was absent. The products tab asks no month now — a data product is a
    thing that exists rather than an event in a month — so the narrowing is
    asserted of the model, and the tab is checked against the close it names.
    The rebuilds tab, whose every row *is* an event in a month, keeps its own
    control and is exercised below.
  */
  test('the standing list narrows earlier in the record, and the tab reads the latest close', () => {
    expect(dataProductsAsAt('2022-06').map((product) => product.id)).not.toContain('lifetime-loss-parameters')
    expect(dataProductsAsAt('2026-06').map((product) => product.id)).toContain('lifetime-loss-parameters')

    render(<IntegrationView view={AT_2026} onChange={() => {}} />)
    expect(productsTable()).toHaveTextContent('the lifetime loss parameter product')
    expect(bodyRows(productsTable())).toHaveLength(dataProductsAsAt('2026-06').length)
  })

  test('the tab the visitor picks goes into the view state, and the selection does not travel with it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<IntegrationView view={{ ...AT_2026, selected: 'ledger-position' }} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'Rebuilds' }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ tab: 'period', selected: null }))
  })

  test('a view state naming the period tab renders the rebuilds instead', () => {
    render(<IntegrationView view={PERIOD_2026} onChange={() => {}} />)

    expect(rebuildsTable()).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Data products and the sets drawn from them' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rebuilds' })).toHaveAttribute('aria-current', 'page')
  })

  test('the rebuild rows are the rebuilds of the selected period, and change with it', () => {
    const { rerender } = render(<IntegrationView view={PERIOD_2026} onChange={() => {}} />)
    expect(bodyRows(rebuildsTable())).toHaveLength(rebuildsIn('2026-06').length)

    rerender(<IntegrationView view={{ ...AT_2022, tab: 'period' }} onChange={() => {}} />)
    expect(bodyRows(rebuildsTable())).toHaveLength(rebuildsIn('2022-06').length)
    expect(rebuildsIn('2022-06').length).toBeLessThan(rebuildsIn('2026-06').length)
  })

  /**
   * A colour is not a statement. Somebody reading this on a projector, in
   * greyscale, or with any of the common colour deficiencies has to be able to
   * see which rebuild missed the month.
   */
  test('a failed rebuild is legible as failed in words', () => {
    render(<IntegrationView view={PERIOD_2026} onChange={() => {}} />)
    const failed = rebuildsIn('2026-06').filter((rebuild) => rebuild.status === 'failed')

    expect(failed.length).toBeGreaterThan(0)
    for (const rebuild of failed) {
      const row = bodyRows(rebuildsTable()).find((candidate) =>
        candidate.textContent?.includes(dataProductById(rebuild.productId).name),
      )!
      expect(row).toHaveTextContent(/failed/i)
    }

    // And the word is carried by the cell rather than by its colour.
    expect(screen.getAllByTestId('status-failed').length).toBe(failed.length)
  })

  /**
   * The block's finding, counted at the moment it is shown. "Several steps are
   * undocumented" is a sentence a management team can do nothing with.
   */
  test('the caption counts the steps, the ones nobody wrote down and the ones off the platform', () => {
    render(<IntegrationView view={AT_2026} onChange={() => {}} />)
    const caption = screen.getByTestId('caption-steps')

    expect(caption).toHaveTextContent(String(transformations.length))
    expect(caption).toHaveTextContent(String(undocumentedTransformations().length))
    expect(caption).toHaveTextContent(String(transformationsOutsidePlatform().length))
  })

  /**
   * Stated once, on the tab a visitor lands on, and counted from the
   * initiative model rather than typed. A sentence somebody wrote down is
   * exactly what this block is not allowed to answer with.
   */
  test('the block says plainly that no initiative covers it, counted rather than asserted', () => {
    render(<IntegrationView view={AT_2026} onChange={() => {}} />)

    expect(blocksNoInitiativeCovers()).toContain('integration')
    const caption = screen.getByTestId('caption-no-owner')
    expect(caption).toHaveTextContent(/no initiative/i)
    expect(caption).toHaveTextContent(/blind spot|decision/i)
  })

  /**
   * The sharper half, and it changed when the catalogue was cut. This block
   * used to be the home of two capabilities nobody owned; after the cut every
   * capability landing here belongs to somebody whose own block is elsewhere.
   * The finding got stronger rather than weaker — the block has no work of its
   * own, it is worked by its neighbours — and the caption has to say which
   * neighbours, counted, or it is asserting the interesting half.
   */
  test('it names the neighbours who answer its questions, counted from the declarations', () => {
    render(<IntegrationView view={AT_2026} onChange={() => {}} />)
    const caption = screen.getByTestId('caption-no-owner')

    const owners = new Set(
      capabilities
        .filter((capability) => blocksFor(capability.id).includes('integration'))
        .flatMap((capability) => capability.initiativeIds.map((id) => initiativeById(id).owner)),
    )

    expect(owners.size).toBeGreaterThan(0)
    for (const owner of owners) expect(caption).toHaveTextContent(owner)
    expect(caption).toHaveTextContent(/served by its neighbours/i)
  })

  test('the no-owner statement is made once per block rather than on every screen', () => {
    const { rerender } = render(<IntegrationView view={AT_2026} onChange={() => {}} />)
    expect(screen.getByTestId('caption-no-owner')).toBeInTheDocument()

    rerender(<IntegrationView view={PERIOD_2026} onChange={() => {}} />)
    expect(screen.queryByTestId('caption-no-owner')).not.toBeInTheDocument()
  })

  /**
   * The two halves of the close, kept apart on the screen as they are in the
   * model — one figure is the one everybody quotes and nobody can act on.
   */
  test('the period caption splits the lead time into waiting and computing', () => {
    render(<IntegrationView view={PERIOD_2026} onChange={() => {}} />)
    const lead = leadTimeFor('2026-06')!
    const caption = screen.getByTestId('caption-lead-time')

    expect(caption).toHaveTextContent(String(lead.waitingDays))
    expect(caption).toHaveTextContent(String(lead.computingDays))
    expect(caption).toHaveTextContent(String(lead.totalDays))
  })

  /**
   * THE ADMITTED ABSENCE, AND A SENTENCE IS THE ONLY THING HOLDING IT UP.
   *
   * This split used to be a declared place, against the capability that
   * watched deliveries month after month. The owners did not select it, and
   * `touchpoints.test.ts` pins that the declaration did not simply move onto
   * the nearest survivor. Nothing pinned the other half: the caption could go
   * back to reporting the split and saying nothing about who would measure it,
   * and the one screen where the cut is visible would stop showing it — a
   * quieter loss than a re-homing, because nothing anywhere would look wrong.
   *
   * The claim is pinned rather than the wording: the split is answered by
   * nothing on the selected list, so no capability in the catalogue may be
   * named as answering it here.
   */
  test('the lead-time split says nothing on the selected list is being built to measure it', () => {
    render(<IntegrationView view={PERIOD_2026} onChange={() => {}} />)
    const caption = screen.getByTestId('caption-lead-time')

    expect(caption).toHaveTextContent(/nothing on the selected list/i)
    for (const capability of capabilities) expect(caption).not.toHaveTextContent(capability.name)
  })

  test('the lead time moves with the period', () => {
    const { rerender } = render(<IntegrationView view={PERIOD_2026} onChange={() => {}} />)
    const now = screen.getByTestId('caption-lead-time').textContent

    rerender(<IntegrationView view={{ ...AT_2022, tab: 'period' }} onChange={() => {}} />)
    expect(screen.getByTestId('caption-lead-time').textContent).not.toBe(now)
  })

  test('the attributes no product publishes are reported rather than left out', () => {
    render(<IntegrationView view={AT_2026} onChange={() => {}} />)

    expect(screen.getByTestId('finding-no-product')).toHaveTextContent(String(attributesInNoProduct().length))
  })

  test('the product table prints what a product is asked about', () => {
    render(<IntegrationView view={AT_2026} onChange={() => {}} />)
    const headers = within(productsTable())
      .getAllByRole('columnheader')
      .map((header) => header.textContent)

    expect(headers).toEqual(['Product', 'Kind', 'Owned by', 'Attributes', 'Consumers', 'Last rebuilt', 'Status'])
  })

  test('the rebuild table prints what a run is asked about', () => {
    render(<IntegrationView view={PERIOD_2026} onChange={() => {}} />)
    const headers = within(rebuildsTable())
      .getAllByRole('columnheader')
      .map((header) => header.textContent)

    expect(headers).toEqual(['Product', 'Rebuilt on', 'Duration', 'Status', 'Waited for'])
  })

  test('picking a product selects it, on either tab', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { rerender } = render(<IntegrationView view={AT_2026} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'the ledger position product' }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ selected: 'ledger-position' }))

    rerender(<IntegrationView view={PERIOD_2026} onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'the ledger position product' }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ selected: 'ledger-position' }))
  })

  test('the selected row is marked', () => {
    render(<IntegrationView view={{ ...AT_2026, selected: 'ledger-position' }} onChange={() => {}} />)
    const marked = bodyRows(productsTable()).filter((row) => row.getAttribute('aria-selected') === 'true')

    expect(marked).toHaveLength(1)
    expect(marked[0]).toHaveTextContent('the ledger position product')
  })

  test('a query matching nothing says so on each tab rather than showing an empty table', () => {
    const { rerender } = render(<IntegrationView view={{ ...AT_2026, query: 'zzzz' }} onChange={() => {}} />)
    expect(screen.getByTestId('empty')).toHaveTextContent(/zzzz/)

    rerender(<IntegrationView view={{ ...PERIOD_2026, query: 'zzzz' }} onChange={() => {}} />)
    expect(screen.getByTestId('empty')).toHaveTextContent(/zzzz/)
  })

  test('a query that matches filters rather than empties', () => {
    render(<IntegrationView view={{ ...AT_2026, query: 'collateral' }} onChange={() => {}} />)
    const rows = bodyRows(productsTable())

    expect(rows.length).toBeGreaterThan(0)
    expect(rows.length).toBeLessThan(dataProductsAsAt('2026-06').length)
  })

  test('what this screen cannot answer on its own is declared and collected', () => {
    expect(touchpoints.length).toBeGreaterThan(0)

    for (const touchpoint of touchpoints) {
      expect(capabilityById(touchpoint.capabilityId).status).toBe('to-build')
      expect(touchpoint.blockId).toBe('integration')
      expect(declaredTouchpoints).toContainEqual(touchpoint)
    }
  })
})
