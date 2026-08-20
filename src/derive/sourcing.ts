import { agreements, agreementFor, agreementInForceAsAt, scopeAsAt } from '../model/agreements'
import { attributes, attributeById } from '../model/attributes'
import type { Attribute } from '../model/types'
import { entityById } from '../model/entities'
import { useCaseById } from '../model/useCases'
import { useCasesForAttribute } from '../model/requirements'
import { timelinessFor } from './timeliness'
import { lineageNodeId } from '../model/nodeIds'
import { DESKS, SETTLES, type Counterfactual, type Proposal } from '../model/proposals'
import { periodLabel, recordDateLabel, periodIndex, recordIndex, type Period, type RecordDate } from '../model/periods'
import {
  registrationsAsAt,
  registrationsForAttribute,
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

/* ================================================== what is proposed, and by whom */

/**
 * WHERE SHOULD THIS COME FROM — PROPOSED, WITH A HUMAN GATE ON IT.
 *
 * This file used to answer that question and stop. The comment above
 * `goldenSourceAsAt` still says the environment must not resolve a contest, and
 * that is right about *resolving*: an agent that silently picked one of two
 * registered claimants would be settling a governance question by sorting a
 * list. What it is not right about is *proposing*. The agent ladder puts
 * proposing a source on rung three precisely because a proposal asks for a
 * human gate — and a cell called **Propose the golden source** that offered
 * nothing to accept, adjust or reject was the criticism this whole environment
 * answers, surviving inside the answer to it.
 *
 * So the contradiction is still put on the table whole, and a proposal now
 * stands beside it with the one thing that separates the two claimants said out
 * loud, what it cannot know written on it, and three buttons under it. The
 * person still decides. The difference is that they are deciding rather than
 * reading.
 *
 * **Nothing here registers anything.** Rung six is empty. What an accepted
 * proposal does is put the registration on Data Sourcing's desk, which is where
 * the wait genuinely is and the longest of the three this environment records.
 */

/**
 * The candidates ordered as the estate has held them — earliest registration
 * first, and by name where two were registered in the same month.
 *
 * The ordering *is* the reasoning, so it is computed once and read by the
 * proposal, the confidence and the counterfactual together. Written out three
 * times it would be three chances for the sentence to disagree with the answer.
 */
function byRegistration(candidates: SourceClaim[]): SourceClaim[] {
  return [...candidates].sort(
    (left, right) =>
      recordIndex(left.from) - recordIndex(right.from) || left.source.name.localeCompare(right.source.name),
  )
}

/** The reports asking for it, named, so the proposal says who is standing on the answer. */
function askedForBy(attributeId: string, period: Period): string {
  const consumers = useCasesForAttribute(attributeId, period)
  return consumers.length === 0
    ? `No consumer asks for it as at ${periodLabel(period)}, so nothing downstream is waiting on the answer — which is worth saying, because it is why a datum can sit unsourced for years.`
    : `${consumers.length} ${consumers.length === 1 ? 'consumer' : 'consumers'} — ${consumers.map((useCaseId) => useCaseById(useCaseId).name).join(' · ')}.`
}

function contestCounterfactual(first: SourceClaim, other: SourceClaim, attribute: Attribute): Counterfactual {
  return {
    hinges: `${other.source.name} has been registered for ${attribute.name.toLowerCase()} since ${recordDateLabel(other.from)}; ${first.source.name} has held it since ${recordDateLabel(first.from)}.`,
    otherwise: `Had ${other.source.name} been the earlier of the two, it would have been proposed instead and this one would have been the challenger — the order the two were registered in is the whole of what separates them, and it is not evidence about where the datum is created.`,
    turnsOn: lineageNodeId('source', other.source.id),
  }
}

/**
 * WHAT THE ENVIRONMENT CANNOT KNOW ABOUT ITS OWN SOURCING PROPOSAL.
 *
 * The same shape the lexicon queue's open question has, and the same honesty:
 * the estate records where a register is *registered*, not where a fact is
 * *established*. The one thing that would settle a contest outright — which
 * system the datum is created in — is not held anywhere this can read, and an
 * agent that implied otherwise would be confidently wrong rather than uncertain.
 */
const CONTEST_QUESTION =
  'Which of the two systems the datum is actually created in. This estate records which registers are registered for it and from when; it does not record where the fact is established, and that is the one thing that would settle the contest outright rather than by precedence.'

const SEARCH_QUESTION =
  'Whether it exists anywhere in the bank at all. This can say that no register here is registered for it and that no store here holds a copy; it cannot say that no system outside this estate has it, because reading another domain’s inventory is a capability the bank does not have today.'

/**
 * The proposal on the register of record, or null where there is nothing to
 * settle.
 *
 * Null where exactly one register is registered for it, and that is not the
 * gap coming back: a datum with a settled record of origin has an answer, and
 * three buttons under it would be the environment asking for a decision nobody
 * has to take. The two states that *are* decisions — a contest, and nothing at
 * all — both propose.
 */
export function goldenSourceProposal(attributeId: string, period: Period): Proposal | null {
  const answer = goldenSourceAsAt(attributeId, period)
  const attribute = attributeById(attributeId)

  if (answer.status === 'registered') return null

  if (answer.status === 'contested') {
    const ordered = byRegistration(answer.candidates)
    const first = ordered[0]!
    const other = ordered[ordered.length - 1]!
    const sameMonth = recordIndex(first.from) === recordIndex(other.from)

    return {
      id: `golden-source:${attributeId}`,
      proposes: `Settle ${attribute.name.toLowerCase()} on ${first.source.name}, against ${other.source.name}’s claim to it.`,
      basis: [
        ...ordered.map((claim) => ({
          what: `${claim.source.name}, registered ${recordDateLabel(claim.from)}`,
          detail: claim.claim,
        })),
        {
          what: 'What each of them carries besides this',
          detail: ordered
            .map((claim) => {
              const depends = dependencyOnSource(claim.source.id, period)
              return `${claim.source.name} is the record for ${depends.attributeCount} ${depends.attributeCount === 1 ? 'datum' : 'data'} and ${depends.consumerCount} ${depends.consumerCount === 1 ? 'consumer leans' : 'consumers lean'} on it`
            })
            .join('; ')
            .concat('.'),
        },
        { what: 'Asked for by', detail: askedForBy(attributeId, period) },
      ],
      confidence: sameMonth
        ? {
            level: 'low',
            because: `Both were registered in ${recordDateLabel(first.from)} and nothing in this record separates them. What is proposed is a name in alphabetical order, which is not a reason, and it is said here rather than dressed up as one.`,
          }
        : {
            level: 'medium',
            because: `One of the two has been the record for this since ${recordDateLabel(first.from)} and the other only since ${recordDateLabel(other.from)}. Precedence is a defensible default and it is not a finding: it says which register the estate has been treating as the record, not which one the datum is created in.`,
          },
      openQuestion: CONTEST_QUESTION,
      wouldChange: contestCounterfactual(first, other, attribute),
      settles: { question: SETTLES.origin, desk: DESKS.sourcing },
      effect: { kind: 'settle-source', attributeId, sourceId: first.source.id },
      /*
        The contest's own three verbs. "Reject" over a button that means "leave
        two registers both claiming one datum" would have a visitor misreading
        their own trail — and leaving it open is a real answer, taken by people
        who would rather wait than pick wrongly.
      */
      wording: {
        accept: 'Settle it here',
        adjust: 'Settle it elsewhere',
        reject: 'Leave it contested',
        askAdjust: 'Which register should be the record instead, and on what grounds?',
        askReject: 'Why should this stay open?',
        decided: {
          accept: 'You settled it on this register',
          adjust: 'You settled it on another register',
          reject: 'You left the contest open',
        },
      },
    }
  }

  /* Nothing is registered for it, and there may be nothing holding it either. */
  const nearest = answer.alsoHeldIn[0] ?? null

  return {
    id: `golden-source:${attributeId}`,
    proposes: `Commission the sourcing of ${attribute.name.toLowerCase()}: nothing in this estate is the record for it, so there is no candidate here to choose between.`,
    basis: [
      {
        what: 'What the record holds',
        detail:
          nearest === null
            ? `No registration in force as at ${periodLabel(period)}, and no store holds a copy either. It is agreed and modelled, and nobody ever went and got it — the fifth of the seven degrees, and the expensive end of this question by an order of magnitude.`
            : `No register of record, and ${answer.alsoHeldIn.length} ${answer.alsoHeldIn.length === 1 ? 'store holds' : 'stores hold'} it without being the record of anything — ${nearest.source.name} among them. A copy is somewhere to start asking and it is not an origin.`,
      },
      { what: 'Asked for by', detail: askedForBy(attributeId, period) },
      {
        what: 'What naming a register would need',
        detail:
          'An inventory of where this datum is created — which system establishes the fact, rather than which systems keep it. This bank does not hold one in a form anything can read, so no proposal made here can name a register without inventing it.',
      },
    ],
    confidence: {
      level: 'high',
      because:
        'Not high that this is the right register — no register is named — but high that this is the act. There is nothing to choose between, so the only question left open is whether the datum is worth going and getting, and that is exactly what is being put on a desk.',
    },
    openQuestion: SEARCH_QUESTION,
    wouldChange: {
      hinges: `Nothing in this estate holds ${attribute.name.toLowerCase()} as at ${periodLabel(period)} — not as a register of record, and ${nearest === null ? 'not as a store keeping a copy of it either' : `only as a copy in ${nearest.source.name}`}. The whole of what is known about ${attribute.name} is that something asks for it.`,
      otherwise:
        nearest === null
          ? `Had even one store been holding it without being the record of anything, this would have come back as a registration to settle rather than a search to commission — a copy is somewhere to start, and starting from nothing is the expensive case.`
          : `Had nothing at all been holding it, this would have been a search with no starting point. As it stands there is at least a store to go and ask, which is the difference between weeks and months.`,
      turnsOn: lineageNodeId('attribute', attributeId),
    },
    settles: { question: SETTLES.origin, desk: DESKS.sourcing },
    effect: { kind: 'settle-source', attributeId, sourceId: null },
    wording: {
      accept: 'Raise it with Data Sourcing',
      adjust: 'Raise it on different terms',
      reject: 'Leave it unsourced',
      askAdjust: 'What is being asked for, and of whom?',
      askReject: 'Why is it not worth sourcing?',
      decided: {
        accept: 'You raised the sourcing of this',
        adjust: 'You raised it on your own terms',
        reject: 'You left it unsourced',
      },
    },
  }
}

/* ------------------------------------------ the amendment that follows from it */

/** One thing that would have to change in one of the three artefacts. */
export type AmendmentChange = 'into-scope' | 'into-feed' | 'onto-authorised-list' | 'off-authorised-list'

export interface AmendmentDraft {
  entityId: string
  attributeId: string
  /** The register the amendment would name, or null where none has been settled. */
  sourceId: string | null
  changes: { kind: AmendmentChange; what: string }[]
  /**
   * WHICH OF THE THREE ARTEFACTS WOULD HAVE TO CHANGE. DISTINCT, AND THAT IS
   * THE POINT OF IT.
   *
   * Two changes are not two artefacts: naming one register on the authorised
   * source list and taking a withdrawn one off it are two edits to one
   * document. The screen said *2 of the three artefacts would have to change*
   * over exactly that case, which is a count of the wrong thing in front of a
   * reader who can see the list underneath it.
   */
  touches: DriftSide[]
  /** Whether the agreement is in force at all as at the month the amendment would run from. */
  inForce: boolean
}

/** Which document each kind of change is a change to. */
const ARTEFACT_OF: Record<AmendmentChange, DriftSide> = {
  'into-scope': 'data-sharing-agreement',
  'into-feed': 'standard-feed-definition',
  'onto-authorised-list': 'source-registrations',
  'off-authorised-list': 'source-registrations',
}

/**
 * WHAT WOULD HAVE TO CHANGE, IN WHICH OF THE THREE DOCUMENTS.
 *
 * Read as at the month the amendment would run from, not as at today: an
 * amendment starting in January 2026 has to name what the paperwork said in
 * January 2026, and reading it at the latest close would draft a change against
 * a scope the agreement did not yet have.
 *
 * The three artefacts are compared the way `agreementDrift` compares them, and
 * for the same reason: a change made in one of the three is exactly what makes
 * the three diverge, so a proposal that touched only the agreement would be
 * creating next year's drift while settling this year's.
 */
export function amendmentFor(
  attributeId: string,
  entityId: string,
  from: Period,
  sourceId: string | null,
): AmendmentDraft {
  const agreement = agreementFor(entityId)
  const entity = entityById(entityId)
  const attribute = attributeById(attributeId)
  const changes: AmendmentDraft['changes'] = []

  if (!agreementInForceAsAt(agreement, from)) {
    return { entityId, attributeId, sourceId, changes, touches: [], inForce: false }
  }

  if (!scopeAsAt(agreement, from).includes(attributeId)) {
    changes.push({
      kind: 'into-scope',
      what: `name ${attribute.name.toLowerCase()} in scope of the delivery agreement of ${entity.name}`,
    })
  }

  if (!agreement.feedAttributeIds.includes(attributeId)) {
    changes.push({
      kind: 'into-feed',
      what: `add it to the standard feed definition, which does not carry it today`,
    })
  }

  if (sourceId !== null && !agreement.authorisedSourceIds.includes(sourceId)) {
    changes.push({
      kind: 'onto-authorised-list',
      what: `name ${sourceById(sourceId).name} on the authorised source list`,
    })
  }

  /*
    And the one nobody sees, because it is only visible when the list is read
    against the registrations: a register still authorised for a datum it was
    withdrawn from. Mainbank's list has named a retired collateral register
    since May 2024, and nothing in the agreement itself says so.
  */
  for (const authorised of agreement.authorisedSourceIds) {
    if (authorised === sourceId) continue
    const held = registrationsForAttribute(attributeId).filter(
      (registration) => registration.sourceId === authorised,
    )
    if (held.length === 0) continue
    if (held.some((registration) => registration.until === null || periodIndex(registration.until) > periodIndex(from))) {
      continue
    }
    changes.push({
      kind: 'off-authorised-list',
      what: `take ${sourceById(authorised).name} off the authorised source list, whose registration for it was withdrawn in ${periodLabel(held[0]!.until!)}`,
    })
  }

  return {
    entityId,
    attributeId,
    sourceId,
    changes,
    touches: [...new Set(changes.map((change) => ARTEFACT_OF[change.kind]))],
    inForce: true,
  }
}

function amendmentCounterfactual(draft: AmendmentDraft, period: Period): Counterfactual {
  const entity = entityById(draft.entityId)
  const attribute = attributeById(draft.attributeId)
  const first = draft.changes[0]!

  const hinges: Record<AmendmentChange, string> = {
    'into-scope': `The delivery agreement of ${entity.name} does not name ${attribute.name.toLowerCase()} in scope as at ${periodLabel(period)}.`,
    'into-feed': `${entity.name} has agreed to send ${attribute.name.toLowerCase()} and the standard feed definition does not carry it.`,
    'onto-authorised-list': `${entity.name}’s authorised source list does not name the register this datum is the record of as at ${periodLabel(period)}.`,
    'off-authorised-list': `${entity.name}’s authorised source list still names a register whose registration for ${attribute.name.toLowerCase()} was withdrawn.`,
  }

  const otherwise: Record<AmendmentChange, string> = {
    'into-scope': `Had the agreement already named it, this would have come back as an arrangement already written down rather than a contract to amend — nothing would need signing and the wait would not exist.`,
    'into-feed': `Had the feed definition carried it, the two documents would agree and there would be nothing here to write: what is being proposed is the paperwork catching up with a delivery that already runs.`,
    'onto-authorised-list': `Had the list already named it, the three artefacts would agree about ${attribute.name.toLowerCase()} and this would have been a reading rather than an amendment.`,
    'off-authorised-list': `Had the withdrawn registration been taken off the list when it was withdrawn, there would be nothing here to correct — this is the cost of three documents kept by three people, and it is invisible until they are read together.`,
  }

  return {
    hinges: hinges[first.kind],
    otherwise: otherwise[first.kind],
    turnsOn: lineageNodeId('entity', draft.entityId),
  }
}

/**
 * The amendment as something to take, or null where the artefacts already
 * provide for the datum.
 *
 * Null is a real answer and the better one: an entity whose agreement names the
 * datum, whose feed carries it and whose authorised list names the register it
 * comes from needs no amendment, and drawing three buttons under that would be
 * proposing a change to a contract that does not need changing.
 */
export function agreementAmendmentProposal(
  attributeId: string,
  entityId: string,
  period: Period,
  from: Period,
): Proposal | null {
  const answer = goldenSourceAsAt(attributeId, period)
  const settled = answer.source?.id ?? null
  const draft = amendmentFor(attributeId, entityId, from, settled)

  if (!draft.inForce || draft.changes.length === 0) return null

  const entity = entityById(entityId)
  const attribute = attributeById(attributeId)
  const kinds = new Set(draft.changes.map((change) => change.kind))
  const paperworkOnly = !kinds.has('into-scope')

  return {
    id: `agreement-amendment:${entityId}:${attributeId}`,
    proposes: `Amend the delivery agreement of ${entity.name} so that it provides for ${attribute.name.toLowerCase()} from ${periodLabel(from)}: ${draft.changes.map((change) => change.what).join('; ')}.`,
    basis: [
      {
        what: 'Where the agreement is held',
        detail: `${agreementFor(entityId).heldAs} Every change above is a change to prose, made by hand, in a document — which is why the three drift in the first place.`,
      },
      /*
        What each of the three says *today*, rather than the list of changes
        again — that list is the proposal itself, and printing it twice on one
        card told a reader nothing the line above it had not already told them.
        This is the half they cannot see anywhere else: three documents, side by
        side, which is the comparison nobody makes.
      */
      {
        what: 'What the three artefacts say today',
        detail: `The delivery agreement ${scopeAsAt(agreementFor(entityId), from).includes(attributeId) ? 'names it in scope' : 'does not name it in scope'}; the feed definition ${agreementFor(entityId).feedAttributeIds.includes(attributeId) ? 'carries it' : 'does not carry it'}; the authorised source list names ${agreementFor(entityId).authorisedSourceIds.length} ${agreementFor(entityId).authorisedSourceIds.length === 1 ? 'register' : 'registers'}${settled === null ? '' : `, ${agreementFor(entityId).authorisedSourceIds.includes(settled) ? `${sourceById(settled).name} among them` : `and ${sourceById(settled).name} is not one of them`}`}.`,
      },
      {
        what: 'The register it would name',
        detail:
          settled === null
            ? `None. ${answer.status === 'contested' ? 'Two registers claim this datum and the contest above has to be settled first' : 'No register is registered for this datum at all'}, so the amendment would go out with a blank where the source should be.`
            : `${sourceById(settled).name}, registered as the record for it as at ${periodLabel(period)}.`,
      },
      { what: 'Asked for by', detail: askedForBy(attributeId, period) },
    ],
    confidence:
      settled === null
        ? {
            level: 'low',
            because:
              'There is no register to name in it. An amendment drafted now would be sent to a supplier with the one field that matters left open, which is worse than sending nothing — the source has to be settled first.',
          }
        : paperworkOnly
          ? {
              level: 'high',
              because: `Nothing new is being asked of ${entity.name}. Every change above writes down an arrangement that is already running, so the amendment is a correction to the documents rather than a request to the supplier.`,
            }
          : {
              level: 'medium',
              because: `It brings a datum into a signed contract, so ${entity.name} has to agree to send something it has not agreed to send. That is a negotiation on their timetable, and it is the longest of the three waits this environment records.`,
            },
    openQuestion:
      'Whether the supplier can deliver it, and by when. Nothing in this estate holds a delivering entity’s own build queue, so the environment can draft the amendment and cannot say what it would cost them or which close it would first arrive for.',
    wouldChange: amendmentCounterfactual(draft, from),
    settles: { question: SETTLES.origin, desk: DESKS.sourcing },
    effect: { kind: 'amend-agreement', entityId, attributeId },
    /*
      Nothing is signed here, and the verbs say so. "Accept" over a button that
      drafts a contract amendment would read as though the contract had changed,
      which is the one impression this action must not leave.
    */
    wording: {
      accept: 'Draft the amendment',
      adjust: 'Draft it on different terms',
      reject: 'Leave the agreement as it is',
      askAdjust: 'What should the amendment say instead?',
      askReject: 'Why should the agreement stand?',
      decided: {
        accept: 'You sent this to be drafted',
        adjust: 'You sent it to be drafted on your own terms',
        reject: 'You left the agreement as it stands',
      },
    },
  }
}
