import type { Attribute, DomainId } from './types'
import type { BandId } from './bands'
import { IN_FORCE_AT_OPEN, inForceAsAt, periodIndex, recordIndex, type Period, type RecordDate } from './periods'
import { attributes } from './attributes'
import { chance, createRng, pick } from './rng'

/**
 * A source is a **register of record**: the place a datum genuinely
 * originates, as opposed to one of the dozen places it is also stored. The
 * distinction is the entire point of the block. Nearly every attribute in this
 * estate can be read from four or five systems; exactly one of them is where
 * the fact was established, and when two systems disagree that is the only
 * question worth asking.
 *
 * WHY THE RELATION REPLACED A BOOLEAN.
 *
 * `attribute.sourced` used to be a flag drawn onto the attribute, which could
 * say that something arrives and nothing else: not from where, not since when,
 * not on whose authority, and — the expensive one — not that two registers
 * both claim it. A boolean cannot be contested. So the flag is gone and the
 * relation is here, and `isSourced` is now counted from it rather than read
 * off a field.
 *
 * That replacement had one hard condition: the estate may not move. The
 * requirements block has been reporting the count of unsourced attributes for
 * two plans, and if registering sources properly changed that number, then one
 * of the two figures was wrong and nothing on screen would have said so. The
 * gap draw below is therefore the same draw, from the same seed, in the same
 * order — see GAP_RATE — and `sources.test.ts` pins the nine attributes it
 * leaves behind by name.
 *
 * AUTHORITY IS DATED, NOT ASSERTED.
 *
 * A source carries whether it is registered as authoritative; a registration
 * carries the window in which that authority applied to a given attribute.
 * Both are needed, and collapsing them was tempting until the May 2024 scar
 * made it impossible: the collateral register was replaced that month, so the
 * golden source for collateral value at June 2023 is a register that no longer
 * holds it. An environment that answered "where does this come from" with
 * today's answer for every period would have quietly made its own period
 * switch decorative.
 */

export interface Source {
  id: string
  /**
   * The functional name. Where a source carries a recognisable internal
   * application name it is written as "functional name (system name)" — never
   * the system name alone, and never a system identifier.
   */
  name: string
  domain: DomainId
  /** What it is the register of record for. One plain sentence. */
  recordFor: string
  /** The band of the existing architecture drawing it sits on. */
  bandId: BandId
  /**
   * Whether it is registered as an authoritative source at all. False means a
   * store the data can also be read from — useful, widely used, and not the
   * record of anything.
   */
  authoritative: boolean
  /** From when it has been registered, or the marker for the ones that predate this record. */
  registeredAt: RecordDate
  /**
   * The period it was retired in, or null while it is still standing.
   *
   * A register has a life, and a retired one is not simply a register with no
   * registrations left. Without this the generator would happily make the
   * retired collateral register the record for a dozen attributes it has not
   * held since May 2024 — a decommissioned system quietly reappearing as the
   * golden source for half a domain, which is the kind of thing an estate
   * discovers eighteen months later.
   */
  retiredAt: Period | null
}

export interface SourceRegistration {
  attributeId: string
  sourceId: string
  /** From when this source has been registered for this attribute. */
  from: RecordDate
  /** The period the registration was withdrawn in, or null while it still holds. */
  until: Period | null
  /** What this source claims to be the record for, in its own terms. */
  claim: string
}

/**
 * Fourteen registers of record across the four domains. Two pairs of them are
 * the argument: an arrears register and a collections register that both
 * report a default flag on a different trigger, and a collateral register that
 * replaced another in May 2024 without the paperwork following it.
 */
