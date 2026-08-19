import { requirements, requirementsForUseCase, useCasesForAttribute, uniqueAttributeCount } from './requirements'
import { useCases, totalRequirementCount } from './useCases'
import { attributeById } from './attributes'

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
