import type { AvailabilityDegree } from '../model/types'
import type { TermOverlay } from '../model/terms'
import type { AssumedCoverage } from '../model/session'
import { termById } from '../model/terms'
import { attributes } from '../model/attributes'
import { entities } from '../model/entities'
import { sources } from '../model/sources'
import { useCaseById, useCases } from '../model/useCases'
import { useCasesForAttribute } from '../model/requirements'
import { periodLabel, type Period } from '../model/periods'
import { availabilityBasis, availabilityLabel, FULL_PRESENCE } from './availability'
import { servedThrough } from './lineage'

/**
 * "DO WE ALREADY HAVE THIS?" — ANSWERED OVER THE WHOLE ESTATE, NEVER WITH A
 * BARE NO.
 *
 * This is the question the environment exists to answer in an afternoon
 * instead of six weeks, and the answer is never yes or no. It is one of the
 * seven degrees, and where the estate holds something close but not the thing
 * asked for, it says so and says in what way — because "we have this, but for
 * four of the six entities" is a week's work and "no results" is a project
 * nobody costed.
 *
 * **A near miss is a finding, not a consolation prize.** The three the estate
 * can actually count are all here, and none of them is guessed:
 *
 * - *another name* — nothing carries the words asked for, and the nearest
 *   thing the lexicon does hold is named. Found by shared words rather than by
 *   any cleverness, which is honest about how far it can see.
 * - *some entities* — it is here, and not from everybody, counted from the
 *   coverage rows rather than from an average.
 * - *another report* — it is built and delivered, and only into the consumer
 *   data sets somebody else's report is served by.
 * - *not agreed* — the data arrives every month and the term is still in the
 *   approval queue. The most expensive of the four, and the one a visitor can
 *   settle here and now.
 *
 * A granularity near miss is deliberately absent. Granularity is not modelled
 * in this estate, and an answer claiming "we have it at a different grain"
 * would be the environment inventing the one kind of finding it is asking to
 * be trusted on.
 *
 * Nothing here is stored. The overlay is threaded through so that a term the
 * visitor approved a minute ago stops being reported as unsettled — see
 * `withSession.ts`.
 */

export type HitKind = 'attribute' | 'consumer' | 'entity' | 'register'

export interface Hit {
  kind: HitKind
  id: string
  name: string
  /** What matched, so a reader can see why this row is in front of them. */
  matchedOn: string
  /** The seven-degree answer, for an attribute. Null for everything else. */
  degree: AvailabilityDegree | null
  /** The consumers asking for it as at the period — the lookup run backwards. */
  askedForBy: string[]
}

export type NearMissKind = 'another-name' | 'some-entities' | 'another-report' | 'not-agreed'

export interface NearMiss {
  kind: NearMissKind
  /** What the near miss is about. */
  hit: Hit
  /** In what way it is not what was asked for, counted rather than asserted. */
  says: string
}

export interface Lookup {
  query: string
  hits: Hit[]
  near: NearMiss[]
  /** The answer to the question as a whole. */
  degree: AvailabilityDegree
  /** The answer in one sentence. Never empty, and never a bare no. */
  says: string
}

/**
 * Best first. "Do we have this" is answered on the best thing that matched,
 * because somebody asking whether the bank holds default status is not asking
 * about the weakest attribute that happens to share a word with it.
 */
const BEST_FIRST: AvailabilityDegree[] = [
  'have-it',
  'have-it-partially',
  'have-it-differently',
  'have-it-elsewhere',
  'concept-without-data',
  'data-without-concept',
  'have-nothing',
]

/** Words worth matching on. Two letters match half the estate and answer nothing. */
function words(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3)
}

function contains(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle)
}

export function lookUp(query: string, period: Period, overlay?: TermOverlay, assumed?: AssumedCoverage): Lookup {
  const asked = query.trim().toLowerCase()
  if (asked === '') {
    return { query, hits: [], near: [], degree: 'have-nothing', says: '' }
  }

  const hits: Hit[] = []

  for (const attribute of attributes) {
    const byName = contains(attribute.name, asked)
    const term = attribute.orphan ? null : termById(attribute.termId)
    const byTerm = term !== null && contains(term.name, asked)
    if (!byName && !byTerm) continue

    hits.push({
      kind: 'attribute',
      id: attribute.id,
      name: attribute.name,
      matchedOn: byName ? 'the attribute name' : `the lexicon term behind it — ${term!.name}`,
      degree: availabilityBasis(attribute.id, period, overlay, assumed).degree,
      askedForBy: useCasesForAttribute(attribute.id, period),
    })
  }

  for (const useCase of useCases) {
    if (!contains(useCase.name, asked)) continue
    hits.push({
      kind: 'consumer',
      id: useCase.id,
      name: useCase.name,
      matchedOn: 'a consumer of the estate',
      degree: null,
      askedForBy: [],
    })
  }

  for (const entity of entities) {
    if (!contains(entity.name, asked)) continue
    hits.push({
      kind: 'entity',
      id: entity.id,
      name: entity.name,
      matchedOn: `an entity delivering since ${periodLabel(entity.onboardedAt)}`,
      degree: null,
      askedForBy: [],
    })
  }

  for (const source of sources) {
    if (!contains(source.name, asked)) continue
    hits.push({
      kind: 'register',
      id: source.id,
      name: source.name,
      matchedOn: 'a register of record',
      degree: null,
      askedForBy: [],
    })
  }

  const matched = hits.filter((hit) => hit.kind === 'attribute')
  const near =
    matched.length > 0
      ? nearOnWhatWeHave(matched, period, overlay, assumed)
      : nearOnAnotherName(asked, period, overlay, assumed)
  const degree = degreeOf(matched, near)

  return { query, hits, near, degree, says: sentence(query, matched, near, degree) }
}

