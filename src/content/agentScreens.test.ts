import { describe, expect, test } from 'vitest'
import { agentScreens } from './agentScreens'
import { useCases } from './useCases'
import { DELIVERING_ENTITIES } from './types'

const anacredit = useCases.find((u) => u.id === 'anacredit')!

describe('agent screens', () => {
  test('exists for exactly the four steps the spec names — 1, 2, 3, 5', () => {
    expect(agentScreens.map((s) => s.stepNumber).sort((a, b) => a - b)).toEqual([1, 2, 3, 5])
  })

  test('every screen has at least one row', () => {
    for (const screen of agentScreens) {
      expect(screen.rows.length).toBeGreaterThan(0)
    }
  })

  test('every screen has at least one row carrying explicit uncertainty', () => {
    for (const screen of agentScreens) {
      const uncertain = screen.rows.filter((r) => r.uncertainty !== undefined && r.uncertainty.trim() !== '')
      expect(uncertain.length).toBeGreaterThan(0)
    }
  })

  test('not every row is uncertain — some rows are confident, or the flag means nothing', () => {
    for (const screen of agentScreens) {
      const confident = screen.rows.filter((r) => r.uncertainty === undefined)
      expect(confident.length).toBeGreaterThan(0)
    }
  })

  test('every row carries reasoning', () => {
    for (const screen of agentScreens) {
      for (const row of screen.rows) {
        expect(row.reasoning.trim().length).toBeGreaterThan(0)
      }
    }
  })

  test('every row id is unique within its screen', () => {
    for (const screen of agentScreens) {
      const ids = screen.rows.map((r) => r.id)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  test('every screen references at least one known agent', () => {
    for (const screen of agentScreens) {
      expect(screen.agentIds.length).toBeGreaterThan(0)
    }
  })

  test('the intake screen (step 1) portfolio picture matches useCases.ts for AnaCredit', () => {
    const intake = agentScreens.find((s) => s.id === 'intake')!
    if (intake.id !== 'intake') throw new Error('unreachable')
    expect(intake.portfolio.requirementCount).toBe(anacredit.requirementCount)
    expect(intake.portfolio.datasetCount).toBe(anacredit.datasets.length)
    expect(intake.portfolio.frimExists).toBe(anacredit.frimExists)
    expect(intake.portfolio.elementExpressionNeeded).toBe(anacredit.elementExpressionNeeded)
    expect(intake.portfolio.newTerm).toBe(anacredit.newTerm)
    expect(intake.portfolio.criticalDataElements).toBe(anacredit.criticalDataElements)
    expect(intake.portfolio.dqRuleInPlace).toBe(anacredit.dqRuleInPlace)
  })

  test('the intake screen carries all seven intake questions from spec §6', () => {
    const intake = agentScreens.find((s) => s.id === 'intake')!
    expect(intake.rows.length).toBe(7)
  })

  test('the mapping screen (step 2) bucket totals match useCases.ts for AnaCredit', () => {
    const mapping = agentScreens.find((s) => s.id === 'mapping')!
    if (mapping.id !== 'mapping') throw new Error('unreachable')
    expect(mapping.bucketTotals.matched).toBe(anacredit.frimExists)
    expect(mapping.bucketTotals.elementExpression).toBe(anacredit.elementExpressionNeeded)
    expect(mapping.bucketTotals.newTerm).toBe(anacredit.newTerm)
  })

  test('the mapping screen has rows in all three buckets', () => {
    const mapping = agentScreens.find((s) => s.id === 'mapping')!
    if (mapping.id !== 'mapping') throw new Error('unreachable')
    const buckets = new Set(mapping.rows.map((r) => r.bucket))
    expect(buckets).toEqual(new Set(['matched', 'element-expression', 'new-term']))
  })

  test('the sourcing screen (step 3) proposes a delivery agreement change on every row', () => {
    const sourcing = agentScreens.find((s) => s.id === 'sourcing')!
    if (sourcing.id !== 'sourcing') throw new Error('unreachable')
    for (const row of sourcing.rows) {
      expect(row.deliveryAgreementChange.trim().length).toBeGreaterThan(0)
    }
  })

  test('the sourcing screen shows at least one contradicting candidate', () => {
    const sourcing = agentScreens.find((s) => s.id === 'sourcing')!
    if (sourcing.id !== 'sourcing') throw new Error('unreachable')
    expect(sourcing.rows.some((r) => r.contradictingCandidate !== undefined)).toBe(true)
  })

  test('the quality screen (step 5) has a row for every delivering entity', () => {
    const quality = agentScreens.find((s) => s.id === 'quality')!
    if (quality.id !== 'quality') throw new Error('unreachable')
    const entities = quality.rows.map((r) => r.entity).sort()
    expect(entities).toEqual([...DELIVERING_ENTITIES].sort())
  })

  test('the quality screen deviations for AAHG, Clearing and Bethmann trace back to the missing balance sheet total from step 1', () => {
    const quality = agentScreens.find((s) => s.id === 'quality')!
    if (quality.id !== 'quality') throw new Error('unreachable')
    for (const entity of ['AAHG', 'Clearing', 'Bethmann'] as const) {
      const row = quality.rows.find((r) => r.entity === entity)!
      const sizeCheck = row.checks.find((c) => c.name.toLowerCase().includes('size') || c.name.toLowerCase().includes('history'))
      expect(sizeCheck?.result).toBe('deviation')
    }
  })

  test('every quality row carries at least one check', () => {
    const quality = agentScreens.find((s) => s.id === 'quality')!
    if (quality.id !== 'quality') throw new Error('unreachable')
    for (const row of quality.rows) {
      expect(row.checks.length).toBeGreaterThan(0)
    }
  })
})