export const sources: readonly Source[] = [
  // ── Credits ──────────────────────────────────────────────────────────────
  {
    id: 'arrears-register',
    name: 'the arrears and past-due register',
    domain: 'credits',
    recordFor: 'What is overdue on an exposure, from which due date, and how much of it.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: IN_FORCE_AT_OPEN,
    retiredAt: null,
  },
  {
    id: 'collections-register',
    name: 'the collections and recovery register',
    domain: 'credits',
    recordFor: 'Every file accepted into collections or recovery, from when, and what has been recovered on it.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: '2024-05',
    retiredAt: null,
  },
  {
    id: 'lending-register',
    name: 'the lending and facility register',
    domain: 'credits',
    recordFor: 'The terms of every credit facility the bank has granted, and every concession made on one.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: IN_FORCE_AT_OPEN,
    retiredAt: null,
  },
  {
    id: 'collateral-valuation-register',
    name: 'the collateral valuation register',
    domain: 'credits',
    recordFor: 'The appraised value of pledged collateral, by whom it was appraised and on what date.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: '2024-05',
    retiredAt: null,
  },
  {
    id: 'legacy-collateral-register',
    name: 'the legacy collateral register',
    domain: 'credits',
    recordFor: 'Collateral values as they were held before the valuation register replaced this one in May 2024.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: IN_FORCE_AT_OPEN,
    /**
     * Retired, and still named in one entity's authorised source list two
     * years later. That is not an oversight in the model — it is the finding,
     * and it only becomes visible when the list is read against these
     * registrations, which is the reading nobody does.
     */
    retiredAt: '2024-05',
  },
  {
    id: 'rating-store',
    name: 'the obligor rating store',
    domain: 'credits',
    recordFor: 'The grade the approved rating model assigned to an obligor, on which date and from which model version.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: IN_FORCE_AT_OPEN,
    retiredAt: null,
  },

  // ── Consumer ─────────────────────────────────────────────────────────────
  {
    id: 'counterparty-master',
    name: 'the counterparty master',
    domain: 'consumer',
    recordFor: 'Who a counterparty is: its legal identity, its sector, its size and the country it operates from.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: IN_FORCE_AT_OPEN,
    retiredAt: null,
  },
  {
    id: 'group-structure-register',
    name: 'the group structure register',
    domain: 'consumer',
    recordFor: 'Which counterparties belong to one group of connected clients, and by which control or dependence link.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: IN_FORCE_AT_OPEN,
    retiredAt: null,
  },
  {
    id: 'onboarding-record',
    name: 'the customer onboarding record',
    domain: 'consumer',
    recordFor: 'What was established about a customer when it was taken on, and what has been re-established since.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: IN_FORCE_AT_OPEN,
    retiredAt: null,
  },

  // ── Markets ──────────────────────────────────────────────────────────────
  {
    id: 'instrument-master',
    name: 'the instrument master',
    domain: 'markets',
    recordFor: 'The contractual terms of every instrument the bank holds, issues or has pledged against.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: IN_FORCE_AT_OPEN,
    retiredAt: null,
  },
  {
    id: 'market-data-store',
    name: 'the market data store',
    domain: 'markets',
    recordFor: 'The prices, rates and curves that held at each close, kept as they stood on that date.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: IN_FORCE_AT_OPEN,
    retiredAt: null,
  },

  // ── Accounting ───────────────────────────────────────────────────────────
  {
    id: 'general-ledger',
    name: 'the general ledger',
    domain: 'accounting',
    recordFor: 'The booked position of every account at each close, after the close has been signed off.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: IN_FORCE_AT_OPEN,
    retiredAt: null,
  },
  {
    id: 'payments-register',
    name: 'the payments register',
    domain: 'accounting',
    recordFor: 'Every payment in or out, when it settled and against which obligation it was applied.',
    bandId: 'upstream',
    authoritative: true,
    registeredAt: IN_FORCE_AT_OPEN,
    retiredAt: null,
  },
  {
    /**
     * A model output store is a register of record like any other — the model
     * result is established here and nowhere else — but it sits in the
     * creation band rather than upstream, which is exactly why "where does
     * this originate" and "which system holds a copy" are different questions.
     */
    id: 'provisioning-store',
    name: 'the impairment and provisioning store',
    domain: 'accounting',
    recordFor: 'What the impairment and capital models produced for each exposure at each close, and under which model version.',
    bandId: 'creation',
    authoritative: true,
    registeredAt: IN_FORCE_AT_OPEN,
    retiredAt: null,
  },

  /**
   * Not a register of record, and in the list precisely for that reason. Half
   * the estate can be read from the credit risk datamart, and reading it there
   * is often the fastest thing to do — which is how a copy ends up being
   * treated as a source, and how two reports come to disagree without either
   * of them being wrong about where they got the number.
   */
  {
    id: 'credit-risk-datamart',
    name: 'the credit risk datamart',
    domain: 'credits',
    recordFor: 'A consolidated copy of credit data for analysis. It is the record of nothing: everything in it originated elsewhere.',
    bandId: 'creation',
    authoritative: false,
    registeredAt: IN_FORCE_AT_OPEN,
    retiredAt: null,
  },
]

