import { agreements, agreementFor, agreementInForceAsAt, scopeAsAt } from '../model/agreements'
import { attributes, attributeById } from '../model/attributes'
import type { Attribute } from '../model/types'
import { useCasesForAttribute } from '../model/requirements'
import { timelinessFor } from './timeliness'
import { periodLabel, periodIndex, recordIndex, type Period, type RecordDate } from '../model/periods'
import {
  registrationsAsAt,
  registrationsForSource,
  sourceById,
  sourceRegistrations,
  unsourcedAttributes,
  type Source,
} from '../model/sources'

/**
 * THREE ARTEFACTS DESCRIBE ONE DELIVERY, AND NOTHING READS THEM TOGETHER.
 *
 * The Data Sharing Agreement says what an entity signed up to send. The
 * authorised source list says which registers it may send it from. The
 * standard feed definition says what the feed actually carries. Three prose
 * documents, three owners, three review cycles — and so they drift, silently,
 * until a reconciliation two years later has to work out which of the three
 * was telling the truth.
 *
 * Every drift below is a comparison made at read time. None of it is recorded
 * anywhere, and that is not a technical preference: a `drifting: true` flag
 * would be a fourth hand-maintained artefact stating something derivable from
 * the other three, which is the exact failure being described. The proof that
 * it is derived rather than stored is that the same agreement drifts in one
 * period and not in another with nothing about it changing.
 *
 * The comparison is made as at a period on both sides. An agreement amended in
 * January 2025 did not drift in 2024, and a register withdrawn in May 2024 was
 * not stale in April.
 */

export type DriftKind =
  /** The agreement names it in scope; the feed definition does not carry it. */
  | 'in-agreement-not-in-feed'
  /** The feed carries it; the agreement has never named it. */
  | 'in-feed-not-in-agreement'
  /** The authorised source list still names a register whose registration was withdrawn. */
  | 'authorised-source-withdrawn'
  /** Less arrived than the agreement asks for. */
  | 'below-agreed-completeness'
  /** It arrived after the deadline the agreement sets. */
  | 'delivered-late'

/**
 * What disagrees. Three of the four are registers the estate already holds, by
 * their register ids, so a drawer can name the document a reader would have to
 * go and open. The fourth is not a document at all: it is what actually turned
 * up, which is the only side of any of these comparisons that cannot be
 * amended after the fact.
 */
export type DriftSide = 'data-sharing-agreement' | 'standard-feed-definition' | 'source-registrations' | 'what-arrived'

export interface Drift {
  entityId: string
  agreementId: string
  kind: DriftKind
  /** The two things that disagree, in the order the sentence reads. */
  between: [DriftSide, DriftSide]
  /** What disagrees with what, in one sentence. */
  what: string
  /** The attribute at issue, or null where the disagreement is not about one. */
  attributeId: string | null
  /** The source at issue, or null where the disagreement is not about one. */
  sourceId: string | null
}

