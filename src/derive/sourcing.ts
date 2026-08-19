import {
  agreements,
  agreementFor,
  agreementInForceAsAt,
  scopeAsAt,
  standardAsAt,
} from '../model/agreements'
import { attributeById } from '../model/attributes'
import { deliveryFor } from '../model/deliveries'
import { periodLabel, periodIndex, recordIndex, type Period } from '../model/periods'
import { registrationsForSource, sourceById, sourceRegistrations } from '../model/sources'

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
  const standard = standardAsAt(agreement, period)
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

  const delivery = deliveryFor(entityId, period)
  if (delivery) {
    if (delivery.completeness < standard.completenessStandard) {
      add(
        'below-agreed-completeness',
        ['data-sharing-agreement', 'what-arrived'],
        `The agreement asks for ${percent(standard.completenessStandard)} of what is in scope; ${percent(delivery.completeness)} arrived in ${periodLabel(period)}.`,
        null,
        null,
      )
    }

    if (delivery.daysLate > 0) {
      add(
        'delivered-late',
        ['data-sharing-agreement', 'what-arrived'],
        `The agreement allows ${standard.deadlineDays} working days after the close; the ${periodLabel(period)} delivery arrived ${delivery.daysLate} days late.`,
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
