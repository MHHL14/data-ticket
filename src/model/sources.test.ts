import {
  sources,
  sourceById,
  sourceRegistrations,
  registrationsForAttribute,
  registrationsAsAt,
  contestedAttributeIds,
  isSourced,
  unsourcedAttributes,
  sourcesAsAt,
  registrationsForSource,
} from './sources'
import { attributes, attributeById } from './attributes'
import { bands } from './bands'
import { IN_FORCE_AT_OPEN, recordIndex, periodIndex } from './periods'

describe('sources', () => {
  test('there are enough registers of record to span the estate', () => {
    expect(sources.length).toBeGreaterThanOrEqual(10)
  })

  test('every source id is unique', () => {
    expect(new Set(sources.map((source) => source.id)).size).toBe(sources.length)
  })

  test('every source sits on a band the existing drawing actually has', () => {
    const known = new Set(bands.map((band) => band.id))
    for (const source of sources) {
      expect(known.has(source.bandId)).toBe(true)
    }
  })

  test('all four domains have a register of record', () => {
    const covered = new Set(sources.map((source) => source.domain))
    expect(covered).toEqual(new Set(['credits', 'consumer', 'markets', 'accounting']))
  })

  test('every source says what it is the record for', () => {
    for (const source of sources) {
      expect(source.recordFor.length).toBeGreaterThan(20)
    }
  })

  test('a source registered inside the record carries the period it was registered in', () => {
    const replacement = sources.filter((source) => source.registeredAt !== IN_FORCE_AT_OPEN)
    expect(replacement.length).toBeGreaterThan(0)
    for (const source of replacement) {
      expect(periodIndex(source.registeredAt)).toBeGreaterThan(0)
    }
  })
})

describe('source registrations', () => {
  test('every registration resolves to a real source and a real attribute', () => {
    for (const registration of sourceRegistrations) {
      expect(sourceById(registration.sourceId).id).toBe(registration.sourceId)
      expect(attributeById(registration.attributeId).id).toBe(registration.attributeId)
    }
  })

  test('a registration never predates the source it registers', () => {
    for (const registration of sourceRegistrations) {
      const source = sourceById(registration.sourceId)
      expect(recordIndex(registration.from)).toBeGreaterThanOrEqual(recordIndex(source.registeredAt))
    }
  })

  test('a withdrawn registration was withdrawn after it started', () => {
    const withdrawn = sourceRegistrations.filter((registration) => registration.until !== null)
    expect(withdrawn.length).toBeGreaterThan(0)
    for (const registration of withdrawn) {
      expect(periodIndex(registration.until!)).toBeGreaterThan(recordIndex(registration.from))
    }
  })

  test('every registration states what the source claims to be the record for', () => {
    for (const registration of sourceRegistrations) {
      expect(registration.claim.length).toBeGreaterThan(20)
    }
  })

  /**
   * The registration that moved in May 2024 is the one the whole "as at a
   * period" argument rests on: read the estate at 2023 and the answer is a
   * register that no longer holds it.
   */
  test('a registration withdrawn mid-record is in force before it and gone after', () => {
    const withdrawn = sourceRegistrations.find((registration) => registration.until !== null)!
    const before = registrationsAsAt(withdrawn.attributeId, '2023-06')
    const after = registrationsAsAt(withdrawn.attributeId, '2026-06')

    expect(before.map((registration) => registration.sourceId)).toContain(withdrawn.sourceId)
    expect(after.map((registration) => registration.sourceId)).not.toContain(withdrawn.sourceId)
  })
})

describe('contested sources', () => {
  test('at least two attributes have two authoritative candidates at the current period', () => {
    expect(contestedAttributeIds('2026-06').length).toBeGreaterThanOrEqual(2)
  })

  /**
   * The estate already says elsewhere that a second register reports a default
   * flag on a different trigger. Here that stops being a sentence and becomes
   * two registrations that disagree.
   */
  test('default status is contested, and each candidate makes its own claim', () => {
    expect(contestedAttributeIds('2026-06')).toContain('default-status')

    const claims = registrationsAsAt('default-status', '2026-06')
      .filter((registration) => sourceById(registration.sourceId).authoritative)
      .map((registration) => registration.claim)

    expect(claims).toHaveLength(2)
    expect(claims[0]).not.toBe(claims[1])
  })

  /**
   * The second register was registered in May 2024, so the contest has a
   * start date. Before it, one register held the attribute alone — which is
   * what makes "since when have these two disagreed" answerable at all.
   */
  test('the contest starts when the second register does, not at the open', () => {
    expect(contestedAttributeIds('2023-06')).not.toContain('default-status')
  })
})