function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`
}

/**
 * An authorised source that has gone stale, as opposed to one that has not
 * started yet.
 *
 * The difference is the whole of this check. A register stood up in May 2024
 * holds nothing in 2023, and reporting that as a withdrawn authorisation would
 * put four years of invented drift in front of a reader. So it is only drift
 * when the register did hold something in scope by this period and holds none
 * of it now — which is a fact about the paperwork, not about the calendar.
 */
function authorisedSourceIsStale(sourceId: string, period: Period, scope: string[]): boolean {
  const inScope = new Set(scope)
  const held = registrationsForSource(sourceId, period).filter((registration) => inScope.has(registration.attributeId))
  if (held.length > 0) return false

  return sourceRegistrations.some(
    (registration) =>
      registration.sourceId === sourceId &&
      inScope.has(registration.attributeId) &&
      recordIndex(registration.from) <= periodIndex(period),
  )
}

export function agreementDrift(entityId: string, period: Period): Drift[] {
  const agreement = agreementFor(entityId)
  if (!agreementInForceAsAt(agreement, period)) return []

  const scope = scopeAsAt(agreement, period)
  const feed = agreement.feedAttributeIds
  const drifts: Drift[] = []

  const add = (kind: DriftKind, between: [DriftSide, DriftSide], what: string, attributeId: string | null, sourceId: string | null): void => {
    drifts.push({ entityId, agreementId: agreement.id, kind, between, what, attributeId, sourceId })
  }

  for (const attributeId of scope) {
    if (feed.includes(attributeId)) continue
    add(
      'in-agreement-not-in-feed',
      ['data-sharing-agreement', 'standard-feed-definition'],
      `The agreement names ${attributeById(attributeId).name} in scope; the feed definition does not carry it.`,
      attributeId,
      null,
    )
  }

  for (const attributeId of feed) {
    if (scope.includes(attributeId)) continue
    add(
      'in-feed-not-in-agreement',
      ['standard-feed-definition', 'data-sharing-agreement'],
      `The feed carries ${attributeById(attributeId).name}; the agreement has never named it in scope.`,
      attributeId,
      null,
    )
  }

  for (const sourceId of agreement.authorisedSourceIds) {
    if (!authorisedSourceIsStale(sourceId, period, scope)) continue
    add(
      'authorised-source-withdrawn',
      ['data-sharing-agreement', 'source-registrations'],
      `The authorised source list still names ${sourceById(sourceId).name}, whose registration for everything in scope has been withdrawn.`,
      null,
      sourceId,
    )
  }

  /**
   * ONE FUNCTION, TWO READERS. Whether less arrived than the agreement asks
   * for is `timelinessFor`'s judgement, not a second comparison made here.
   * Both answers are printed on the same screen — the entities table marks a
   * delivery "below the agreed 86%", and the finding above it counts the
   * agreements that disagree with what arrived — so two expressions of one
   * comparison would be a contradiction waiting a few centimetres apart. The
   * deadline is the same comparison about the other half of the delivery, and
   * it is read from the same row.
   */
  const timeliness = timelinessFor(entityId, period)
  if (timeliness) {
    if (!timeliness.meetsStandard) {
      add(
        'below-agreed-completeness',
        ['data-sharing-agreement', 'what-arrived'],
        `The agreement asks for ${percent(timeliness.agreedCompleteness)} of what is in scope; ${percent(timeliness.completeness)} arrived in ${periodLabel(period)}.`,
        null,
        null,
      )
    }

    if (!timeliness.onTime) {
      add(
        'delivered-late',
        ['data-sharing-agreement', 'what-arrived'],
        `The agreement allows ${timeliness.deadlineDays} working days after the close; the ${periodLabel(period)} delivery arrived ${timeliness.daysLate} days late.`,
        null,
        null,
      )
    }
  }

  return drifts
}

/** Every disagreement across the six agreements, as at the period. */
export function estateDrift(period: Period): Drift[] {
  return agreements.flatMap((agreement) => agreementDrift(agreement.entityId, period))
}

/** How many of the agreements disagree with something, as at the period. Counted, never stored. */
export function driftingAgreementCount(period: Period): number {
  return new Set(estateDrift(period).map((drift) => drift.agreementId)).size
}

/**
 * WHERE DOES THIS COME FROM — ASKED AS AT A PERIOD, AND ANSWERED WITHOUT
 * DECIDING ANYTHING.
 *
 * Three answers are possible and all three are real. One register is
 * registered for it: that is the golden source. Two are, each with its own
 * claim: that is a contest, and it is reported rather than resolved, because
 * choosing between two registered sources is a decision a person takes and an
 * environment that quietly picked one would be asserting an answer the bank
 * has never agreed. None is: that is a gap, and it is the same population the
 * requirements block has been counting since plan 1.
 *
 * Where a datum is *also* held is kept separate from all three. A consolidated
 * store that is the record of nothing is still where half the estate reads it
 * from, and collapsing the two questions is how a copy comes to be treated as
 * a source.
 */
export type GoldenSourceStatus = 'registered' | 'contested' | 'none'

export interface SourceClaim {
  source: Source
  /** What this source claims to be the record for, in its own terms. */
  claim: string
  /** From when it has been registered for this attribute. */
  from: RecordDate
}

export interface GoldenSourceAnswer {
  attributeId: string
  period: Period
  status: GoldenSourceStatus
  /** The single register of record, or null when there is none or more than one. */
  source: Source | null
  /** Every authoritative candidate in force. Two or more is a contest. */
  candidates: SourceClaim[]
  /** Registered stores that are the record of nothing — where it is also held. */
  alsoHeldIn: SourceClaim[]
}

export function goldenSourceAsAt(attributeId: string, period: Period): GoldenSourceAnswer {
  const inForce = registrationsAsAt(attributeId, period).map((registration) => ({
    source: sourceById(registration.sourceId),
    claim: registration.claim,
    from: registration.from,
  }))

  const candidates = inForce.filter((held) => held.source.authoritative)
  const alsoHeldIn = inForce.filter((held) => !held.source.authoritative)

  return {
    attributeId,
    period,
    status: candidates.length === 0 ? 'none' : candidates.length === 1 ? 'registered' : 'contested',
    source: candidates.length === 1 ? candidates[0]!.source : null,
    candidates,
    alsoHeldIn,
  }
}

/** Every attribute two registers both claim, as at the period, with what each claims. */
export function contestedSources(period: Period): GoldenSourceAnswer[] {
  return attributes
    .map((attribute) => goldenSourceAsAt(attribute.id, period))
    .filter((answer) => answer.status === 'contested')
}

/**
 * The attributes no source is registered for.
 *
 * ONE FUNCTION, TWO READERS. This is `unsourcedAttributes` under the name the
 * sourcing block uses for it, and it delegates rather than recomputing. The
 * requirements block prints the count beside the orphans and the sourcing
 * block reports the same attributes as its gaps; two functions counting one
 * population is the contradiction this project has already found three times,
 * and the second one always looks harmless when it is written.
 */
export function sourcingGaps(): Attribute[] {
  return unsourcedAttributes()
}

export function sourcingGapCount(): number {
  return sourcingGaps().length
}

export interface SourceDependency {
  sourceId: string
  /** The attributes it is the registered record for, as at the period. */
  attributeIds: string[]
  attributeCount: number
  /** The consumers that ultimately depend on it, counted through those attributes. */
  consumerIds: string[]
  consumerCount: number
}

/**
 * What would break if this register stopped answering.
 *
 * Counted through the attributes, never recorded against the source. A
 * consumer depends on a register because it asked for something that register
 * is the record for — that is the only sense in which the dependency exists,
 * and it is the sense that moves when demand moves. A dependency list
 * maintained beside the source would be one more hand-kept artefact to drift
 * out of date, which is the failure the rest of this file is about.
 */
export function dependencyOnSource(sourceId: string, period: Period): SourceDependency {
  const attributeIds = registrationsForSource(sourceId, period).map((registration) => registration.attributeId)
  const consumerIds = [...new Set(attributeIds.flatMap((attributeId) => useCasesForAttribute(attributeId, period)))]

  return {
    sourceId,
    attributeIds,
    attributeCount: attributeIds.length,
    consumerIds,
    consumerCount: consumerIds.length,
  }
}
