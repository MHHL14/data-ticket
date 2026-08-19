import {
  attributesIn,
  consumerDataSets,
  dataProductById,
  dataProducts,
  dataProductsAsAt,
  domainsDrawnFrom,
  findDataProduct,
  products,
} from './dataProducts'
import { attributes, attributeById } from './attributes'
import { isSourced, unsourcedAttributes } from './sources'
import { useCases } from './useCases'
import { IN_FORCE_AT_OPEN, recordIndex } from './periods'

/**
 * The things the platform actually publishes, and the sets drawn from them for
 * one consumer. These tests pin the two joins that would quietly stop being
 * true — that everything named here exists, and that what a product may hold
 * agrees with what the sourcing block says arrives.
 */
describe('data products', () => {
  test('eleven products and three consumer data sets', () => {
    expect(products()).toHaveLength(11)
    expect(consumerDataSets()).toHaveLength(3)
    expect(dataProducts).toHaveLength(14)
  })

  test('every attribute a product claims is an attribute the estate has', () => {
    for (const product of dataProducts) {
      for (const attributeId of product.attributeIds) {
        expect(() => attributeById(attributeId)).not.toThrow()
      }
    }
  })

  test('every use case a consumer data set serves is a use case the estate has', () => {
    for (const set of consumerDataSets()) {
      expect(set.useCaseIds.length).toBeGreaterThan(0)
      for (const useCaseId of set.useCaseIds) {
        expect(useCases.some((useCase) => useCase.id === useCaseId)).toBe(true)
      }
    }
  })

  test('a consumer data set draws only from products, and a product draws from nothing', () => {
    for (const set of consumerDataSets()) {
      expect(set.drawsFromIds.length).toBeGreaterThan(0)
      for (const productId of set.drawsFromIds) {
        expect(dataProductById(productId).kind).toBe('product')
      }
    }

    for (const product of products()) {
      expect(product.drawsFromIds).toEqual([])
      expect(product.useCaseIds).toEqual([])
    }
  })

  /**
   * A product is something the platform builds. Building needs either
   * something arriving or something to compute from, so an attribute with
   * neither cannot be in one — and the estate has such attributes, which is
   * precisely why this has to be checked rather than assumed.
   */
  test('no product claims an attribute that has no source and no derivation', () => {
    for (const product of products()) {
      for (const attributeId of product.attributeIds) {
        const attribute = attributeById(attributeId)
        expect(isSourced(attributeId) || attribute.derived).toBe(true)
      }
    }
  })

  /**
   * ONE POPULATION, TWO BLOCKS. The sourcing block counts the attributes no
   * register was ever registered for; this block counts the ones no product
   * holds. They are not the same figure and they must not drift into each
   * other, so the relation between them is pinned rather than left to be
   * discovered when the two screens disagree.
   */
  test('what lands in no product reconciles with what the sourcing block counts', () => {
    const held = new Set(products().flatMap((product) => product.attributeIds))
    const outside = attributes.filter((attribute) => !held.has(attribute.id))

    // The two halves partition the estate exactly.
    expect(held.size + outside.length).toBe(attributes.length)

    // Every orphan is outside: shadow data arrives, and nobody built anything from it.
    expect(outside.filter((attribute) => attribute.orphan)).toHaveLength(12)

    // Everything else outside is an attribute the sourcing block already
    // counts as unsourced, and which nothing derives either.
    const unsourced = new Set(unsourcedAttributes().map((attribute) => attribute.id))
    for (const attribute of outside) {
      if (attribute.orphan) continue
      expect(unsourced.has(attribute.id)).toBe(true)
      expect(attribute.derived).toBe(false)
    }
  })

  test('every attribute appears in at most one product', () => {
    const seen = new Set<string>()

    for (const product of products()) {
      for (const attributeId of product.attributeIds) {
        expect(seen.has(attributeId)).toBe(false)
        seen.add(attributeId)
      }
    }
  })

  /**
   * A data set holds nothing of its own. Counting the union rather than
   * recording it is what stops a set claiming an attribute none of its
   * products actually publishes.
   */
  test('a consumer data set holds exactly what the products it draws from hold', () => {
    for (const set of consumerDataSets()) {
      const union = new Set(set.drawsFromIds.flatMap((productId) => dataProductById(productId).attributeIds))

      expect(new Set(attributesIn(set.id))).toEqual(union)
      expect(attributesIn(set.id).length).toBeGreaterThan(0)
    }
  })

  test('a product holds what it claims', () => {
    for (const product of products()) {
      expect(attributesIn(product.id)).toEqual(product.attributeIds)
    }
  })

  /**
   * The crossing is the point. A set drawn from products two domains own has
   * no single owner of the result, and the environment has to be able to tell
   * that case from the one where it does.
   */
  test('at least one consumer data set draws across domains, and at least one does not', () => {
    const crossing = consumerDataSets().filter((set) => domainsDrawnFrom(set.id).length > 1)
    const clean = consumerDataSets().filter((set) => domainsDrawnFrom(set.id).length === 1)

    expect(crossing.length).toBeGreaterThan(0)
    expect(clean.length).toBeGreaterThan(0)
  })

  /** The record opens in January 2022; three of these predate it and say so. */
  test('nothing is dated outside the record', () => {
    for (const product of dataProducts) {
      expect(() => recordIndex(product.since)).not.toThrow()
    }

    expect(dataProducts.some((product) => product.since === IN_FORCE_AT_OPEN)).toBe(true)
    expect(dataProducts.some((product) => product.since !== IN_FORCE_AT_OPEN)).toBe(true)
  })

  test('the list as at a period leaves out what did not exist yet', () => {
    const early = dataProductsAsAt('2022-01')
    const now = dataProductsAsAt('2026-06')

    expect(now).toHaveLength(dataProducts.length)
    expect(early.length).toBeLessThan(now.length)
    expect(early.some((product) => product.id === 'lifetime-loss-parameters')).toBe(false)
    expect(now.some((product) => product.id === 'lifetime-loss-parameters')).toBe(true)
  })

  test('an id from a URL resolves to null rather than throwing', () => {
    expect(findDataProduct('nothing-of-the-sort')).toBeNull()
    expect(findDataProduct('ledger-position')).not.toBeNull()
    expect(() => dataProductById('nothing-of-the-sort')).toThrow()
  })
})
