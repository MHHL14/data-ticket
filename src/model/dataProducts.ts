import type { DomainId } from './types'
import { IN_FORCE_AT_OPEN, inForceAsAt, type Period, type RecordDate } from './periods'
import { attributes } from './attributes'
import { isSourced } from './sources'
import { createRng, pick } from './rng'

/**
 * What the platform actually publishes.
 *
 * A **data product** is a governed, reusable set of attributes owned by a
 * domain. It exists whether or not any particular consumer wants it this
 * quarter, which is the whole of what makes it a product rather than an
 * extract: somebody owns it, it is rebuilt on a schedule, and the next
 * consumer that needs what is in it does not have to go and build it again.
 *
 * A **consumer data set** is drawn from one or more of those products for a
 * particular use case. It holds nothing of its own — see `attributesIn`, which
 * counts the union rather than reading a list somebody typed — because a set
 * that could claim an attribute none of its products publishes is a set that
 * will eventually claim one.
 *
 * WHY THE CROSSING IS MODELLED DELIBERATELY.
 *
 * A data set drawn from products two different domains own has no single owner
 * of the *result*. Each product has an owner; the thing that goes to the
 * regulator does not. That is not a flaw in this synthetic estate, it is the
 * ordinary shape of consumer reporting in a bank with domain-owned data, and
 * it is the reason ownership arguments happen at the point of delivery rather
 * than at the point of production. `domainsDrawnFrom` counts it; nothing here
 * records it, so a set that stops crossing stops being reported as crossing.
 *
 * WHAT A PRODUCT MAY NOT HOLD.
 *
 * An attribute with no register behind it and no derivation cannot be in a
 * product, because there would be nothing to build it from. That is not a rule
 * invented here to be tidy — it is the same population the sourcing block
 * counts as its gaps, seen from the other end, and `dataProducts.test.ts` pins
 * the two against each other. The orphans are outside for the mirror reason:
 * they arrive every month and nobody ever built anything from them, because
 * nothing says what they are.
 */

export type DataProductKind = 'product' | 'consumer-data-set'

export interface DataProduct {
  id: string
  /**
   * The functional name. Where a product carries a recognisable internal
   * application name it would be written as "functional name (system name)" —
   * none of these does, because a data product is named for what it holds.
   */
  name: string
  kind: DataProductKind
  /**
   * The domain that owns it. For a consumer data set this is the domain that
   * declared itself the owner — which is not the same as owning everything it
   * draws from, and `domainsDrawnFrom` is where that difference shows.
   */
  domain: DomainId
  /** What it holds, in one plain sentence. */
  holds: string
  /** From when it has existed, or the marker for the ones that predate this record. */
  since: RecordDate
  /**
   * The attributes it holds outright. Empty for a consumer data set, which
   * holds nothing of its own — ask `attributesIn` instead, for either kind.
   */
  attributeIds: string[]
  /** The products a consumer data set draws from. Empty for a product. */
  drawsFromIds: string[]
  /** The consumers a data set was built for. Empty for a product. */
  useCaseIds: string[]
}

/**
 * The spine, placed by hand. These are the attributes every consumer asks for,
 * and which product each one lands in is a statement about how this estate is
 * organised rather than something a generator should be deciding.
 *
 * Note that `country of risk` sits in a consumer-owned product while the
 * attribute itself is a markets attribute. A product is owned by whoever is
 * accountable for the concept it publishes, not by whichever domain the
 * attribute was catalogued under, and the two come apart in every estate that
 * has both.
 */
const SPINE_PLACEMENT: Record<string, string[]> = {
  'exposure-and-arrears': ['days-past-due', 'default-status', 'unlikely-to-pay'],
  'collateral-and-security': ['collateral-value'],
  'obligor-rating': ['obligor-rating-grade'],
  'credit-risk-parameters': ['pd-regulatory', 'lgd-downturn', 'exposure-at-default'],
  'forbearance-and-workout': ['forbearance-status', 'non-performing-exposure'],
  'counterparty-profile': ['counterparty-sector', 'sme-indicator', 'country-of-risk'],
  'group-and-connections': ['group-structure'],
  'ledger-position': ['gross-carrying-amount'],
  'impairment-and-staging': ['ifrs9-stage'],
  'lifetime-loss-parameters': ['pd-ifrs9-lifetime'],
}

interface ProductDefinition {
  id: string
  name: string
  domain: DomainId
  holds: string
  since: RecordDate
}

