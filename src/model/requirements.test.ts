import {
  requirements,
  requirementsForUseCase,
  useCasesForAttribute,
  uniqueAttributeCount,
  requestedAttributeCount,
  unrequestedAttributeCount,
  unrequestedAttributes,
  requirementsAsAt,
} from './requirements'
import { useCases, totalRequirementCount } from './useCases'
import { attributes, attributeById, orphanAttributes } from './attributes'
import { definitionVariants } from './definitionVariants'
import { termById } from './terms'
import { CURRENT_PERIOD, periodIndex, periods } from './periods'

describe('requirements', () => {
  test('there are exactly as many as the use cases declare', () => {
    expect(requirements).toHaveLength(totalRequirementCount())
  })

  test('each use case gets its own declared count', () => {
    for (const useCase of useCases) {
      expect(requirementsForUseCase(useCase.id, CURRENT_PERIOD)).toHaveLength(useCase.requirementCount)
    }
  })

  test('no use case asks for the same attribute twice', () => {
    for (const useCase of useCases) {
      const ids = requirementsForUseCase(useCase.id, CURRENT_PERIOD).map((requirement) => requirement.attributeId)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  test('no requirement points at an orphan attribute', () => {
    for (const requirement of requirements) {
      expect(attributeById(requirement.attributeId).orphan).toBe(false)
    }
  })

  test('the unique attribute count is far below the requirement count', () => {
    expect(uniqueAttributeCount(CURRENT_PERIOD)).toBeLessThan(requirements.length * 0.5)
  })

  /**
   * Every attribute in the estate is either asked for by somebody or by
   * nobody. The second group is not junk data — it is what an estate looks
   * like once things have been built and the consumer that wanted them moved
   * on — so it is counted rather than filtered away.
   */
  test('the two attribute counts partition the estate', () => {
    expect(requestedAttributeCount(CURRENT_PERIOD)).toBe(uniqueAttributeCount(CURRENT_PERIOD))
    expect(requestedAttributeCount(CURRENT_PERIOD) + unrequestedAttributeCount(CURRENT_PERIOD)).toBe(attributes.length)
    expect(unrequestedAttributeCount(CURRENT_PERIOD)).toBeGreaterThan(0)
  })

  /**
   * The attributes nobody asks for are a finding the screen states out loud,
   * so they cannot be whatever ten contiguous fill walks happened to miss —
   * that number swung between 25 and zero on unrelated changes upstream, and
   * at zero the caption would have been asserting something false. They are
   * chosen and held out of the pool. Two properties have to hold: there are
   * enough of them to be a finding, and they are not simply the orphans
   * counted twice.
   */
  test('the attributes nobody asks for are more than the orphans', () => {
    const unrequested = unrequestedAttributes(CURRENT_PERIOD)
    const abandoned = unrequested.filter((attribute) => !attribute.orphan)

    expect(abandoned.length).toBeGreaterThanOrEqual(20)
    expect(unrequested.length).toBe(abandoned.length + orphanAttributes().length)
  })

  test('every consumer that reads a term its own way also asks for it', () => {
    for (const variant of definitionVariants) {
      if (variant.deviation === '') continue
      const asked = attributes
        .filter((attribute) => attribute.termId === variant.termId && !attribute.orphan)
        .flatMap((attribute) => useCasesForAttribute(attribute.id, CURRENT_PERIOD))
      expect(asked).toContain(variant.useCaseId)
    }
  })

  test('an attribute counted as unrequested really has no consumer', () => {
    for (const attribute of unrequestedAttributes(CURRENT_PERIOD)) {
      expect(useCasesForAttribute(attribute.id, CURRENT_PERIOD)).toHaveLength(0)
    }
  })

  test('the spine attributes are asked for by several consumers', () => {
    expect(useCasesForAttribute('default-status', CURRENT_PERIOD).length).toBeGreaterThanOrEqual(4)
    expect(useCasesForAttribute('gross-carrying-amount', CURRENT_PERIOD).length).toBeGreaterThanOrEqual(6)
  })

  test('every requirement was raised within the period range', () => {
    for (const requirement of requirements) {
      expect(requirement.raisedAt >= '2022-01').toBe(true)
      expect(requirement.raisedAt <= '2026-06').toBe(true)
    }
  })

  /**
   * raisedAt was drawn uniformly and read by nothing, so it was free to be
   * wrong and it was: 53 requirements were dated before the term they depend
   * on had even been requested, four of them asking in 2022 and 2023 for a
   * concept first proposed in January 2025. You cannot ask for a datum under
   * a definition the lexicon has not heard of.
   */
  test('no requirement predates the term it depends on', () => {
    for (const requirement of requirements) {
      const term = termById(attributeById(requirement.attributeId).termId)
      expect(periodIndex(requirement.raisedAt)).toBeGreaterThanOrEqual(periodIndex(term.requestedAt))
    }
  })

  test('the register grows across the history and reaches all of it', () => {
    expect(requirementsAsAt('2022-01').length).toBeGreaterThan(0)
    expect(requirementsAsAt('2022-01').length).toBeLessThan(requirements.length)
    expect(requirementsAsAt(periods[periods.length - 1]!)).toHaveLength(requirements.length)
  })

  /**
   * The register and the demand it implies have to move together. Counting
   * the total as at a period while counting the attributes it covers over all
   * time would put two figures in one sentence that cannot both be true.
   */
  test('the attributes a consumer covers grow with the register', () => {
    expect(uniqueAttributeCount('2022-06')).toBeLessThan(uniqueAttributeCount(CURRENT_PERIOD))
    expect(requirementsForUseCase('anacredit', '2022-06').length).toBeLessThan(
      requirementsForUseCase('anacredit', CURRENT_PERIOD).length,
    )
  })

  test('every requirement id is unique', () => {
    expect(new Set(requirements.map((requirement) => requirement.id)).size).toBe(requirements.length)
  })
})
