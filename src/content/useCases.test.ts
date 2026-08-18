import { describe, expect, test } from 'vitest'
import { useCases } from './useCases'
import { attributes } from './attributes'

const ENTITIES = ['Mainbank', 'ICS', 'New10', 'Neuflize', 'AAHG', 'Clearing']

describe('useCases', () => {
  test('has exactly five use cases', () => {
    expect(useCases.length).toBe(5)
  })

  test('exactly one use case is the walkthrough, and it is AnaCredit', () => {
    const walkthroughs = useCases.filter((u) => u.isWalkthrough)
    expect(walkthroughs.length).toBe(1)
    expect(walkthroughs[0]?.id).toBe('anacredit')
  })

  test('frimExists, elementExpressionNeeded and newTerm sum to requirementCount', () => {
    for (const useCase of useCases) {
      expect(useCase.frimExists + useCase.elementExpressionNeeded + useCase.newTerm).toBe(
        useCase.requirementCount,
      )
    }
  })

  test('criticalDataElements and dqRuleInPlace never exceed requirementCount', () => {
    for (const useCase of useCases) {
      expect(useCase.criticalDataElements).toBeGreaterThanOrEqual(0)
      expect(useCase.criticalDataElements).toBeLessThanOrEqual(useCase.requirementCount)
      expect(useCase.dqRuleInPlace).toBeGreaterThanOrEqual(0)
      expect(useCase.dqRuleInPlace).toBeLessThanOrEqual(useCase.requirementCount)
    }
  })

  test('every use case lists coverage for all six delivering entities, within bounds', () => {
    for (const useCase of useCases) {
      const entities = useCase.entityCoverage.map((e) => e.entity)
      expect(entities.sort()).toEqual([...ENTITIES].sort())
      for (const { covered } of useCase.entityCoverage) {
        expect(covered).toBeGreaterThanOrEqual(0)
        expect(covered).toBeLessThanOrEqual(useCase.requirementCount)
      }
    }
  })

  test('AnaCredit is measured and breaks down into ten datasets', () => {
    const anacredit = useCases.find((u) => u.id === 'anacredit')!
    expect(anacredit.countsFrom).toBe('measured')
    expect(anacredit.datasets.length).toBe(10)
  })

  test('FINREP F 18.00 is derived, not measured', () => {
    const finrep = useCases.find((u) => u.id === 'finrep-f1800')!
    expect(finrep.countsFrom).toBe('derived')
  })

  test('every shared attribute id referenced by a use case exists in content.attributes', () => {
    const known = new Set<string>(attributes.map((a) => a.id))
    for (const useCase of useCases) {
      for (const id of useCase.sharedAttributeIds) {
        expect(known.has(id)).toBe(true)
      }
    }
  })

  test('default-status is shared by more than one use case', () => {
    const referencing = useCases.filter((u) => u.sharedAttributeIds.includes('default-status'))
    expect(referencing.length).toBeGreaterThan(1)
  })

  test('every use case id is unique', () => {
    const ids = useCases.map((u) => u.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
