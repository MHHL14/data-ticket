import { describe, expect, test } from 'vitest'
import {
  agentSupportedSteps,
  platformById,
  platformLinks,
  platforms,
  platformsForStep,
  stepsForPlatform,
} from './platforms'
import { GOVERNANCE_STEP_NUMBER, changeSteps } from './process'

describe('the platforms underneath the tool', () => {
  test('every platform has a unique id, a name, a purpose and a build status', () => {
    expect(new Set(platforms.map((p) => p.id)).size).toBe(platforms.length)
    for (const platform of platforms) {
      expect(platform.name.length).toBeGreaterThan(0)
      expect(platform.purpose.length).toBeGreaterThan(20)
      expect(['existing', 'to-build']).toContain(platform.status)
    }
  })

  test('both statuses are actually used — the distinction is the point of carrying it', () => {
    expect(platforms.some((p) => p.status === 'existing')).toBe(true)
    expect(platforms.some((p) => p.status === 'to-build')).toBe(true)
  })

  test('every link points at a real platform and one of the six process steps', () => {
    const knownPlatforms = new Set(platforms.map((p) => p.id))
    const knownSteps = new Set(changeSteps.map((s) => s.number))
    for (const link of platformLinks) {
      expect(knownPlatforms.has(link.platformId)).toBe(true)
      expect(knownSteps.has(link.stepNumber)).toBe(true)
      expect(['reads', 'writes']).toContain(link.relation)
    }
  })

  test('every platform is touched by at least one step — nothing sits in the model unused', () => {
    for (const platform of platforms) {
      expect(stepsForPlatform(platform.id).length).toBeGreaterThan(0)
    }
  })

  test('the governance flow gets no row of its own — it is a lane, not a step', () => {
    for (const link of platformLinks) {
      expect(link.stepNumber).not.toBe(GOVERNANCE_STEP_NUMBER)
    }
  })

  test('every step both reads from and writes back to something', () => {
    for (const step of changeSteps) {
      expect(platformsForStep(step.number, 'reads').length).toBeGreaterThan(0)
      expect(platformsForStep(step.number, 'writes').length).toBeGreaterThan(0)
    }
  })

  test('the orchestration and provenance links are derived from the opportunities, not retyped', () => {
    expect(stepsForPlatform('agent-orchestration', 'reads')).toEqual(agentSupportedSteps)
    expect(stepsForPlatform('provenance-log', 'writes')).toEqual(agentSupportedSteps)
  })

  test('the translation step reads the lexicon and the model, and writes back to both', () => {
    const translate = changeSteps.find((s) => s.id === 'frim-bldm')!
    for (const relation of ['reads', 'writes'] as const) {
      const ids = platformsForStep(translate.number, relation).map((p) => p.id)
      expect(ids).toContain('frim-lexicon')
      expect(ids).toContain('bldm')
    }
  })

  test('the provider-inputs step is where the delivery agreements change', () => {
    const sourcing = changeSteps.find((s) => s.id === 'provider-inputs')!
    const writes = platformsForStep(sourcing.number, 'writes').map((p) => p.id)
    expect(writes).toContain('data-sharing-agreement')
    expect(writes).toContain('standard-feed')
  })

  test('the quality rules are written at the requirements step and read at integration', () => {
    const requirements = changeSteps.find((s) => s.id === 'requirements')!
    const integration = changeSteps.find((s) => s.id === 'transformation')!
    expect(platformsForStep(requirements.number, 'writes').map((p) => p.id)).toContain('dq-rule-catalogue')
    expect(platformsForStep(integration.number, 'reads').map((p) => p.id)).toContain('dq-rule-catalogue')
    // The evidence a check ran is produced where the check runs, not where
    // the rule was written.
    expect(platformsForStep(integration.number, 'writes').map((p) => p.id)).toContain('evidence-store')
    expect(platformsForStep(requirements.number, 'writes').map((p) => p.id)).not.toContain('evidence-store')
  })

  test('platformsForStep returns each platform once, however many links point at it', () => {
    for (const step of changeSteps) {
      for (const relation of ['reads', 'writes'] as const) {
        const ids = platformsForStep(step.number, relation).map((p) => p.id)
        expect(new Set(ids).size).toBe(ids.length)
      }
    }
  })

  test('platformById throws rather than returning undefined for an unknown platform', () => {
    expect(() => platformById('crm')).toThrow(/crm/)
  })

  test('no platform name is an internal system identifier', () => {
    for (const platform of platforms) {
      expect(platform.name).not.toMatch(/\bAAB\./i)
      expect(`${platform.name} ${platform.purpose}`).not.toMatch(/\b(?:\d{1,3}\.){3}\d{1,3}\b/)
    }
  })
})
