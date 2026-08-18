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

  test('the intake agent is not undersized by borrowing its smallest agent', () => {
    // Regression: the card used to read agentIds[0] (request-interpreter, S/S) for its
    // estimate. It must not read S on either axis.
    const intakeAgent = opportunities.find((o) => o.id === 'intake-agent')!
    expect(intakeAgent.buildSize).not.toBe('S')
    expect(intakeAgent.materialitySize).not.toBe('S')
  })

  test('every opportunity carries a sequence number', () => {
    for (const opportunity of opportunities) {
      expect(Number.isInteger(opportunity.sequence)).toBe(true)
      expect(opportunity.sequence).toBeGreaterThanOrEqual(1)
    }
  })

  test('within each initiative, sequence numbers run 1..n with no gaps or duplicates', () => {
    for (const initiative of initiatives) {
      const sequences = opportunities
        .filter((o) => o.initiativeId === initiative.id)
        .map((o) => o.sequence)
        .sort((a, b) => a - b)
      expect(sequences).toEqual(sequences.map((_, i) => i + 1))
    }
  })

  test('initiative 1 has exactly five opportunities, with sequences 1 to 5', () => {
    const initiative1 = opportunities.filter((o) => o.initiativeId === 'translation')
    expect(initiative1.length).toBe(5)
    const sequences = initiative1.map((o) => o.sequence).sort((a, b) => a - b)
    expect(sequences).toEqual([1, 2, 3, 4, 5])
  })

  test('at least one opportunity only runs on the "not available" branch', () => {
    const conditional = opportunities.filter((o) => o.branch === 'if-not-available')
    expect(conditional.length).toBeGreaterThan(0)
  })

  test('intake-agent and frim-bldm-agent are the two the initiative rests on', () => {
    const intakeAgent = opportunities.find((o) => o.id === 'intake-agent')!
    const frimBldmAgent = opportunities.find((o) => o.id === 'frim-bldm-agent')!
    expect(intakeAgent.materialitySize).toBe('XL')
    expect(frimBldmAgent.materialitySize).toBe('XL')
  })

  test('availability-readiness-agent bundles the three availability checks into one, at XL benefit', () => {
    // The PDM check, DDS availability check and cross-domain availability scan turned out to
    // be one agent asking one question against three places, so they collapsed into one entry.
    const merged = opportunities.find((o) => o.id === 'availability-readiness-agent')!
    expect(merged.materialitySize).toBe('XL')
    expect(merged.initiativeId).toBe('translation')
    expect(merged.branch).toBe('always')
  })

  test('initiative 2 has exactly four opportunities, with sequences 1 to 4', () => {
    // Revised 18 Aug 2026, same pattern as initiative 1: two pairs turned out to be one
    // capability each, so six became four. See spec §5, "Initiatief 2 — vier use cases
    // in volgorde".
    const initiative2 = opportunities.filter((o) => o.initiativeId === 'sourcing')
    expect(initiative2.length).toBe(4)
    const sequences = initiative2.map((o) => o.sequence).sort((a, b) => a - b)
    expect(sequences).toEqual([1, 2, 3, 4])
  })

  test('sourcing-agreement-agent pulls both levers: writing is automation, spotting divergence is not', () => {
    const merged = opportunities.find((o) => o.id === 'sourcing-agreement-agent')!
    expect(merged.lever).toBe('both')
    expect(merged.initiativeId).toBe('sourcing')
  })
})