const PRODUCT_DEFINITIONS: ProductDefinition[] = [
  {
    id: 'exposure-and-arrears',
    name: 'the exposure and arrears product',
    domain: 'credits',
    holds: 'Every credit exposure at the close, with what is overdue on it and whether it counts as in default.',
    since: IN_FORCE_AT_OPEN,
  },
  {
    id: 'collateral-and-security',
    name: 'the collateral and security product',
    domain: 'credits',
    holds: 'What is pledged against an exposure, what it was last appraised at, and by whom.',
    since: IN_FORCE_AT_OPEN,
  },
  {
    id: 'obligor-rating',
    name: 'the obligor rating product',
    domain: 'credits',
    holds: 'The grade in force for each obligor at the close, with the model version that produced it.',
    since: IN_FORCE_AT_OPEN,
  },
  {
    id: 'credit-risk-parameters',
    name: 'the regulatory risk parameter product',
    domain: 'credits',
    holds: 'The through-the-cycle risk parameters the capital calculation runs on: PD, downturn LGD and exposure at default.',
    since: IN_FORCE_AT_OPEN,
  },
  {
    /**
     * Stood up in July 2022 rather than at the open, and it is the only
     * credits product that was. Forbearance and the non-performing flag were
     * reported out of the arrears product until the supervisory templates
     * started asking for them separately, which is how products actually come
     * into existence.
     */
    id: 'forbearance-and-workout',
    name: 'the forbearance and workout product',
    domain: 'credits',
    holds: 'Concessions granted to counterparties in difficulty, and whether the exposure is classed as non-performing.',
    since: '2022-07',
  },
  {
    id: 'counterparty-profile',
    name: 'the counterparty profile product',
    domain: 'consumer',
    holds: 'Who the counterparty is: its sector, its size, and the country whose conditions drive repayment.',
    since: IN_FORCE_AT_OPEN,
  },
  {
    id: 'group-and-connections',
    name: 'the group and connections product',
    domain: 'consumer',
    holds: 'Which counterparties belong to one group of connected clients, and by which link.',
    since: IN_FORCE_AT_OPEN,
  },
  {
    id: 'instrument-and-market',
    name: 'the instrument and market data product',
    domain: 'markets',
    holds: 'The contractual terms of each instrument, and the prices, rates and curves that held at the close.',
    since: IN_FORCE_AT_OPEN,
  },
  {
    id: 'ledger-position',
    name: 'the ledger position product',
    domain: 'accounting',
    holds: 'The booked position of every account at the close, after the close has been signed off.',
    since: IN_FORCE_AT_OPEN,
  },
  {
    id: 'impairment-and-staging',
    name: 'the impairment and staging product',
    domain: 'accounting',
    holds: 'The stage the impairment engine assigned at the close, the trigger that moved it, and the allowance held.',
    since: IN_FORCE_AT_OPEN,
  },
  {
    /**
     * January 2025, the month of the IFRS 9 model recalibration — and it holds
     * exactly one attribute, the lifetime PD, whose term is still awaiting
     * approval eighteen months later. A whole product stood up around a
     * parameter nobody has agreed the definition of is not a modelling
     * flourish; it is what a recalibration under time pressure leaves behind.
     */
    id: 'lifetime-loss-parameters',
    name: 'the lifetime loss parameter product',
    domain: 'accounting',
    holds: 'The point-in-time lifetime loss parameters the impairment models produce, per scenario.',
    since: '2025-01',
  },
]

interface DataSetDefinition {
  id: string
  name: string
  domain: DomainId
  holds: string
  since: RecordDate
  drawsFromIds: string[]
  useCaseIds: string[]
}

const DATA_SET_DEFINITIONS: DataSetDefinition[] = [
  {
    /**
     * Three domains behind one submission. The credits domain declared itself
     * the owner because most of the rows come from its products, and nobody
     * ever wrote down who owns the result — which is the question this set is
     * here to make askable.
     */
    id: 'anacredit-delivery',
    name: 'the AnaCredit reporting data set',
    domain: 'credits',
    holds: 'The loan-by-loan submission: the exposure, what secures it, who owes it and which group they belong to.',
    since: IN_FORCE_AT_OPEN,
    drawsFromIds: [
      'exposure-and-arrears',
      'collateral-and-security',
      'obligor-rating',
      'counterparty-profile',
      'group-and-connections',
    ],
    useCaseIds: ['anacredit'],
  },
  {
    id: 'ecl-calculation-set',
    name: 'the IFRS 9 ECL calculation data set',
    domain: 'accounting',
    holds: 'What the impairment calculation runs on: the booked position, the stage, the loss parameters and what secures the exposure.',
    since: IN_FORCE_AT_OPEN,
    drawsFromIds: [
      'ledger-position',
      'impairment-and-staging',
      'lifetime-loss-parameters',
      'exposure-and-arrears',
      'collateral-and-security',
    ],
    useCaseIds: ['ifrs9-ecl'],
  },
  {
    /**
     * The one that does not cross. Every product behind it is credits-owned,
     * so the result has an owner and nobody has ever had to argue about it —
     * which is what makes the other two legible as something other than the
     * way things are.
     */
    id: 'credit-portfolio-mi',
    name: 'the credit portfolio steering data set',
    domain: 'credits',
    holds: 'The monthly portfolio view the credit risk committee steers on, at portfolio rather than exposure level.',
    since: IN_FORCE_AT_OPEN,
    drawsFromIds: [
      'exposure-and-arrears',
      'obligor-rating',
      'credit-risk-parameters',
      'collateral-and-security',
      'forbearance-and-workout',
    ],
    useCaseIds: ['credit-risk-mi'],
  },
]

/**
 * Whether the platform could build this attribute at all: something arrives
 * for it, or something computes it. Both fail for the orphans by construction
 * — nothing says what they are, so nothing was ever built from them.
 */
