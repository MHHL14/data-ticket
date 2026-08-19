import {
  attributesInNoProduct,
  buildFor,
  chainsNotDocumented,
  consumersServed,
  consumersWithADataSet,
  dataSetsDrawingOn,
  productHolding,
  productsFeedingNoDataSet,
  sourcesFeeding,
} from './build'
import { goldenSourceAsAt } from './sourcing'
import { attributes } from '../model/attributes'
import { dataProducts, existsAsAt, products } from '../model/dataProducts'
import { unsourcedAttributes } from '../model/sources'
import { useCases } from '../model/useCases'

const SPINE = [
  'days-past-due',
  'default-status',
  'unlikely-to-pay',
  'forbearance-status',
  'gross-carrying-amount',
  'collateral-value',
  'exposure-at-default',
  'pd-regulatory',
  'pd-ifrs9-lifetime',
  'lgd-downturn',
  'ifrs9-stage',
  'obligor-rating-grade',
  'sme-indicator',
  'counterparty-sector',
  'non-performing-exposure',
  'group-structure',
  'country-of-risk',
]

describe('build derivations', () => {
  test('an attribute lands in exactly one product, and the lookup finds it', () => {
    for (const product of products()) {
      for (const attributeId of product.attributeIds) {
        expect(productHolding(attributeId)?.id).toBe(product.id)
      }
    }
  })

  /**
   * REPORTED, NOT SILENTLY OMITTED. An attribute nothing publishes is the
   * finding; a screen that simply left it out of the product list would be
   * saying the estate is complete by not mentioning the part that is not.
   */
  test('an attribute in no product is reported, with why', () => {
    const outside = attributesInNoProduct()

    expect(outside.length).toBeGreaterThan(0)
    expect(outside.length + products().reduce((total, product) => total + product.attributeIds.length, 0)).toBe(
      attributes.length,
    )

    for (const attribute of outside) {
      const build = buildFor(attribute.id, '2026-06')
      expect(build.product).toBeNull()
      expect(build.chain.steps).toEqual([])
      expect(build.absence.length).toBeGreaterThan(0)
    }

    // The two reasons, and nothing else: nothing says what it is, or there is
    // nothing to build it from.
    const unsourced = new Set(unsourcedAttributes().map((attribute) => attribute.id))
    for (const attribute of outside) {
      expect(attribute.orphan || (unsourced.has(attribute.id) && !attribute.derived)).toBe(true)
    }
  })

  /**
   * THE THREE-WAY CHECK. Requirements, Sourcing and Integration describe one
   * estate. The register the sourcing block names as the record for an
   * attribute must be a register the chain that builds it actually reads —
   * otherwise two screens are telling a visitor two different stories about
   * where the same number came from, which is the failure this environment
   * cannot survive.
   */
  test('every register the sourcing block names for an attribute is read by the chain that builds it', () => {
    for (const period of ['2023-06', '2026-06']) {
      for (const attributeId of SPINE) {
        const product = productHolding(attributeId)
        if (product === null || !existsAsAt(product, period)) continue

        const golden = goldenSourceAsAt(attributeId, period)
        if (golden.status === 'none') continue

        const read = sourcesFeeding(product.id, period)
        for (const candidate of golden.candidates) {
          expect(read).toContain(candidate.source.id)
        }
      }
    }
  })

  test('the chain that builds an attribute is the chain that builds its product', () => {
    const build = buildFor('collateral-value', '2026-06')

    expect(build.product?.id).toBe('collateral-and-security')
    expect(build.chain.steps.map((step) => step.id)).toContain('ingest-collateral-valuations')
    expect(build.chain.documented).toBe(false)
    expect(build.chain.undocumented.map((step) => step.id)).toContain('align-legacy-collateral-keys')
  })

  test('the chain moves with the period, in both directions', () => {
    const now = buildFor('collateral-value', '2026-06').chain.steps.map((step) => step.id)
    const then = buildFor('collateral-value', '2023-06').chain.steps.map((step) => step.id)

    expect(now).toContain('align-legacy-collateral-keys')
    expect(then).not.toContain('align-legacy-collateral-keys')
    expect(then).toContain('ingest-legacy-collateral')
    expect(now).not.toContain('ingest-legacy-collateral')
  })

  test('an attribute carries the consumer data sets its product feeds, as at the period', () => {
    const build = buildFor('group-structure', '2026-06')

    expect(build.product?.id).toBe('group-and-connections')
    expect(build.dataSets.map((set) => set.id)).toEqual(['anacredit-delivery'])
  })

  test('a data set stood up later is not reported as drawing on a product earlier', () => {
    expect(dataSetsDrawingOn('lifetime-loss-parameters', '2026-06').map((set) => set.id)).toEqual(['ecl-calculation-set'])
    expect(dataSetsDrawingOn('lifetime-loss-parameters', '2024-06')).toEqual([])
  })

  /**
   * Counted rather than listed in prose, and only where the chain actually
   * runs at this period — a product that did not exist yet has no broken chain
   * to report.
   */
  test('the products whose chain nobody can read end to end are counted at the period', () => {
    const now = chainsNotDocumented('2026-06')
    const early = chainsNotDocumented('2023-06')

    expect(now.length).toBeGreaterThan(0)
    expect(now.length).toBeLessThan(dataProducts.length)
    expect(now.map((product) => product.id)).toContain('collateral-and-security')
    expect(early.map((product) => product.id)).not.toContain('collateral-and-security')
  })

  /**
   * Counted through the data sets rather than through the attributes. Through
   * the attributes every product serves nine or ten consumers and the column
   * is dead width; through the sets it is mostly zero, and the zeroes are the
   * information.
   */
  test('the consumers a product serves are counted through the sets drawn from it', () => {
    expect(consumersServed('group-and-connections', '2026-06')).toEqual(['anacredit'])
    expect(consumersServed('exposure-and-arrears', '2026-06').sort()).toEqual(['anacredit', 'credit-risk-mi', 'ifrs9-ecl'])
    expect(consumersServed('anacredit-delivery', '2026-06')).toEqual(['anacredit'])

    // The one no set draws on, which is why nobody noticed the month it went
    // unbuilt.
    expect(consumersServed('instrument-and-market', '2026-06')).toEqual([])
    expect(productsFeedingNoDataSet('2026-06').map((product) => product.id)).toEqual(['instrument-and-market'])
  })

  test('only three of the ten consumers have a data set built for them', () => {
    expect(consumersWithADataSet('2026-06')).toHaveLength(3)
    expect(consumersWithADataSet('2026-06').length).toBeLessThan(useCases.length)
  })

  test('a chain is documented only when every step in it is', () => {
    for (const period of ['2023-06', '2026-06']) {
      for (const product of dataProducts) {
        if (!existsAsAt(product, period)) continue
        const build = buildFor(product.attributeIds[0] ?? 'group-structure', period)
        expect(build.chain.documented).toBe(build.chain.undocumented.length === 0)
      }
    }
  })
})
