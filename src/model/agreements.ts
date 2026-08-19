import { IN_FORCE_AT_OPEN, inForceAsAt, periodIndex, recordIndex, type Period, type RecordDate } from './periods'

/**
 * What each entity agreed to deliver, from when, at what cadence, to what
 * standard, and every amendment with its date.
 *
 * THE ARGUMENT THIS FILE MAKES.
 *
 * Three artefacts describe one delivery. The agreement says what the entity
 * signed up to send. The authorised source list says which registers it is
 * allowed to send it from. The feed definition says what the feed actually
 * carries, attribute by attribute. All three live as prose documents,
 * maintained by hand, by three different people, in three different places —
 * and so they drift, quietly, until a reconciliation two years later has to
 * work out which of the three was right.
 *
 * The drift is not recorded anywhere in this file, and that is deliberate.
 * A `drifting: true` flag would be the same mistake the estate is describing:
 * a fourth hand-maintained artefact, stating a fact that ought to be derivable
 * from the other three. Drift is derived by comparison, in `derive/sourcing`,
 * and it moves with the period because the artefacts have dates and the
 * deliveries have dates.
 *
 * WHAT IS AUTHORED AND WHAT IS COUNTED. Scope, cadence, standard and
 * amendments are authored — they are contract terms, and a contract term is
 * exactly the kind of thing that is written down. Everything about whether the
 * contract is being met is counted from the deliveries.
 */

/** How often the entity delivers. Every current agreement is monthly; the delivery record shows monthly rows. */
export type DeliveryFrequency = 'monthly' | 'quarterly'

export interface AgreementAmendment {
  /** The period the amendment took effect. */
  at: Period
  /** What changed, in one sentence, in the words the amendment itself uses. */
  what: string
  /** Attributes this amendment brought into scope. */
  addsAttributeIds: string[]
  /** Attributes it took out. */
  removesAttributeIds: string[]
  /** The completeness standard it set, or null where it did not touch it. */
  completenessStandard: number | null
  /** The deadline it set, in working days after the close, or null where it did not touch it. */
  deadlineDays: number | null
}

export interface DeliveryAgreement {
  id: string
  entityId: string
  /**
   * From when the agreement holds. The marker rather than a period for the two
   * entities already delivering when this record opens: their agreements were
   * signed at some point nobody here recorded, and dating them to January 2022
   * would turn the edge of the record into a claim about the bank.
   */
  from: RecordDate
  frequency: DeliveryFrequency
  /** Working days after the close by which the delivery is due. */
  deadlineDays: number
  /** The completeness the entity signed up to. 0–1. */
  completenessStandard: number
  /** The attributes the agreement itself names in scope, before any amendment. */
  attributeIds: string[]
  amendments: AgreementAmendment[]
  /**
   * What the standard feed definition says this entity's feed carries. A
   * separate document, with no history of its own — it says what it says
   * today — which is precisely why comparing it against the agreement as at an
   * earlier period shows the paperwork running behind the feed.
   */
  feedAttributeIds: string[]
  /** Which registers the authorised source list says this entity delivers against. */
  authorisedSourceIds: string[]
  /** The document this agreement actually lives in today. */
  heldAs: string
}

const MAINBANK_SCOPE = [
  'days-past-due',
  'default-status',
  'unlikely-to-pay',
  'forbearance-status',
  'gross-carrying-amount',
  'collateral-value',
  'exposure-at-default',
  'pd-regulatory',
  'lgd-downturn',
  'ifrs9-stage',
  'obligor-rating-grade',
  'sme-indicator',
  'counterparty-sector',
  'non-performing-exposure',
  'group-structure',
  'country-of-risk',
]

const ICS_SCOPE = [
  'days-past-due',
  'default-status',
  'unlikely-to-pay',
  'forbearance-status',
  'gross-carrying-amount',
  'collateral-value',
  'pd-regulatory',
  'ifrs9-stage',
  'obligor-rating-grade',
  'sme-indicator',
  'counterparty-sector',
  'non-performing-exposure',
  'country-of-risk',
]

