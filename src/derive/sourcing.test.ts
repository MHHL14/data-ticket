import {
  agreementDrift,
  estateDrift,
  driftingAgreementCount,
  goldenSourceAsAt,
  contestedSources,
  sourcingGaps,
  sourcingGapCount,
  dependencyOnSource,
} from './sourcing'
import { agreements, agreementFor, agreementInForceAsAt } from '../model/agreements'
import { registerById } from '../model/registers'
import { unsourcedAttributes, sources } from '../model/sources'
import { useCasesForAttribute } from '../model/requirements'
import { entities } from '../model/entities'
import { periods } from '../model/periods'
import { timelinessFor } from './timeliness'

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
   * ONE FUNCTION, TWO READERS, AND BOTH OF THEM ON ONE SCREEN.
   *
   * "Less arrived than the agreement asks for" was compared here and compared
   * again in `timelinessFor`, and the sourcing screen prints both: the table
   * marks a delivery "below the agreed 86%" from one comparison while the
   * findings above it count the agreements disagreeing with what arrived from
   * the other. Two expressions of one judgement, a few centimetres apart.
   *
   * The same holds for the deadline, which is the same comparison about the
   * other half of the delivery.
   */
  test('drift against the delivery says exactly what the timeliness row says, in every month', () => {
    for (const period of periods) {
      for (const entity of entities) {
        const row = timelinessFor(entity.id, period)
        const kinds = agreementDrift(entity.id, period).map((drift) => drift.kind)

        if (row === null || !agreementInForceAsAt(agreementFor(entity.id), period)) continue
        expect(kinds.includes('below-agreed-completeness')).toBe(!row.meetsStandard)
        expect(kinds.includes('delivered-late')).toBe(!row.onTime)
      }
    }
  })

  test('and it quotes the same two percentages the table beside it prints', () => {
    const row = timelinessFor('aahg', '2026-06')!
    const drift = agreementDrift('aahg', '2026-06').find((candidate) => candidate.kind === 'below-agreed-completeness')!

    expect(drift.what).toContain(`${Math.round(row.agreedCompleteness * 100)}%`)
    expect(drift.what).toContain(`${Math.round(row.completeness * 100)}%`)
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

describe('the golden source as at a period', () => {
  /**
   * The whole reason this answer takes a period. The collateral register was
   * replaced in May 2024, so an estate read at June 2023 has to answer with the
   * register that held it then — not with today's answer wearing a date.
   */
  test('an early period answers with the register that held it then', () => {
    const then = goldenSourceAsAt('collateral-value', '2023-06')
    const now = goldenSourceAsAt('collateral-value', '2026-06')

    expect(then.status).toBe('registered')
    expect(now.status).toBe('registered')
    expect(then.source!.id).toBe('legacy-collateral-register')
    expect(now.source!.id).toBe('collateral-valuation-register')
    expect(then.source!.id).not.toBe(now.source!.id)
  })

  /**
   * Reported, not resolved. Deciding which of two registered sources wins is a
   * decision a person takes; an environment that quietly picked one would be
   * asserting an answer the bank has never actually agreed.
   */
  test('a contested attribute reports both candidates and picks neither', () => {
    const answer = goldenSourceAsAt('default-status', '2026-06')

    expect(answer.status).toBe('contested')
    expect(answer.source).toBeNull()
    expect(answer.candidates).toHaveLength(2)
    expect(answer.candidates[0]!.claim).not.toBe(answer.candidates[1]!.claim)
    expect(new Set(answer.candidates.map((candidate) => candidate.source.id))).toEqual(
      new Set(['arrears-register', 'collections-register']),
    )
  })

  test('the same attribute was not contested before the second register was registered', () => {
    expect(goldenSourceAsAt('default-status', '2023-06').status).toBe('registered')
  })

  /**
   * Where it also sits is a different question from where it comes from, and
   * keeping them apart is the point of the block. The datamart holds days past
   * due and is the record of nothing.
   */
  test('a store that is not a register of record is reported separately from the candidates', () => {
    const answer = goldenSourceAsAt('days-past-due', '2026-06')

    expect(answer.alsoHeldIn.map((held) => held.source.id)).toContain('credit-risk-datamart')
    expect(answer.candidates.map((candidate) => candidate.source.id)).not.toContain('credit-risk-datamart')
  })

  test('an attribute nobody registered a source for answers plainly that there is none', () => {
    const answer = goldenSourceAsAt(unsourcedAttributes()[0]!.id, '2026-06')

    expect(answer.status).toBe('none')
    expect(answer.source).toBeNull()
    expect(answer.candidates).toHaveLength(0)
  })

  test('contested sources are listed for the estate, and there are at least two', () => {
    const contested = contestedSources('2026-06')

    expect(contested.length).toBeGreaterThanOrEqual(2)
    expect(contested.map((answer) => answer.attributeId)).toContain('default-status')
    for (const answer of contested) {
      expect(answer.status).toBe('contested')
    }
  })
})

describe('the gaps', () => {
  /**
   * ONE FUNCTION, TWO READERS.
   *
   * The requirements block reports the count of attributes with no source
   * behind them, and the sourcing block reports its gaps. The same number in
   * two places computed two ways is the contradiction this project has already
   * found three times, so there is one function and both read it.
   */
  test('the gaps are exactly the unsourced attributes the requirements block counts', () => {
    expect(sourcingGaps().map((attribute) => attribute.id)).toEqual(
      unsourcedAttributes().map((attribute) => attribute.id),
    )
    expect(sourcingGapCount()).toBe(unsourcedAttributes().length)
  })

  test('a gap has no registration and no golden source in any period', () => {
    for (const attribute of sourcingGaps()) {
      expect(goldenSourceAsAt(attribute.id, '2026-06').status).toBe('none')
      expect(goldenSourceAsAt(attribute.id, '2022-01').status).toBe('none')
    }
  })
})

describe('what depends on a source', () => {
  test('a source reports how many attributes it is the registered record for', () => {
    const dependency = dependencyOnSource('arrears-register', '2026-06')

    expect(dependency.attributeIds.length).toBeGreaterThan(0)
    expect(dependency.attributeIds).toContain('days-past-due')
    expect(dependency.attributeCount).toBe(dependency.attributeIds.length)
  })

  /**
   * Consumers are counted through the attributes, never stored against the
   * source. A consumer depends on a register because it asked for something
   * that register is the record for — that is the only sense in which the
   * dependency exists, and it is the sense that moves when demand does.
   */
  test('consumers are counted through the attributes', () => {
    const dependency = dependencyOnSource('arrears-register', '2026-06')
    const expected = new Set(
      dependency.attributeIds.flatMap((attributeId) => useCasesForAttribute(attributeId, '2026-06')),
    )

    expect(new Set(dependency.consumerIds)).toEqual(expected)
    expect(dependency.consumerCount).toBe(expected.size)
  })

  test('the dependency is smaller at a period when less had been asked for', () => {
    expect(dependencyOnSource('arrears-register', '2022-01').consumerCount).toBeLessThan(
      dependencyOnSource('arrears-register', '2026-06').consumerCount,
    )
  })

  test('every source can be asked, and one nobody depends on answers zero rather than throwing', () => {
    for (const source of sources) {
      const dependency = dependencyOnSource(source.id, '2026-06')
      expect(dependency.attributeCount).toBeGreaterThanOrEqual(0)
      expect(dependency.consumerCount).toBeGreaterThanOrEqual(0)
    }
  })
})
