import type { Attribute } from '../model/types'
import type { Period } from '../model/periods'
import { attributes, findAttribute } from '../model/attributes'
import { isSourced } from '../model/sources'
import {
  consumerDataSets,
  dataProducts,
  existsAsAt,
  products,
  type DataProduct,
} from '../model/dataProducts'
import {
  chainTo,
  inputsAsAt,
  transformationsAsAt,
  type Chain,
  type Transformation,
} from '../model/transformations'

/**
 * How a datum actually gets built: which product publishes it, what happens
 * between the register and that product, and where that account stops.
 *
 * **Which product holds an attribute is counted, not recorded on the
 * attribute.** The attribute knows what it is; the product knows what it
 * publishes; nothing has to be kept in step, and an attribute that moves
 * between products moves in one place.
 *
 * **An attribute in no product is reported rather than left out.** A real
 * fraction of the estate is in none — counted, never written down here — and a
 * screen that quietly listed only
 * the ones that are would be claiming the estate is complete by declining to
 * mention the part that is not. There are exactly two reasons and the model
 * can tell them apart: nothing in the lexicon says what it is, so nobody ever
 * built anything from it; or no register was ever registered for it and
 * nothing derives it, so there is nothing to build from. The second population
 * is the sourcing block's own gap count, seen from the far end.
 *
 * **The registers a chain reads must be the registers the sourcing block names
 * as the record.** Requirements, Sourcing and Integration describe one estate
 * over the same attributes, and the first place they could quietly disagree is
 * here — a chain that read a register nobody registered, or a golden source
 * nothing downstream touches, would have two screens telling one visitor two
 * stories about where a number came from. `build.test.ts` pins the two against
 * each other at two different periods rather than trusting them to agree.
 */

export interface AttributeBuild {
  attributeId: string
  /** The product that publishes it, or null when nothing does. */
  product: DataProduct | null
  /**
   * Why nothing publishes it, where nothing does. Empty when something does.
   * A sentence rather than a flag: the two reasons cost completely different
   * things to fix and a boolean cannot tell them apart.
   */
  absence: string
  /** The consumer data sets drawn from that product, as at the period. */
  dataSets: DataProduct[]
  /** The steps that build it, inputs before outputs. Empty where there is no product. */
  chain: Chain
  /** The registers those steps read. */
  sourceIds: string[]
}

const EMPTY_CHAIN: Chain = { steps: [], undocumented: [], documented: true }

/** The product that publishes this attribute, or null when none does. */
export function productHolding(attributeId: string): DataProduct | null {
  return products().find((product) => product.attributeIds.includes(attributeId)) ?? null
}

/**
 * The attributes nothing publishes. Counted from the products rather than
 * marked on the attributes, so the population moves the moment a product's
 * contents do.
 */
export function attributesInNoProduct(): Attribute[] {
  const held = new Set(products().flatMap((product) => product.attributeIds))
  return attributes.filter((attribute) => !held.has(attribute.id))
}

/** Why nothing publishes it. Empty when something does. */
function absenceOf(attributeId: string): string {
  const attribute = findAttribute(attributeId)
  if (attribute === null) return 'No attribute in this estate carries that id.'

  if (attribute.orphan) {
    return 'It arrives every month and no lexicon term names it, so nobody has ever built anything from it. A product is a governed set of attributes, and there is nothing here to govern.'
  }

  if (!isSourced(attributeId) && !attribute.derived) {
    return 'No register is registered for it and nothing derives it from anything else, so there is nothing to build a product out of — the same attribute the sourcing block counts among its gaps, seen from the far end.'
  }

  return 'It could be built and no product publishes it. Nothing in this environment records a decision either way, which is itself the answer.'
}

/**
 * The consumer data sets drawn from this product, as at the period.
 *
 * Both ends are checked, and the second one is the one the test caught. The
 * ECL set has named the lifetime loss parameters among its inputs since it was
 * written, and that product was stood up in January 2025 — so asked as at 2024
 * the unguarded answer said a calculation was drawing on a product that did not
 * exist. That is the edge-of-the-record mistake this environment has already
 * paid for twice, arriving from the other direction: not a thing dated too
 * early, but a relation reported before one end of it was there.
 */