function buildable(attributeId: string): boolean {
  const attribute = attributes.find((candidate) => candidate.id === attributeId)
  if (!attribute || attribute.orphan) return false
  return isSourced(attributeId) || attribute.derived
}

function build(): DataProduct[] {
  const rng = createRng('data-products')

  const placed = new Map<string, string[]>(PRODUCT_DEFINITIONS.map((definition) => [definition.id, []]))
  const spineIds = new Set<string>()

  for (const [productId, attributeIds] of Object.entries(SPINE_PLACEMENT)) {
    placed.set(productId, [...attributeIds])
    for (const attributeId of attributeIds) spineIds.add(attributeId)
  }

  /**
   * The tail lands only in the products that were already there when the
   * record opened. The two stood up during the history carry hand-placed
   * contents for a reason — one of them was created for a single parameter —
   * and letting the generator drop forty attributes into them would bury the
   * thing each of them is there to show.
   */
  const assignable = PRODUCT_DEFINITIONS.filter((definition) => definition.since === IN_FORCE_AT_OPEN)

  for (const attribute of attributes) {
    if (spineIds.has(attribute.id)) continue
    if (!buildable(attribute.id)) continue

    const candidates = assignable.filter((definition) => definition.domain === attribute.domain)
    const definition = pick(rng, candidates.length > 0 ? candidates : assignable)
    placed.get(definition.id)!.push(attribute.id)
  }

  const built: DataProduct[] = PRODUCT_DEFINITIONS.map((definition) => ({
    ...definition,
    kind: 'product',
    attributeIds: placed.get(definition.id)!,
    drawsFromIds: [],
    useCaseIds: [],
  }))

  for (const definition of DATA_SET_DEFINITIONS) {
    built.push({
      ...definition,
      kind: 'consumer-data-set',
      // Nothing of its own: see `attributesIn`.
      attributeIds: [],
    })
  }

  return built
}

export const dataProducts: readonly DataProduct[] = build()

export function dataProductById(id: string): DataProduct {
  const product = dataProducts.find((candidate) => candidate.id === id)
  if (!product) throw new Error(`Unknown data product: ${id}`)
  return product
}

/** The same lookup for callers handed an id from a URL, which needs a null it can render around. */
export function findDataProduct(id: string): DataProduct | null {
  return dataProducts.find((candidate) => candidate.id === id) ?? null
}

export function products(): DataProduct[] {
  return dataProducts.filter((product) => product.kind === 'product')
}

export function consumerDataSets(): DataProduct[] {
  return dataProducts.filter((product) => product.kind === 'consumer-data-set')
}

/** Whether it existed as at the period. A product stood up in 2025 has no business on a list drawn as at 2023. */
export function existsAsAt(product: DataProduct, period: Period): boolean {
  return inForceAsAt(product.since, period)
}

export function dataProductsAsAt(period: Period): DataProduct[] {
  return dataProducts.filter((product) => existsAsAt(product, period))
}

/**
 * EVERY READ IS AS AT A PERIOD, AND THIS ONE LEARNED IT IN A BROWSER.
 *
 * The ECL set has named the lifetime loss parameters among its products since
 * it was written, and that product was stood up in January 2025. Read
 * unfiltered, the drawer said as at June 2024 that the set was drawn from five
 * products, listed one that did not exist, counted its attribute into the
 * total and named its domain among the domains the set crosses.
 *
 * It is the same edge-of-the-record mistake as the delivery ramp and the
 * lexicon dates, arriving from a third direction: not a thing dated too early,
 * but a composition reported before one of its parts was there. So the period
 * is a required argument on everything below, and a caller cannot forget it.
 */
export function drawsFromAsAt(id: string, period: Period): DataProduct[] {
  return dataProductById(id)
    .drawsFromIds.map((productId) => dataProductById(productId))
    .filter((product) => existsAsAt(product, period))
}

/**
 * What this holds, counted rather than read off a field.
 *
 * A product holds what it was given. A consumer data set holds the union of
 * what its products hold and nothing else — so a set cannot claim an attribute
 * none of its products publishes, and it stops claiming one the moment a
 * product stops publishing it, or has not started.
 */
export function attributesIn(id: string, period: Period): string[] {
  const product = dataProductById(id)
  if (product.kind === 'product') return product.attributeIds

  const union = new Set<string>()
  for (const input of drawsFromAsAt(id, period)) {
    for (const attributeId of input.attributeIds) union.add(attributeId)
  }

  return [...union]
}

/**
 * The domains that own what this set is drawn from. One means the result has
 * an owner; more than one means nobody has ever been made accountable for the
 * thing that actually leaves the building.
 */
export function domainsDrawnFrom(id: string, period: Period): DomainId[] {
  const product = dataProductById(id)
  if (product.kind === 'product') return [product.domain]

  return [...new Set(drawsFromAsAt(id, period).map((input) => input.domain))]
}

/** Whether the set is drawn across domains, which is where ownership of the result stops being obvious. */
export function crossesDomains(id: string, period: Period): boolean {
  return domainsDrawnFrom(id, period).length > 1
}