export function sourceById(id: string): Source {
  const source = sources.find((candidate) => candidate.id === id)
  if (!source) throw new Error(`Unknown source: ${id}`)
  return source
}

/** The same lookup for callers handed an id from a URL, which needs a null it can render around. */
export function findSource(id: string): Source | null {
  return sources.find((candidate) => candidate.id === id) ?? null
}

/**
 * THE HAND-AUTHORED REGISTRATIONS.
 *
 * The spine — what every consumer asks for — is registered by hand, because
 * this is where the estate's claims about sourcing actually live: the two
 * registers that contradict each other, and the one that was replaced.
 *
 * Two attributes are contested, and by the same pair of registers, which is
 * the truthful shape: it is not that the estate is riddled with disagreement,
 * it is that one register was stood up in May 2024 next to another that had
 * been there all along, and the two count the same two things from different
 * events. Days past due is counted from the missed instalment or from the
 * transfer to recovery; default begins at the threshold or at acceptance into
 * recovery. Neither register is wrong. Nobody ever decided which one answers.
 */
const HAND_AUTHORED: SourceRegistration[] = [
  {
    attributeId: 'days-past-due',
    sourceId: 'arrears-register',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'Counted from the due date of the oldest unpaid material obligation, on the contractual payment schedule.',
  },
  {
    attributeId: 'days-past-due',
    sourceId: 'collections-register',
    from: '2024-05',
    until: null,
    claim: 'Counted from the date the file was accepted into recovery, which is the clock the collections team works to.',
  },
  {
    attributeId: 'default-status',
    sourceId: 'arrears-register',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'In default once the past-due threshold is breached, or once the file carries an unlikely-to-pay trigger.',
  },
  {
    attributeId: 'default-status',
    sourceId: 'collections-register',
    from: '2024-05',
    until: null,
    claim: 'In default from the moment the file is accepted into recovery, whatever the days-past-due count reads.',
  },
  {
    attributeId: 'unlikely-to-pay',
    sourceId: 'arrears-register',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'The unlikely-to-pay triggers raised against an exposure, and the date each one was raised.',
  },
  {
    attributeId: 'forbearance-status',
    sourceId: 'lending-register',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'Every concession granted on a facility to a counterparty in financial difficulty, with its date.',
  },
  {
    attributeId: 'gross-carrying-amount',
    sourceId: 'general-ledger',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'The booked amortised cost of the exposure at the close, before any loss allowance is deducted.',
  },
  {
    attributeId: 'collateral-value',
    sourceId: 'legacy-collateral-register',
    from: IN_FORCE_AT_OPEN,
    until: '2024-05',
    claim: 'The last appraised value held against the pledge, as recorded by the branch that took the security.',
  },
  {
    attributeId: 'collateral-value',
    sourceId: 'collateral-valuation-register',
    from: '2024-05',
    until: null,
    claim: 'The appraised value recorded by an accredited valuer, with the appraisal date and the indexation applied.',
  },
  {
    attributeId: 'exposure-at-default',
    sourceId: 'provisioning-store',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'The exposure value the capital models produced at the close, drawn plus converted undrawn.',
  },
  {
    attributeId: 'pd-regulatory',
    sourceId: 'rating-store',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'The long-run default rate calibrated to the grade the approved model assigned.',
  },
  {
    attributeId: 'pd-ifrs9-lifetime',
    sourceId: 'provisioning-store',
    from: '2025-01',
    until: null,
    claim: 'The point-in-time lifetime default probability the impairment models produced, per scenario.',
  },
  {
    attributeId: 'lgd-downturn',
    sourceId: 'provisioning-store',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'The loss given default the capital models produced, calibrated to the downturn period.',
  },
  {
    attributeId: 'ifrs9-stage',
    sourceId: 'provisioning-store',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'The stage the impairment engine assigned at the close, and the trigger that moved it there.',
  },
  {
    attributeId: 'obligor-rating-grade',
    sourceId: 'rating-store',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'The grade the approved obligor rating model assigned, with the date and the model version.',
  },
  {
    attributeId: 'sme-indicator',
    sourceId: 'counterparty-master',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'Turnover, balance sheet total and headcount as held against the counterparty, assessed at group level.',
  },
  {
    attributeId: 'counterparty-sector',
    sourceId: 'counterparty-master',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'The economic activity classification held against the counterparty, and when it was last reviewed.',
  },
  {
    attributeId: 'non-performing-exposure',
    sourceId: 'arrears-register',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'Whether the exposure meets the default or impairment criteria, and whether the cure period has elapsed.',
  },
  {
    attributeId: 'group-structure',
    sourceId: 'group-structure-register',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'The control and dependence links between counterparties, and the date each link was established.',
  },
  {
    attributeId: 'country-of-risk',
    sourceId: 'counterparty-master',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'The country held against the counterparty as the one whose conditions primarily drive repayment.',
  },

  /**
   * The copy that is treated as a source. Both of these also arrive from the
   * registers above; the datamart is not authoritative and so does not make
   * either attribute contested. It is here because a source drawer that showed
   * only registers of record would not show the thing people actually do.
   */
  {
    attributeId: 'days-past-due',
    sourceId: 'credit-risk-datamart',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'A consolidated copy of the arrears position, refreshed nightly. Widely read, and the record of nothing.',
  },
  {
    attributeId: 'obligor-rating-grade',
    sourceId: 'credit-risk-datamart',
    from: IN_FORCE_AT_OPEN,
    until: null,
    claim: 'A consolidated copy of the grade as at the last refresh, which is not always the grade in force.',
  },
]