const NEW10_SCOPE = [
  'days-past-due',
  'default-status',
  'forbearance-status',
  'gross-carrying-amount',
  'collateral-value',
  'pd-regulatory',
  'obligor-rating-grade',
  'sme-indicator',
  'counterparty-sector',
  'country-of-risk',
]

const NEUFLIZE_SCOPE = [
  'days-past-due',
  'default-status',
  'unlikely-to-pay',
  'gross-carrying-amount',
  'collateral-value',
  'exposure-at-default',
  'pd-regulatory',
  'ifrs9-stage',
  'obligor-rating-grade',
  'counterparty-sector',
  'non-performing-exposure',
]

const AAHG_SCOPE = [
  'days-past-due',
  'default-status',
  'gross-carrying-amount',
  'collateral-value',
  'pd-regulatory',
  'obligor-rating-grade',
  'counterparty-sector',
  'country-of-risk',
]

const CLEARING_SCOPE = [
  'days-past-due',
  'default-status',
  'gross-carrying-amount',
  'obligor-rating-grade',
  'counterparty-sector',
  'country-of-risk',
]

/**
 * THE THREE PLACES THE ARTEFACTS DISAGREE, AND WHY EACH ONE IS THERE.
 *
 * Every disagreement below is authored as an ordinary difference between two
 * ordinary lists — no flag, no marker, nothing that says "this one drifts".
 * Someone reading these agreements sees six plausible contracts; the drift
 * only exists once two of the artefacts are put side by side, which is exactly
 * the position the bank is in today.
 *
 * ICS · the agreement was amended in January 2025 to add the IFRS 9 lifetime
 * PD, and the feed definition has never listed it. The term is still in the
 * approval queue, so nobody chasing the feed had anything to add it against.
 *
 * New10 · both directions at once, which is what a pair of documents nobody
 * reads together actually looks like. The agreement names collateral value in
 * scope and the feed definition does not carry it, unchanged since the
 * collateral register was replaced; and the feed carries the unlikely-to-pay
 * flag, which the agreement has never named — added by the integration team on
 * a consumer's request, with no amendment behind it.
 *
 * Neuflize drifts in neither direction, and that matters as much as the four
 * that do. An estate where every agreement disagrees with every other document
 * is not a finding, it is a generator; the question a management team asks is
 * which ones, and the answer has to be able to be "not this one".
 *
 * Mainbank · the authorised source list still names the legacy collateral
 * register, whose registration was withdrawn in May 2024, and has never been
 * updated to name the register that replaced it. This one is invisible in the
 * agreement itself: it only appears when the list is read against the source
 * registrations, and only from May 2024 onwards.
 */
