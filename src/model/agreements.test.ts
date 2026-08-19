import {
  agreements,
  agreementFor,
  findAgreement,
  agreementInForceAsAt,
  scopeAsAt,
  standardAsAt,
  amendmentsAsAt,
} from './agreements'
import { entities, entityById } from './entities'
import { findAttribute } from './attributes'
import { findSource } from './sources'
import { deliveryFor } from './deliveries'
import { periods, periodIndex, recordIndex, IN_FORCE_AT_OPEN } from './periods'

describe('delivery agreements', () => {
  test('every delivering entity has exactly one agreement', () => {
    for (const entity of entities) {
      expect(agreementFor(entity.id).entityId).toBe(entity.id)
    }
    expect(agreements).toHaveLength(entities.length)
  })

  test('every agreement id is unique and resolves', () => {
    expect(new Set(agreements.map((agreement) => agreement.id)).size).toBe(agreements.length)
    for (const agreement of agreements) {
      expect(findAgreement(agreement.id)).not.toBeNull()
    }
  })

  /**
   * You cannot agree a delivery with an entity that is not yet delivering.
   * The two entities already delivering when the record opens carry the
   * marker rather than a period, because their agreements were signed at some
   * point nobody here recorded — dating them to January 2022 would make the
   * edge of the record into a claim about the bank.
   */
  test('an agreement never predates its entity onboarding', () => {
    for (const agreement of agreements) {
      const entity = entityById(agreement.entityId)
      expect(recordIndex(agreement.from)).toBeGreaterThanOrEqual(recordIndex(entity.onboardedAt))
    }
  })

  test('the agreements of the two entities delivering at the open predate the record', () => {
    expect(agreementFor('mainbank').from).toBe(IN_FORCE_AT_OPEN)
    expect(agreementFor('ics').from).toBe(IN_FORCE_AT_OPEN)
  })

  test('amendments are chronological and none predates its agreement', () => {
    for (const agreement of agreements) {
      let previous = recordIndex(agreement.from)
      for (const amendment of agreement.amendments) {
        expect(periodIndex(amendment.at)).toBeGreaterThan(previous)
        previous = periodIndex(amendment.at)
      }
    }
  })

  test('every amendment lands inside the record and says what changed', () => {
    for (const agreement of agreements) {
      for (const amendment of agreement.amendments) {
        expect(periods).toContain(amendment.at)
        expect(amendment.what.length).toBeGreaterThan(20)
      }
    }
  })

  test('every attribute an agreement or a feed names is a real attribute', () => {
    for (const agreement of agreements) {
      for (const attributeId of [...agreement.attributeIds, ...agreement.feedAttributeIds]) {
        expect(findAttribute(attributeId)).not.toBeNull()
      }
      for (const amendment of agreement.amendments) {
        for (const attributeId of [...amendment.addsAttributeIds, ...amendment.removesAttributeIds]) {
          expect(findAttribute(attributeId)).not.toBeNull()
        }
      }
    }
  })

  test('every source the authorised list names is a real source', () => {
    for (const agreement of agreements) {
      expect(agreement.authorisedSourceIds.length).toBeGreaterThan(0)
      for (const sourceId of agreement.authorisedSourceIds) {
        expect(findSource(sourceId)).not.toBeNull()
      }
    }
  })

  /**
   * The cadence an agreement claims has to be one the delivery record can
   * show. A quarterly agreement above twelve monthly deliveries a year would
   * be a contradiction inside the model rather than a finding about the bank.
   */
  test('no agreement claims a cadence the delivery record cannot show', () => {
    for (const agreement of agreements) {
      expect(agreement.frequency).toBe('monthly')
      expect(deliveryFor(agreement.entityId, '2026-06')).not.toBeNull()
    }
  })

  test('every agreement names the prose document it actually lives in', () => {
    for (const agreement of agreements) {
      expect(agreement.heldAs.length).toBeGreaterThan(20)
    }
  })
})

describe('an agreement as at a period', () => {
  test('an agreement is not in force before its entity onboarded', () => {
    expect(agreementInForceAsAt(agreementFor('clearing'), '2025-06')).toBe(false)
    expect(agreementInForceAsAt(agreementFor('clearing'), '2026-01')).toBe(true)
  })

  test('an attribute an amendment added is out of scope before that amendment', () => {
    const agreement = agreementFor('ics')
    const amendment = agreement.amendments.find((candidate) => candidate.addsAttributeIds.length > 0)!
    const added = amendment.addsAttributeIds[0]!

    expect(scopeAsAt(agreement, '2024-12')).not.toContain(added)
    expect(scopeAsAt(agreement, amendment.at)).toContain(added)
    expect(scopeAsAt(agreement, '2026-06')).toContain(added)
  })

  test('scope never holds the same attribute twice', () => {
    for (const agreement of agreements) {
      const scope = scopeAsAt(agreement, '2026-06')
      expect(new Set(scope).size).toBe(scope.length)
    }
  })

  test('the standard an amendment tightened is the old one before it', () => {
    const agreement = agreementFor('neuflize')
    const amendment = agreement.amendments.find((candidate) => candidate.deadlineDays !== null)!

    expect(standardAsAt(agreement, '2023-06').deadlineDays).toBe(agreement.deadlineDays)
    expect(standardAsAt(agreement, amendment.at).deadlineDays).toBe(amendment.deadlineDays)
    expect(standardAsAt(agreement, amendment.at).deadlineDays).toBeLessThan(agreement.deadlineDays)
  })

  test('amendments as at a period exclude the ones still to come', () => {
    const agreement = agreementFor('mainbank')
    expect(amendmentsAsAt(agreement, '2022-01')).toHaveLength(0)
    expect(amendmentsAsAt(agreement, '2026-06')).toHaveLength(agreement.amendments.length)
  })
})
