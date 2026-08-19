import type { Period, RecordDate } from './periods'

/** The four blocks of the ecosystem. */
export type BlockId = 'requirements' | 'sourcing' | 'integration' | 'quality'

/** The four triggers. */
export type TriggerId = 'explore' | 'change' | 'run' | 'prove'

/** How sure the model is that a figure is real. */
export type Provenance = 'established' | 'derived' | 'assumed'

/** Where a term stands in the lexicon. */
export type TermStatus = 'in-lexicon' | 'needs-derivation' | 'new-term'

/** The seven-degree availability answer. */
export type AvailabilityDegree =
  | 'have-it'
  | 'have-it-partially'
  | 'have-it-differently'
  | 'have-it-elsewhere'
  | 'concept-without-data'
  | 'data-without-concept'
  | 'have-nothing'

export type DomainId = 'credits' | 'consumer' | 'markets' | 'accounting'

export interface DeliveringEntity {
  id: string
  name: string
  /** The period from which this entity delivers at all. Before it, nothing. */
  onboardedAt: Period
  /** How complete a delivery is, once the entity is live. 0–1. */
  targetCoverage: number
}

export interface TermVersion {
  /**
   * The period from which this wording holds, or IN_FORCE_AT_OPEN when it
   * already held before the record began.
   */
  from: RecordDate
  definition: string
  /** Why it changed. Empty for the first version. */
  reason: string
}

export interface Term {
  id: string
  name: string
  status: TermStatus
  /** The regulation, policy or contract the definition rests on. */
  basis: string
  versions: TermVersion[]
  /**
   * When the term entered the lexicon; null while it is still awaiting
   * approval, and IN_FORCE_AT_OPEN for the vocabulary the bank already had
   * when this record opened.
   */
  approvedAt: RecordDate | null
  /** When approval was requested, or IN_FORCE_AT_OPEN if before the record. */
  requestedAt: RecordDate
}

export interface Attribute {
  id: string
  name: string
  domain: DomainId
  termId: string
  /** Derived attributes are computed from others rather than delivered. */
  derived: boolean
  /** Critical data element — drives the control regime. */
  cde: boolean
  /** Present in the store but carrying no lexicon term: the orphan case. */
  orphan: boolean
  /**
   * Whether a source has been registered and the attribute arrives in the
   * feed. False for a concept that is modelled and agreed with nothing behind
   * it — the mirror image of the orphan, and the whole of the fifth
   * availability degree.
   */
  sourced: boolean
}

export type UseCaseKind =
  | 'statistical'
  | 'supervisory'
  | 'capital'
  | 'investor'
  | 'accounting'
  | 'model'
  | 'model-governance'
  | 'internal'
  | 'scenario'

export interface UseCase {
  id: string
  name: string
  kind: UseCaseKind
  cadence: string
  granularity: string
  requirementCount: number
  provenance: Provenance
  /** True for the consumer the visitor created in this session. */
  userCreated?: boolean
}

export interface Requirement {
  id: string
  useCaseId: string
  attributeId: string
  /** The period the request entered. */
  raisedAt: Period
}

/** A consumer asking for a term on its own terms. Two differing variants on one term is a conflict. */
export interface DefinitionVariant {
  termId: string
  useCaseId: string
  definition: string
  /** What differs from the lexicon definition. Empty when it matches. */
  deviation: string
  /**
   * The period from which this reading has been applied. A deviation without
   * a date can only ever be reported as always having been true, which makes
   * "since when have these two disagreed" — the question a management team
   * actually asks — unanswerable.
   */
  since: Period
}

export interface Delivery {
  entityId: string
  period: Period
  /** Fraction of the expected attributes that arrived. 0–1. */
  completeness: number
  /** Days late; zero when on time. */
  daysLate: number
}
