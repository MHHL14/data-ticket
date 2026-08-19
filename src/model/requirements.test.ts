import {
  requirements,
  requirementsForUseCase,
  useCasesForAttribute,
  uniqueAttributeCount,
  requestedAttributeCount,
  unrequestedAttributeCount,
  unrequestedAttributes,
} from './requirements'
import { useCases, totalRequirementCount } from './useCases'
import { attributes, attributeById, orphanAttributes } from './attributes'
import { definitionVariants } from './definitionVariants'

describe('requirements', () => {
  test('there are exactly as many as the use cases declare', () => {
    expect(requirements).toHaveLength(totalRequirementCount())
  })

  test('each use case gets its own declared count', () => {
    for (const useCase of useCases) {
      expect(requirementsForUseCase(useCase.id)).toHaveLength(useCase.requirementCount)
    }
  })

  test('no use case asks for the same attribute twice', () => {
    for (const useCase of useCases) {
      const ids = requirementsForUseCase(useCase.id).map((requirement) => requirement.attributeId)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  test('no requirement points at an orphan attribute', () => {
    for (const requirement of requirements) {
      expect(attributeById(requirement.attributeId).orphan).toBe(false)
    }
  })

  test('the unique attribute count is far below the requirement count', () => {
    expect(uniqueAttributeCount()).toBeLessThan(requirements.length * 0.5)
  })

  /**
   * Every attribute in the estate is either asked for by somebody or by
   * nobody. The second group is not junk data — it is what an estate looks
   * like once things have been built and the consumer that wanted them moved
   * on — so it is counted rather than filtered away.
   */
  test('the two attribute counts partition the estate', () => {
    expect(requestedAttributeCount()).toBe(uniqueAttributeCount())
    expect(requestedAttributeCount() + unrequestedAttributeCount()).toBe(attributes.length)
    expect(unrequestedAttributeCount()).toBeGreaterThan(0)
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
    const unrequested = unrequestedAttributes()
    const abandoned = unrequested.filter((attribute) => !attribute.orphan)

    expect(abandoned.length).toBeGreaterThanOrEqual(20)
    expect(unrequested.length).toBe(abandoned.length + orphanAttributes().length)
  })

  test('every consumer that reads a term its own way also asks for it', () => {
    for (const variant of definitionVariants) {
      if (variant.deviation === '') continue
      const asked = attributes
        .filter((attribute) => attribute.termId === variant.termId && !attribute.orphan)
        .flatMap((attribute) => useCasesForAttribute(attribute.id))
      expect(asked).toContain(variant.useCaseId)
    }
  })

  test('an attribute counted as unrequested really has no consumer', () => {
    for (const attribute of unrequestedAttributes()) {
      expect(useCasesForAttribute(attribute.id)).toHaveLength(0)
    }
  })

  test('the spine attributes are asked for by several consumers', () => {
    expect(useCasesForAttribute('default-status').length).toBeGreaterThanOrEqual(4)
    expect(useCasesForAttribute('gross-carrying-amount').length).toBeGreaterThanOrEqual(6)
  })

  test('every requirement was raised within the period range', () => {
    for (const requirement of requirements) {
      expect(requirement.raisedAt >= '2022-01').toBe(true)
      expect(requirement.raisedAt <= '2026-06').toBe(true)
    }
  })

  test('every requirement id is unique', () => {
    expect(new Set(requirements.map((requirement) => requirement.id)).size).toBe(requirements.length)
  })
})
