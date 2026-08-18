import { describe, expect, test } from 'vitest'
import { agents } from './agents'
import { isTshirtSize } from './types'

describe('agent catalogue', () => {
  test('contains twenty-two agents', () => {
    expect(agents).toHaveLength(22)
  })

  test('every agent id is unique', () => {
    const ids = agents.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('every agent carries both valid t-shirt sizes', () => {
    for (const agent of agents) {
      expect(isTshirtSize(agent.buildSize)).toBe(true)
      expect(isTshirtSize(agent.materialitySize)).toBe(true)
    }
  })

  test('every agent names at least one source it reads', () => {
    for (const agent of agents) {
      expect(agent.reads.length).toBeGreaterThan(0)
    }
  })

  test('every agent names a human decision, except the provenance agent', () => {
    for (const agent of agents) {
      if (agent.id === 'provenance') continue
      expect(agent.humanDecision.trim().length).toBeGreaterThan(0)
    }
  })

  test('the model agent is the highest-materiality agent that is buildable below XL', () => {
    const modelAgent = agents.find((a) => a.id === 'model')!
    expect(modelAgent.materialitySize).toBe('XL')
    expect(modelAgent.buildSize).toBe('L')
  })
})