export const agreements: readonly DeliveryAgreement[] = [
  {
    id: 'agreement-mainbank',
    entityId: 'mainbank',
    from: IN_FORCE_AT_OPEN,
    frequency: 'monthly',
    deadlineDays: 5,
    completenessStandard: 0.95,
    attributeIds: MAINBANK_SCOPE,
    amendments: [
      {
        at: '2022-09',
        what: 'Attribute names aligned to the rewritten lexicon terms. Nothing added, nothing removed, and every downstream mapping re-pointed by hand.',
        addsAttributeIds: [],
        removesAttributeIds: [],
        completenessStandard: null,
        deadlineDays: null,
      },
      {
        at: '2023-03',
        what: 'Default status to be delivered on the tightened unlikely-to-pay trigger list, with the return criterion made explicit.',
        addsAttributeIds: [],
        removesAttributeIds: [],
        completenessStandard: null,
        deadlineDays: null,
      },
      {
        at: '2024-05',
        what: 'Collateral values to be taken from the replacement valuation register rather than the register it retired.',
        addsAttributeIds: [],
        removesAttributeIds: [],
        completenessStandard: null,
        deadlineDays: null,
      },
    ],
    feedAttributeIds: MAINBANK_SCOPE,
    authorisedSourceIds: [
      'arrears-register',
      'lending-register',
      'general-ledger',
      'rating-store',
      'counterparty-master',
      'group-structure-register',
      'provisioning-store',
      'legacy-collateral-register',
    ],
    heldAs: 'A signed Data Sharing Agreement, held as a document in the contract archive, with three amendment letters attached to it.',
  },
  {
    id: 'agreement-ics',
    entityId: 'ics',
    from: IN_FORCE_AT_OPEN,
    frequency: 'monthly',
    deadlineDays: 6,
    completenessStandard: 0.9,
    attributeIds: ICS_SCOPE,
    amendments: [
      {
        at: '2022-09',
        what: 'Attribute names aligned to the rewritten lexicon terms, following the same migration as the other established entities.',
        addsAttributeIds: [],
        removesAttributeIds: [],
        completenessStandard: null,
        deadlineDays: null,
      },
      {
        at: '2025-01',
        what: 'The IFRS 9 lifetime PD added to scope on the model recalibration, although the term itself is still awaiting approval.',
        addsAttributeIds: ['pd-ifrs9-lifetime'],
        removesAttributeIds: [],
        completenessStandard: null,
        deadlineDays: null,
      },
    ],
    feedAttributeIds: ICS_SCOPE,
    authorisedSourceIds: [
      'arrears-register',
      'lending-register',
      'general-ledger',
      'rating-store',
      'counterparty-master',
      'provisioning-store',
      'collateral-valuation-register',
    ],
    heldAs: 'A signed Data Sharing Agreement, held as a document in the contract archive, with two amendment letters attached to it.',
  },
  {
    id: 'agreement-new10',
    entityId: 'new10',
    from: '2022-07',
    frequency: 'monthly',
    deadlineDays: 8,
    completenessStandard: 0.86,
    attributeIds: NEW10_SCOPE,
    amendments: [
      {
        at: '2023-06',
        what: 'Scope extended to the IFRS 9 stage and the non-performing flag after the first full reporting year closed.',
        addsAttributeIds: ['ifrs9-stage', 'non-performing-exposure'],
        removesAttributeIds: [],
        completenessStandard: null,
        deadlineDays: null,
      },
      {
        at: '2024-05',
        what: 'Collateral values to be taken from the replacement valuation register rather than the register it retired.',
        addsAttributeIds: [],
        removesAttributeIds: [],
        completenessStandard: null,
        deadlineDays: null,
      },
    ],
    feedAttributeIds: [
      ...NEW10_SCOPE.filter((attributeId) => attributeId !== 'collateral-value'),
      'unlikely-to-pay',
      'ifrs9-stage',
      'non-performing-exposure',
    ],
    authorisedSourceIds: [
      'arrears-register',
      'lending-register',
      'general-ledger',
      'rating-store',
      'counterparty-master',
      'provisioning-store',
      'collateral-valuation-register',
    ],
    heldAs: 'A signed Data Sharing Agreement, held as a document on the onboarding programme’s shared drive, with two amendment letters beside it.',
  },
  {
    id: 'agreement-neuflize',
    entityId: 'neuflize',
    from: '2023-01',
    frequency: 'monthly',
    deadlineDays: 10,
    completenessStandard: 0.83,
    attributeIds: NEUFLIZE_SCOPE,
    amendments: [
      {
        at: '2024-05',
        what: 'Delivery deadline moved from ten to eight working days after the close, to fit the group reporting calendar.',
        addsAttributeIds: [],
        removesAttributeIds: [],
        completenessStandard: null,
        deadlineDays: 8,
      },
    ],
    feedAttributeIds: NEUFLIZE_SCOPE,
    authorisedSourceIds: [
      'arrears-register',
      'general-ledger',
      'rating-store',
      'counterparty-master',
      'provisioning-store',
      'collateral-valuation-register',
    ],
    heldAs: 'A signed Data Sharing Agreement in two languages, held as a document in the contract archive, with one amendment letter attached.',
  },
  {
    id: 'agreement-aahg',
    entityId: 'aahg',
    from: '2025-10',
    frequency: 'monthly',
    deadlineDays: 10,
    /**
     * The group standard, signed on acquisition, by an entity that was
     * nowhere near able to meet it and knew so. That is not a modelling
     * convenience: it is what onboarding agreements look like, and the gap
     * between the number in the document and the number arriving is the whole
     * of what the sourcing block has to be able to show.
     */
    completenessStandard: 0.9,
    attributeIds: AAHG_SCOPE,
    amendments: [],
    feedAttributeIds: AAHG_SCOPE,
    authorisedSourceIds: [
      'arrears-register',
      'general-ledger',
      'rating-store',
      'counterparty-master',
      'collateral-valuation-register',
    ],
    heldAs: 'A Data Sharing Agreement signed at acquisition, held as a document in the integration programme’s file, with no amendments yet.',
  },
  {
    id: 'agreement-clearing',
    entityId: 'clearing',
    from: '2026-01',
    frequency: 'monthly',
    deadlineDays: 10,
    completenessStandard: 0.85,
    attributeIds: CLEARING_SCOPE,
    amendments: [],
    feedAttributeIds: CLEARING_SCOPE,
    authorisedSourceIds: ['arrears-register', 'general-ledger', 'rating-store', 'counterparty-master'],
    heldAs: 'A Data Sharing Agreement signed at onboarding, held as a document in the integration programme’s file, with no amendments yet.',
  },
]