/**
 * THE GAP RATE, AND WHY IT IS DRAWN EXACTLY THE WAY IT USED TO BE.
 *
 * Roughly one attribute in fourteen has no registered source at all: modelled,
 * agreed, and nobody ever went and got it. That draw is not new — it is the
 * one `attributes.ts` used to make onto `attribute.sourced`, moved here whole.
 * Same seed, same rate, and the same iteration order over the same attributes,
 * because the requirements block has been reporting the resulting count since
 * plan 1 and a relation that changed it would have put two different figures
 * behind one sentence.
 *
 * Only the generated tail draws. The spine is registered by hand above — an
 * estate whose most-requested attribute had no source would have noticed —
 * and the orphans are all sourced by definition: shadow data is dangerous
 * because it arrives, not because it is missing.
 */
const GAP_RATE = 0.07

function build(): SourceRegistration[] {
  const gapRng = createRng('attribute-sourcing')
  /**
   * Which register a tail attribute is registered against draws from its own
   * generator. Sharing the gap generator would make the choice of source shift
   * every later gap draw, and the nine attributes with no source would change
   * the moment anybody added a register — which is the whole thing this file
   * is not allowed to do.
   */
  const assignRng = createRng('source-assignment')

  const handAuthoredIds = new Set(HAND_AUTHORED.map((registration) => registration.attributeId))
  /**
   * The pool a generated registration may land in: registers of record that
   * were already in place when this record opened and are still standing. The
   * two registered in May 2024 and the register they replaced are deliberately
   * outside it — those three carry dated, hand-authored claims, and letting the
   * generator drop a hundred attributes into them would bury the one movement
   * the estate is trying to show. The retired one would be worse than buried:
   * a decommissioned register reported as the golden source for a dozen
   * attributes it has not held since May 2024.
   */
  const assignable = sources.filter(
    (source) => source.authoritative && source.registeredAt === IN_FORCE_AT_OPEN && source.retiredAt === null,
  )

  const result: SourceRegistration[] = [...HAND_AUTHORED]

  for (const attribute of attributes) {
    if (handAuthoredIds.has(attribute.id)) continue

    // Orphans arrive; they simply arrive with no term against them. No draw
    // here, so the gap sequence below stays exactly the sequence it was.
    if (!attribute.orphan && chance(gapRng, GAP_RATE)) continue

    const candidates = assignable.filter((source) => source.domain === attribute.domain)
    const source = pick(assignRng, candidates.length > 0 ? candidates : assignable)

    result.push({
      attributeId: attribute.id,
      sourceId: source.id,
      from: IN_FORCE_AT_OPEN,
      until: null,
      claim: attribute.orphan
        ? `Arrives from ${source.name} through the standard feed. No lexicon term names it, so nothing records what it is the record of.`
        : `${source.name.charAt(0).toUpperCase()}${source.name.slice(1)} is the registered record for ${attribute.name.toLowerCase()}, delivered through the standard feed.`,
    })
  }

  return result
}