/**
 * The near misses on something the estate does hold. Each one is a way the
 * thing in front of the visitor falls short of the thing they asked for, and
 * each is counted from a different part of the estate.
 */
function nearOnWhatWeHave(
  matched: Hit[],
  period: Period,
  overlay?: TermOverlay,
  assumed?: AssumedCoverage,
): NearMiss[] {
  const found: NearMiss[] = []

  for (const hit of matched) {
    const basis = availabilityBasis(hit.id, period, overlay, assumed)

    if (basis.reason === 'awaiting-approval') {
      found.push({
        kind: 'not-agreed',
        hit,
        says: `The data arrives every month and the term is still in the approval queue as at ${periodLabel(
          period,
        )}, so nobody is bound by what it means. That is a decision, not a delivery.`,
      })
    }

    const all = basis.judged.length + basis.onboarding.length
    const there = basis.judged.filter((row) => row.fraction >= FULL_PRESENCE).length
    if (all > 0 && there < all && basis.reason === 'weakest-entity') {
      found.push({
        kind: 'some-entities',
        hit,
        says: `We have it, but well populated for ${there} of the ${all} entities delivering as at ${periodLabel(period)} — ${basis.weakest!.entityName} is the weakest, at ${Math.round(
          basis.weakest!.fraction * 100,
        )}%.`,
      })
    }

    const served = servedThrough(hit.id, period)
    if (served.length > 0) {
      found.push({
        kind: 'another-report',
        hit,
        says: `We have it built and delivered, and only into the consumer data sets serving ${served
          .map((useCaseId) => useCaseById(useCaseId).name)
          .join(', ')}. Anything else asking for it is asking for a new data set, not for new data.`,
      })
    }
  }

  return found
}

/**
 * The near miss when nothing carries the words asked for: the closest thing
 * the estate does hold, found by shared words.
 *
 * Shared words rather than anything cleverer, and the answer says so. An
 * environment that claimed to know two phrases meant the same thing would be
 * making exactly the judgement the design reserves for a person — the
 * cross-domain check is a decision point, not a conclusion.
 */
function nearOnAnotherName(
  asked: string,
  period: Period,
  overlay?: TermOverlay,
  assumed?: AssumedCoverage,
): NearMiss[] {
  const tokens = words(asked)
  if (tokens.length === 0) return []

  const scored = attributes
    .map((attribute) => ({
      attribute,
      score: tokens.filter((token) => contains(attribute.name, token)).length,
    }))
    .filter((row) => row.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 3)

  return scored.map((row) => {
    const hit: Hit = {
      kind: 'attribute',
      id: row.attribute.id,
      name: row.attribute.name,
      matchedOn: `${row.score} of the ${tokens.length} words asked for`,
      degree: availabilityBasis(row.attribute.id, period, overlay, assumed).degree,
      askedForBy: useCasesForAttribute(row.attribute.id, period),
    }

    return {
      kind: 'another-name',
      hit,
      says: `Nothing is held under that name. ${row.attribute.name} shares ${row.score} of the ${
        tokens.length
      } words with it and answers ${availabilityLabel(hit.degree!).toLowerCase()} — whether it is the same concept is a decision for a person, not something this can settle.`,
    }
  })
}

function degreeOf(matched: Hit[], near: NearMiss[]): AvailabilityDegree {
  if (matched.length > 0) {
    return (
      BEST_FIRST.find((degree) => matched.some((hit) => hit.degree === degree)) ?? 'have-nothing'
    )
  }

  /*
    Degree 3 is exactly this case, and it is worth being precise about why: the
    estate holds something, it is not what was asked for, and what it costs is
    a decision rather than a project. Reporting degree 7 here — which is what
    "no results" amounts to — would put a week's work in the same box as a new
    source, a new agreement and a new feed.
  */
  return near.length > 0 ? 'have-it-differently' : 'have-nothing'
}

function sentence(query: string, matched: Hit[], near: NearMiss[], degree: AvailabilityDegree): string {
  if (matched.length > 0) {
    /*
      "The best of them" needs more than one of them. One attribute matched and
      the sentence still read "1 attribute in the estate carries collateral, and
      this is the answer for the best of them" — a superlative over a set of
      one, which is the kind of small wrongness that makes a reader stop
      trusting the sentence rather than the number.
    */
    return matched.length === 1
      ? `${availabilityLabel(degree)} — one attribute in the estate carries “${query}”, and this is the answer for it.`
      : `${availabilityLabel(degree)} — ${matched.length} attributes in the estate carry “${query}”, and this is the answer for the best of them.`
  }

  if (near.length > 0) {
    return `Not under that name. ${availabilityLabel(degree)}: the estate holds ${near.length} ${
      near.length === 1 ? 'thing' : 'things'
    } close enough to be worth a decision, named below.`
  }

  return `${availabilityLabel(degree)}. No attribute, lexicon term, consumer, delivering entity or register carries “${query}”, and nothing in the estate shares a word with it — so this is a new source, a new delivery agreement and a new feed rather than a gap to fill.`
}
