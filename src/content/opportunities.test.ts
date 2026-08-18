import { describe, expect, test } from 'vitest'
import { opportunities } from './opportunities'
import { agents } from './agents'
import { initiatives } from './initiatives'
import { steps } from './process'
import { isLever, isTshirtSize, LEVERS } from './types'

describe('opportunities', () => {
  test('every initiative has at least three opportunities', () => {
    for (const initiative of initiatives) {
      const own = opportunities.filter((o) => o.initiativeId === initiative.id)
      expect(own.length).toBeGreaterThanOrEqual(3)
    }
  })

  test('every opportunity references a known initiative', () => {
    const known = new Set(initiatives.map((i) => i.id))
    for (const opportunity of opportunities) {
      expect(known.has(opportunity.initiativeId)).toBe(true)
    }
  })

  test('every opportunity sits on a step that belongs to its initiative', () => {
    for (const opportunity of opportunities) {
      const initiative = initiatives.find((i) => i.id === opportunity.initiativeId)!
      expect(initiative.stepNumbers).toContain(opportunity.stepNumber)
    }
  })

  test('every opportunity references at least one known agent', () => {
    const known = new Set(agents.map((a) => a.id))
    for (const opportunity of opportunities) {
      expect(opportunity.agentIds.length).toBeGreaterThan(0)
      for (const id of opportunity.agentIds) {
        expect(known.has(id)).toBe(true)
      }
    }
  })

  test('every opportunity states what stays with the human', () => {
    for (const opportunity of opportunities) {
      expect(opportunity.staysWithYou.trim().length).toBeGreaterThan(0)
    }
  })

  test('every step number used is a real step', () => {
    const known = new Set(steps.map((s) => s.number))
    for (const opportunity of opportunities) {
      expect(known.has(opportunity.stepNumber)).toBe(true)
    }
  })

  test('every opportunity id is unique', () => {
    const ids = opportunities.map((o) => o.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('every opportunity carries a valid lever', () => {
    for (const opportunity of opportunities) {
      expect(isLever(opportunity.lever)).toBe(true)
    }
  })

  test('all three levers are actually used, not just one', () => {
    const used = new Set(opportunities.map((o) => o.lever))
    for (const lever of LEVERS) {
      expect(used.has(lever)).toBe(true)
    }
  })

  test('every opportunity carries its own stated build and value size', () => {
    for (const opportunity of opportunities) {
      expect(isTshirtSize(opportunity.buildSize)).toBe(true)
      expect(isTshirtSize(opportunity.materialitySize)).toBe(true)
    }
  })

  test('the intake scan is not undersized by borrowing its smallest agent', () => {
    // Regression: the card used to read agentIds[0] (request-interpreter, S/S) for its
    // estimate. Five agents work in concert here — it must not read S on either axis.
    const intakeScan = opportunities.find((o) => o.id === 'intake-scan')!
    expect(intakeScan.buildSize).not.toBe('S')
    expect(intakeScan.materialitySize).not.toBe('S')
  })
})
