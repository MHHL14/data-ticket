import { describe, expect, test } from 'vitest'
import { content } from './index'

describe('assembled content', () => {
  test('exposes every collection', () => {
    expect(content.bands.length).toBe(4)
    expect(content.steps.length).toBe(7)
    expect(content.initiatives.length).toBe(4)
    expect(content.agents.length).toBe(22)
    expect(content.opportunities.length).toBeGreaterThan(0)
    expect(content.grids.length).toBe(4)
  })

  test('the flow covers every process step exactly once', () => {
    const numbers = content.flow.map((n) => n.stepNumber).sort((a, b) => a - b)
    expect(numbers).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  test('the flow has at least four human gates', () => {
    const gates = content.flow.filter((n) => n.humanGate !== null)
    expect(gates.length).toBeGreaterThanOrEqual(4)
  })

  test('every flow node references known agents', () => {
    const known = new Set(content.agents.map((a) => a.id))
    for (const node of content.flow) {
      for (const id of node.agentIds) {
        expect(known.has(id)).toBe(true)
      }
    }
  })

  test('has the two demo attributes, one per domain', () => {
    expect(content.attributes.map((a) => a.id).sort()).toEqual(['default-status', 'sme-indicator'])
    expect(content.attributes.map((a) => a.domain).sort()).toEqual(['credit', 'customer'])
  })

  test('each attribute travels through every step', () => {
    for (const attribute of content.attributes) {
      const numbers = attribute.journey.map((j) => j.stepNumber).sort((a, b) => a - b)
      expect(numbers).toEqual([1, 2, 3, 4, 5, 6, 7])
    }
  })

  test('every initiative id is unique', () => {
    const ids = content.initiatives.map((i) => i.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('every step an initiative claims has at least one opportunity', () => {
    for (const initiative of content.initiatives) {
      for (const stepNumber of initiative.stepNumbers) {
        const found = content.opportunities.filter(
          (o) => o.initiativeId === initiative.id && o.stepNumber === stepNumber,
        )
        expect(found.length).toBeGreaterThan(0)
      }
    }
  })

  test('every agent that an opportunity references exists', () => {
    const known = new Set(content.agents.map((a) => a.id))
    for (const opportunity of content.opportunities) {
      for (const id of opportunity.agentIds) {
        expect(known.has(id)).toBe(true)
      }
    }
  })
})
