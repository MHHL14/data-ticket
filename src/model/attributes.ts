import type { Attribute, DomainId } from './types'
import { chance, createRng, pick } from './rng'
import { terms } from './terms'

/**
 * An attribute is not one-to-one with a term: the same term gets asked for by
 * many consumers, each holding their own attribute that happens to point at
 * it. That duplication is not noise to be normalised away — it is the
 * argument for a lexicon in the first place, the reason a single definition
 * change can ripple through a dozen requirements at once.
 *
 * An orphan attribute — present in the store, defined by no term — is the
 * sixth of the seven availability degrees: data without concept. It is the
 * most dangerous of the seven, because the other six show up when someone
 * goes looking for a definition and finds it partial, different, elsewhere,
 * or missing. An orphan shows up only if someone goes looking for the data
 * itself with no definition to search for. Nobody can see it today.
 *
 * An unsourced attribute is its exact mirror and the whole of the fifth
 * degree: agreed, modelled, and nobody ever went and got it. Without it this
 * estate had no such case at all — every term had exactly one attribute and
 * every attribute arrived in the feed — which meant the environment could
 * never answer "we have the concept, someone has to source it", the answer
 * that separates a fortnight's work from a delivery agreement. An estate that
 * cannot say that understates what it costs to answer a new question.
 */

const SPINE: Omit<Attribute, 'orphan' | 'sourced'>[] = [
  { id: 'days-past-due', name: 'Days past due', domain: 'credits', termId: 'days-past-due', derived: false, cde: true },
  { id: 'default-status', name: 'Default status of the instrument', domain: 'credits', termId: 'default-status', derived: true, cde: true },
  { id: 'unlikely-to-pay', name: 'Unlikely-to-pay flag', domain: 'credits', termId: 'unlikely-to-pay', derived: true, cde: true },
  { id: 'forbearance-status', name: 'Forbearance status', domain: 'credits', termId: 'forbearance', derived: false, cde: true },
  { id: 'gross-carrying-amount', name: 'Gross carrying amount', domain: 'accounting', termId: 'gross-carrying-amount', derived: false, cde: true },
  { id: 'collateral-value', name: 'Collateral value at reporting date', domain: 'credits', termId: 'collateral-value', derived: true, cde: true },
  { id: 'exposure-at-default', name: 'Exposure at default', domain: 'credits', termId: 'exposure-at-default', derived: true, cde: true },
  { id: 'pd-regulatory', name: 'PD — regulatory, through-the-cycle', domain: 'credits', termId: 'pd-regulatory', derived: true, cde: true },
  { id: 'pd-ifrs9-lifetime', name: 'PD — IFRS 9 lifetime, point-in-time', domain: 'accounting', termId: 'pd-ifrs9-lifetime', derived: true, cde: true },
  { id: 'lgd-downturn', name: 'LGD — downturn', domain: 'credits', termId: 'lgd-downturn', derived: true, cde: true },
  { id: 'ifrs9-stage', name: 'IFRS 9 stage', domain: 'accounting', termId: 'ifrs9-stage', derived: true, cde: true },
  { id: 'obligor-rating-grade', name: 'Obligor rating grade', domain: 'credits', termId: 'obligor-rating-grade', derived: false, cde: false },
  { id: 'sme-indicator', name: 'SME indicator', domain: 'consumer', termId: 'sme-indicator', derived: true, cde: true },
  { id: 'counterparty-sector', name: 'Counterparty sector', domain: 'consumer', termId: 'counterparty-sector', derived: false, cde: false },
  { id: 'non-performing-exposure', name: 'Non-performing exposure', domain: 'credits', termId: 'non-performing-exposure', derived: true, cde: true },
  { id: 'group-structure', name: 'Group structure', domain: 'consumer', termId: 'group-structure', derived: true, cde: false },
  { id: 'country-of-risk', name: 'Country of risk', domain: 'markets', termId: 'country-of-risk', derived: false, cde: false },
]

const DOMAINS: DomainId[] = ['credits', 'consumer', 'markets', 'accounting']

function build(): Attribute[] {
  const rng = createRng('attributes')
  /**
   * Sourcing draws from its own generator rather than from the one above.
   * Adding a draw to that loop would shift every later draw in it, which
   * silently re-rolls the domain and criticality of two hundred attributes —
   * a change to the estate nobody asked for, hidden inside a change to one
   * property of it.
   */
  const sourcingRng = createRng('attribute-sourcing')
  const spineTermIds = new Set(SPINE.map((attribute) => attribute.termId))
  const tailTerms = terms.filter((term) => !spineTermIds.has(term.id))

  // The spine is what every consumer asks for, so all of it is sourced: an
  // estate whose most-requested attribute had no feed would have noticed.
  const result: Attribute[] = SPINE.map((attribute) => ({ ...attribute, orphan: false, sourced: true }))

  // One attribute per remaining term, up to a realistic estate size.
  for (const term of tailTerms.slice(0, 185)) {
    result.push({
      id: term.id,
      name: term.name,
      domain: pick(rng, DOMAINS),
      termId: term.id,
      derived: term.status === 'needs-derivation',
      cde: chance(rng, 0.28),
      orphan: false,
      sourced: !chance(sourcingRng, 0.07),
    })
  }

  // Shadow data: present in the store, defined nowhere.
  const ORPHAN_NAMES = [
    'Legacy risk indicator', 'Manual override flag', 'Portfolio tag', 'Migration batch reference',
    'Adjustment reason code', 'Reconciliation key', 'Historic segment code', 'Provisional rating input',
    'Vintage marker', 'Transfer indicator', 'Interim valuation input', 'Suspense amount',
  ]

  for (const name of ORPHAN_NAMES) {
    result.push({
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name,
      domain: pick(rng, DOMAINS),
      termId: '',
      derived: false,
      cde: false,
      orphan: true,
      sourced: true,
    })
  }

  return result
}

export const attributes: readonly Attribute[] = build()

export function attributeById(id: string): Attribute {
  const attribute = findAttribute(id)
  if (!attribute) throw new Error(`Unknown attribute: ${id}`)
  return attribute
}

/**
 * The same lookup for callers that are handed an id from outside the model —
 * a URL, in practice, which is typed, truncated, forwarded and hand-edited.
 * Those callers need a null they can render around, not a throw.
 */
export function findAttribute(id: string): Attribute | null {
  return attributes.find((candidate) => candidate.id === id) ?? null
}

export function orphanAttributes(): Attribute[] {
  return attributes.filter((attribute) => attribute.orphan)
}

/** Modelled, agreed, and nobody ever registered a source for it. */
export function unsourcedAttributes(): Attribute[] {
  return attributes.filter((attribute) => !attribute.sourced)
}