export function dataSetsDrawingOn(productId: string, period: Period): DataProduct[] {
  const product = dataProducts.find((candidate) => candidate.id === productId)
  if (product === undefined || !existsAsAt(product, period)) return []

  return consumerDataSets().filter((set) => existsAsAt(set, period) && set.drawsFromIds.includes(productId))
}

/**
 * The registers the chain into this product reads, as at the period.
 *
 * Read off the steps rather than kept beside the product. A step that starts
 * reading a second register puts that register here without anybody
 * maintaining a list, which is precisely the list a lineage graph is and
 * precisely why the bank's is thin.
 */
export function sourcesFeeding(productId: string, period: Period): string[] {
  const chain = chainTo(productId, period)
  const found = new Set<string>()

  for (const step of chain.steps) {
    for (const input of inputsAsAt(step, period)) {
      if (input.kind === 'source') found.add(input.id)
    }
  }

  return [...found]
}

export function buildFor(attributeId: string, period: Period): AttributeBuild {
  const product = productHolding(attributeId)

  if (product === null) {
    return {
      attributeId,
      product: null,
      absence: absenceOf(attributeId),
      dataSets: [],
      chain: EMPTY_CHAIN,
      sourceIds: [],
    }
  }

  return {
    attributeId,
    product,
    absence: '',
    dataSets: dataSetsDrawingOn(product.id, period),
    chain: chainTo(product.id, period),
    sourceIds: sourcesFeeding(product.id, period),
  }
}

/**
 * The products and data sets whose chain nobody can read end to end, as at the
 * period.
 *
 * Not a warning. Every one of these runs, every month, and has done for years.
 * What it says is that between the register and the published figure there is
 * a stretch that exists only as code — which is the answer to *what does this
 * number mean* that an examiner gets today, and the reason a definition change
 * has to be reasoned through blind.
 */
export function chainsNotDocumented(period: Period): DataProduct[] {
  return dataProducts.filter((product) => existsAsAt(product, period) && !chainTo(product.id, period).documented)
}

/**
 * The consumers this product ultimately serves, counted through the data sets
 * drawn from it — never through the attributes.
 *
 * Counted through the attributes it comes out at nine or ten for every product
 * in the estate, because the ten consumers between them ask for nearly
 * everything: truthful, and a column whose every row says the same thing. The
 * sourcing block learned that lesson on its consumer count and dropped the
 * column; here the same figure counted the other way is the most interesting
 * one on the screen, because it is mostly zero. Only three of the ten
 * consumers have a data set built for them at all, and one product feeds no
 * set whatsoever — which is why nobody noticed the month it was not rebuilt.
 */
export function consumersServed(productId: string, period: Period): string[] {
  const product = dataProducts.find((candidate) => candidate.id === productId)
  if (product === undefined || !existsAsAt(product, period)) return []

  if (product.kind === 'consumer-data-set') return [...product.useCaseIds]

  return [...new Set(dataSetsDrawingOn(productId, period).flatMap((set) => set.useCaseIds))]
}

/** The consumers with a data set built for them at all. The other seven take extracts. */
export function consumersWithADataSet(period: Period): string[] {
  return [...new Set(consumerDataSets().filter((set) => existsAsAt(set, period)).flatMap((set) => set.useCaseIds))]
}

/**
 * The products whose chain reads this register, as at the period.
 *
 * The inverse of `sourcesFeeding`, and computed by asking it rather than by
 * keeping a second list the other way round. A register that stops being read
 * disappears from here on its own; a list maintained beside the source would
 * go on naming products for as long as nobody thought to update it, which is
 * the failure the whole sourcing block is about.
 */
export function productsFedBy(sourceId: string, period: Period): DataProduct[] {
  return products().filter(
    (product) => existsAsAt(product, period) && sourcesFeeding(product.id, period).includes(sourceId),
  )
}

/** The steps that read this register directly, as at the period. */
export function stepsReading(sourceId: string, period: Period): Transformation[] {
  return transformationsAsAt(period).filter((step) =>
    inputsAsAt(step, period).some((input) => input.kind === 'source' && input.id === sourceId),
  )
}

/** The products no consumer data set draws from, as at the period. */
export function productsFeedingNoDataSet(period: Period): DataProduct[] {
  return products().filter((product) => existsAsAt(product, period) && dataSetsDrawingOn(product.id, period).length === 0)
}