export function agreementFor(entityId: string): DeliveryAgreement {
  const agreement = agreements.find((candidate) => candidate.entityId === entityId)
  if (!agreement) throw new Error(`No delivery agreement for entity: ${entityId}`)
  return agreement
}

/** The same lookup for callers handed an id from a URL, which needs a null it can render around. */
export function findAgreement(id: string): DeliveryAgreement | null {
  return agreements.find((candidate) => candidate.id === id) ?? null
}

export function agreementInForceAsAt(agreement: DeliveryAgreement, period: Period): boolean {
  return inForceAsAt(agreement.from, period)
}

export function amendmentsAsAt(agreement: DeliveryAgreement, period: Period): AgreementAmendment[] {
  return agreement.amendments.filter((amendment) => periodIndex(amendment.at) <= periodIndex(period))
}

/**
 * What the agreement named in scope as at the period — the base list plus
 * every amendment that had taken effect by then, and no later one.
 *
 * An agreement read as at 2024 that answered with its 2026 scope would make
 * every drift comparison a comparison against today, which is the one thing a
 * dated artefact is for.
 */
export function scopeAsAt(agreement: DeliveryAgreement, period: Period): string[] {
  const scope = new Set(agreement.attributeIds)

  for (const amendment of amendmentsAsAt(agreement, period)) {
    for (const attributeId of amendment.addsAttributeIds) scope.add(attributeId)
    for (const attributeId of amendment.removesAttributeIds) scope.delete(attributeId)
  }

  return [...scope]
}

export interface AgreedStandard {
  completenessStandard: number
  deadlineDays: number
}

/** The standard in force as at the period, after every amendment that touched it. */
export function standardAsAt(agreement: DeliveryAgreement, period: Period): AgreedStandard {
  let completenessStandard = agreement.completenessStandard
  let deadlineDays = agreement.deadlineDays

  for (const amendment of amendmentsAsAt(agreement, period)) {
    if (amendment.completenessStandard !== null) completenessStandard = amendment.completenessStandard
    if (amendment.deadlineDays !== null) deadlineDays = amendment.deadlineDays
  }

  return { completenessStandard, deadlineDays }
}

/** How many months the agreement has been in force as at the period. Zero before it starts. */
export function monthsInForce(agreement: DeliveryAgreement, period: Period): number {
  const start = recordIndex(agreement.from)
  const now = periodIndex(period)
  return now < start ? 0 : now - start + 1
}