describe('the attributes no source is registered for', () => {
  test('isSourced agrees with the list of unsourced attributes', () => {
    const unsourced = new Set(unsourcedAttributes().map((attribute) => attribute.id))
    for (const attribute of attributes) {
      expect(isSourced(attribute.id)).toBe(!unsourced.has(attribute.id))
    }
  })

  test('some concepts are modelled with nothing behind them', () => {
    const unsourced = unsourcedAttributes()
    expect(unsourced.length).toBeGreaterThan(0)
    expect(unsourced.length).toBeLessThan(attributes.length * 0.15)
  })

  /**
   * The two exceptional cases are opposites and must not overlap: an orphan
   * is data with no concept, an unsourced attribute is a concept with no
   * data. One row claiming both would be claiming nothing.
   */
  test('no attribute is both an orphan and unsourced', () => {
    for (const attribute of unsourcedAttributes()) {
      expect(attribute.orphan).toBe(false)
    }
  })

  test('the spine every consumer asks for is all sourced', () => {
    expect(isSourced('days-past-due')).toBe(true)
    expect(isSourced('gross-carrying-amount')).toBe(true)
  })

  /**
   * THE RELATION REPLACED A BOOLEAN, AND THE ESTATE DID NOT MOVE.
   *
   * `attribute.sourced` used to be drawn straight onto the attribute, and the
   * requirements block has been reporting the count of the ones it left false
   * ever since. Registering sources for real is only an improvement if the
   * environment goes on saying the same thing: a new model that quietly
   * renames nine attributes as gaps and calls it a refactor would have made
   * one of the two figures wrong without either of them changing on screen.
   *
   * So this pins the nine by name. It is the one place in the model where an
   * exact generated set is written down, and it is written down because it is
   * the assertion — these are the attributes the boolean named, and the
   * relation names them still.
   */
  test('the gaps are exactly the nine the boolean used to name', () => {
    expect(unsourcedAttributes().map((attribute) => attribute.id)).toEqual([
      'origination-date-at-origination',
      'currency-at-reporting-date',
      'enterprise-size-adjusted',
      'balance-sheet-total-at-reporting-date',
      'employee-count-at-origination',
      'payment-frequency-adjusted',
      'settlement-date-at-reporting-date',
      'protection-provider-adjusted',
      'subordination-level-adjusted',
    ])
  })

  test('an unsourced attribute has no registration in any period', () => {
    for (const attribute of unsourcedAttributes()) {
      expect(registrationsForAttribute(attribute.id)).toHaveLength(0)
      expect(registrationsAsAt(attribute.id, '2026-06')).toHaveLength(0)
      expect(registrationsAsAt(attribute.id, '2022-01')).toHaveLength(0)
    }
  })

  /**
   * Shadow data arrives; that is what makes it dangerous. An orphan with no
   * source would be an attribute nobody defined and nobody sends, which is a
   * different and far cheaper problem than the one the estate is describing.
   */
  test('every orphan still arrives from somewhere', () => {
    for (const attribute of attributes.filter((candidate) => candidate.orphan)) {
      expect(isSourced(attribute.id)).toBe(true)
    }
  })
})

describe('a register that was retired', () => {
  test('it stood before it was retired and does not after', () => {
    const before = sourcesAsAt('2024-04').map((source) => source.id)
    const after = sourcesAsAt('2024-05').map((source) => source.id)

    expect(before).toContain('legacy-collateral-register')
    expect(after).not.toContain('legacy-collateral-register')
  })

  /**
   * The generator may not put a decommissioned register back on the drawing.
   * A retired source holding a dozen attributes today would be a golden source
   * answer nobody could act on, and the kind of thing an estate discovers
   * eighteen months later.
   */
  test('nothing is registered against a retired register after it was retired', () => {
    for (const source of sources.filter((candidate) => candidate.retiredAt !== null)) {
      expect(registrationsForSource(source.id, '2026-06')).toHaveLength(0)
    }
  })

  test('the register that replaced it was not standing before it did', () => {
    expect(sourcesAsAt('2024-04').map((source) => source.id)).not.toContain('collateral-valuation-register')
    expect(sourcesAsAt('2024-05').map((source) => source.id)).toContain('collateral-valuation-register')
  })
})