export const sourceRegistrations: readonly SourceRegistration[] = build()

const REGISTRATIONS_BY_ATTRIBUTE: ReadonlyMap<string, SourceRegistration[]> = (() => {
  const byAttribute = new Map<string, SourceRegistration[]>()
  for (const registration of sourceRegistrations) {
    const existing = byAttribute.get(registration.attributeId)
    if (existing) existing.push(registration)
    else byAttribute.set(registration.attributeId, [registration])
  }
  return byAttribute
})()

/** Every registration ever made for the attribute, in force or withdrawn. */
export function registrationsForAttribute(attributeId: string): SourceRegistration[] {
  return REGISTRATIONS_BY_ATTRIBUTE.get(attributeId) ?? []
}

/**
 * The registrations in force as at the period — the only honest way to answer
 * "where does this come from", because for one attribute in this estate the
 * answer in June 2023 is a register that had been replaced by June 2026.
 */
export function registrationsAsAt(attributeId: string, period: Period): SourceRegistration[] {
  return registrationsForAttribute(attributeId).filter(
    (registration) =>
      inForceAsAt(registration.from, period) && (registration.until === null || periodIndex(registration.until) > periodIndex(period)),
  )
}

/** Every registration in force against the source as at the period. */
export function registrationsForSource(sourceId: string, period: Period): SourceRegistration[] {
  return sourceRegistrations.filter(
    (registration) =>
      registration.sourceId === sourceId &&
      inForceAsAt(registration.from, period) &&
      (registration.until === null || periodIndex(registration.until) > periodIndex(period)),
  )
}

/**
 * Two registers of record, both registered as authoritative, both in force,
 * each claiming the same attribute. The model reports the contest; it does not
 * resolve it, because resolving it is a decision a person has to take and the
 * environment inventing an answer would be the one thing worse than the
 * disagreement.
 */
export function contestedAttributeIds(period: Period): string[] {
  const contested: string[] = []

  for (const attributeId of REGISTRATIONS_BY_ATTRIBUTE.keys()) {
    const authoritative = registrationsAsAt(attributeId, period).filter(
      (registration) => sourceById(registration.sourceId).authoritative,
    )
    if (authoritative.length > 1) contested.push(attributeId)
  }

  return contested
}

/**
 * Whether any source is registered for the attribute at all — the derived
 * replacement for the boolean that used to sit on the attribute itself.
 *
 * Deliberately not period-aware. "Has anybody ever registered a source for
 * this" and "which register held it in June 2023" are different questions, and
 * coverage asks the first: an attribute whose source was replaced mid-record
 * did not stop arriving during the handover.
 */
export function isSourced(attributeId: string): boolean {
  return registrationsForAttribute(attributeId).length > 0
}

/**
 * Modelled, agreed, and nobody ever registered a source for it — the fifth
 * availability degree, and the one figure this file is not allowed to move.
 *
 * One function, two readers: the requirements block prints this count beside
 * the orphans, and the sourcing block reports the same attributes as its gaps.
 * Two functions counting it would be the contradiction this project has
 * already found three times.
 */
export function unsourcedAttributes(): Attribute[] {
  return attributes.filter((attribute) => !isSourced(attribute.id))
}

/**
 * Whether the source itself stood as at the period. A register stood up in May
 * 2024 has no business appearing on a list drawn as at 2023, and one retired
 * in May 2024 has no business appearing on a list drawn as at today.
 */
export function sourceInForceAsAt(source: Source, period: Period): boolean {
  if (recordIndex(source.registeredAt) > periodIndex(period)) return false
  return source.retiredAt === null || periodIndex(source.retiredAt) > periodIndex(period)
}

/** The registers of record standing as at the period — what a sources list should show. */
export function sourcesAsAt(period: Period): Source[] {
  return sources.filter((source) => sourceInForceAsAt(source, period))
}
