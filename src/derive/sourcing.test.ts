import { agreementDrift, estateDrift, driftingAgreementCount } from './sourcing'
import { agreements } from '../model/agreements'
import { registerById } from '../model/registers'

const ARTEFACTS = ['data-sharing-agreement', 'standard-feed-definition', 'source-registrations']

describe('agreement drift', () => {
  test('every artefact a drift names is a register the estate actually holds', () => {
    for (const drift of estateDrift('2026-06')) {
      for (const side of drift.between) {
        if (side === 'what-arrived') continue
        expect(registerById(side).id).toBe(side)
      }
      expect(ARTEFACTS).toContain(drift.between[0])
    }
  })

  test('every drift says in a sentence what disagrees with what', () => {
    for (const drift of estateDrift('2026-06')) {
      expect(drift.what.length).toBeGreaterThan(20)
    }
  })

  /**
   * Two of the three artefacts describing one delivery, read side by side.
   * Neither document is wrong on its own terms; they were maintained by
   * different people and nobody ever read them together.
   */
  test('at least two artefacts describing the same delivery say different things', () => {
    const betweenArtefacts = estateDrift('2026-06').filter(
      (drift) => drift.between[0] !== 'what-arrived' && drift.between[1] !== 'what-arrived',
    )

    expect(betweenArtefacts.length).toBeGreaterThanOrEqual(1)
    expect(new Set(betweenArtefacts.map((drift) => drift.entityId)).size).toBeGreaterThanOrEqual(2)
  })

  test('at least two places where the agreement and what actually arrives disagree', () => {
    const againstDelivery = estateDrift('2026-06').filter((drift) => drift.between[1] === 'what-arrived')

    expect(againstDelivery.length).toBeGreaterThanOrEqual(2)
    expect(new Set(againstDelivery.map((drift) => drift.entityId)).size).toBeGreaterThanOrEqual(2)
  })

  test('an entity delivering below the standard it signed is drift against the delivery', () => {
    const drift = agreementDrift('aahg', '2026-06').find((candidate) => candidate.kind === 'below-agreed-completeness')

    expect(drift).toBeDefined()
    expect(drift!.between).toEqual(['data-sharing-agreement', 'what-arrived'])
  })

  /**
   * The one late delivery the estate carries, read as what it is: a breach of
   * a deadline written in a document. Nothing invents a second one — the
   * previous month, the same entity is inside its deadline.
   */
  test('the one late delivery is drift in its own period and not in the one before', () => {
    expect(agreementDrift('clearing', '2026-06').map((drift) => drift.kind)).toContain('delivered-late')
    expect(agreementDrift('clearing', '2026-05').map((drift) => drift.kind)).not.toContain('delivered-late')
  })

  test('an attribute the agreement names and the feed does not carry is drift', () => {
    const drift = agreementDrift('new10', '2026-06').find((candidate) => candidate.attributeId === 'collateral-value')

    expect(drift).toBeDefined()
    expect(drift!.kind).toBe('in-agreement-not-in-feed')
    expect(drift!.between).toEqual(['data-sharing-agreement', 'standard-feed-definition'])
  })

  test('an attribute the feed carries and the agreement never named is drift the other way', () => {
    const drift = agreementDrift('new10', '2026-06').find((candidate) => candidate.attributeId === 'unlikely-to-pay')

    expect(drift).toBeDefined()
    expect(drift!.kind).toBe('in-feed-not-in-agreement')
    expect(drift!.between).toEqual(['standard-feed-definition', 'data-sharing-agreement'])
  })

  /**
   * An estate where every agreement disagrees with every other document is a
   * generator, not a finding. One of the six is clean at the current period
   * and the count has to be able to say so.
   */
  test('an agreement that agrees with its own artefacts reports no artefact drift', () => {
    const artefactDrift = agreementDrift('neuflize', '2026-06').filter(
      (drift) => drift.between[1] !== 'what-arrived',
    )

    expect(artefactDrift).toHaveLength(0)
  })

  /**
   * Dated, because that is the question anybody actually asks. The amendment
   * that added the lifetime PD landed in January 2025; the feed definition
   * never followed. Before that month the two documents agreed.
   */
  test('a drift an amendment opened does not exist before the amendment', () => {
    const at = (period: string): string[] =>
      agreementDrift('ics', period)
        .filter((drift) => drift.kind === 'in-agreement-not-in-feed')
        .map((drift) => drift.attributeId ?? '')

    expect(at('2024-12')).not.toContain('pd-ifrs9-lifetime')
    expect(at('2025-01')).toContain('pd-ifrs9-lifetime')
  })

  /**
   * The third artefact. The authorised source list still names the register
   * that was retired in May 2024, and this only becomes visible when the list
   * is read against the source registrations — which is the reading nobody
   * does, because the two documents have different owners.
   */
  test('an authorised source whose registration was withdrawn is drift from the month it was withdrawn', () => {
    const withdrawn = (period: string): string[] =>
      agreementDrift('mainbank', period)
        .filter((drift) => drift.kind === 'authorised-source-withdrawn')
        .map((drift) => drift.sourceId ?? '')

    expect(withdrawn('2024-04')).toHaveLength(0)
    expect(withdrawn('2024-05')).toContain('legacy-collateral-register')
    expect(withdrawn('2026-06')).toContain('legacy-collateral-register')
  })

  test('an authorised source that was never registered yet is not reported as withdrawn', () => {
    for (const agreement of agreements) {
      const early = agreementDrift(agreement.entityId, '2022-01').filter(
        (drift) => drift.kind === 'authorised-source-withdrawn',
      )
      expect(early).toHaveLength(0)
    }
  })

  test('an agreement not yet in force drifts in no direction at all', () => {
    expect(agreementDrift('clearing', '2025-06')).toHaveLength(0)
    expect(agreementDrift('aahg', '2024-01')).toHaveLength(0)
  })

  /**
   * DRIFT IS COMPARED, NOT RECORDED.
   *
   * Nothing in the agreements model says an agreement drifts, and the proof is
   * that the same agreement drifts in one period and not in another without
   * anything about it changing. A recorded flag could not do that.
   */
  test('the same agreement drifts at one period and not at another', () => {
    const before = agreementDrift('mainbank', '2024-04').map((drift) => drift.kind)
    const after = agreementDrift('mainbank', '2024-05').map((drift) => drift.kind)

    expect(before).not.toEqual(after)
  })

  test('no agreement in the model records that it drifts', () => {
    for (const agreement of agreements) {
      expect(Object.keys(agreement).some((key) => key.toLowerCase().includes('drift'))).toBe(false)
    }
  })

  test('the number of drifting agreements is counted, and it is not all of them', () => {
    const drifting = driftingAgreementCount('2026-06')

    expect(drifting).toBe(new Set(estateDrift('2026-06').map((drift) => drift.agreementId)).size)
    expect(drifting).toBeGreaterThan(0)
    expect(drifting).toBeLessThan(agreements.length)
  })
})
