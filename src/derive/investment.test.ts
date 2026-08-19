import { investmentFor, rankedToBuild, loadBearing, waveFor, waves, unblocked } from './investment'
import { capabilities, capabilityById } from '../model/capabilities'

describe('investmentFor', () => {
  test('reports how many places need it, and across how many blocks and triggers', () => {
    const summary = investmentFor('term-attribute-proposal')
    expect(summary.places).toBeGreaterThan(0)
    expect(summary.blocks.length).toBeGreaterThan(0)
    expect(summary.triggers.length).toBeGreaterThan(0)
  })

  test('a composition reports the places its parts are needed, marked as inherited', () => {
    const summary = investmentFor('intake-scan')
    expect(summary.places).toBe(0)
    expect(summary.inheritedPlaces).toBeGreaterThan(0)
  })

  test('names the initiative and owner, or says plainly that nobody owns it', () => {
    expect(investmentFor('agent-orchestration').owners).toHaveLength(0)
    expect(investmentFor('term-attribute-proposal').owners.length).toBeGreaterThan(0)
  })
})

describe('rankedToBuild', () => {
  test('only lists what has to be built', () => {
    for (const summary of rankedToBuild()) {
      expect(capabilityById(summary.capabilityId).status).toBe('to-build')
    }
  })

  test('ranks by places needed, most first', () => {
    const places = rankedToBuild().map((summary) => summary.places)
    expect([...places].sort((a, b) => b - a)).toEqual(places)
  })
})

describe('loadBearing', () => {
  test('is exactly those needed in more than one block', () => {
    for (const summary of loadBearing()) {
      expect(summary.blocks.length).toBeGreaterThan(1)
    }
  })
})

describe('waves', () => {
  test('there are six', () => {
    expect(waves).toHaveLength(6)
  })

  test('every capability sits in exactly one of them', () => {
    const placed = waves.flatMap((wave) => wave.capabilityIds)
    expect(new Set(placed).size).toBe(placed.length)
    expect([...placed].sort()).toEqual(capabilities.map((capability) => capability.id).sort())
  })

  /**
   * The plan wrote this against a helper that does not exist. Iterating the
   * catalogue directly is the same assertion with one fewer invention in it.
   */
  test('a capability never sits in an earlier wave than something it depends on', () => {
    for (const capability of capabilities) {
      for (const dependencyId of capability.dependsOn) {
        expect(waveFor(capability.id)).toBeGreaterThanOrEqual(waveFor(dependencyId))
      }
    }
  })

  test('a composition never sits in an earlier wave than any of its parts', () => {
    for (const capability of capabilities) {
      for (const partId of capability.composedOf) {
        expect(waveFor(capability.id)).toBeGreaterThanOrEqual(waveFor(partId))
      }
    }
  })

  test('the structured lexicon index and the provenance log are in the first wave', () => {
    expect(waveFor('structured-lexicon-index')).toBe(1)
    expect(waveFor('provenance-log')).toBe(1)
  })

  test('the intake scan is in the last wave, because it needs four others first', () => {
    expect(waveFor('intake-scan')).toBe(6)
  })
})

describe('unblocked', () => {
  /**
   * Not "nothing it needs is missing" — everything it needs is missing, because
   * nothing in this catalogue exists yet. Startable means every prerequisite is
   * either already there or already scheduled ahead of it.
   */
  test('lists what could be started today: every prerequisite exists or lands in an earlier wave', () => {
    for (const summary of unblocked()) {
      const capability = capabilityById(summary.capabilityId)
      for (const prerequisiteId of [...capability.dependsOn, ...capability.composedOf]) {
        const startable =
          capabilityById(prerequisiteId).status === 'exists' ||
          waveFor(prerequisiteId) < waveFor(capability.id)
        expect(startable).toBe(true)
      }
    }
  })

  test('is not empty, because the first wave rests on nothing', () => {
    expect(unblocked().length).toBeGreaterThan(0)
    expect(unblocked().map((summary) => summary.capabilityId)).toContain('provenance-log')
  })

  test('leaves out what waits on something in its own wave, so the list is not simply everything', () => {
    const startable = unblocked().map((summary) => summary.capabilityId)
    expect(startable).not.toContain('sourcing-agreement-consistency')
    expect(startable.length).toBeLessThan(waves.flatMap((wave) => wave.capabilityIds).length)
  })

  test('does not include the intake scan, however much anyone would like it to', () => {
    expect(unblocked().map((summary) => summary.capabilityId)).not.toContain('intake-scan')
    expect(investmentFor('intake-scan').blockedBy).toHaveLength(4)
  })
})
