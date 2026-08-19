import { capabilities, capabilityById, capabilitiesToBuild, unownedCapabilities } from './capabilities'
import { registerById } from './registers'
import { initiativeById } from './initiatives'

describe('capabilities', () => {
  test('ids are unique', () => {
    expect(new Set(capabilities.map((capability) => capability.id)).size).toBe(capabilities.length)
  })

  test('every register it reads or writes exists', () => {
    for (const capability of capabilities) {
      for (const id of [...capability.reads, ...capability.writes]) {
        expect(() => registerById(id)).not.toThrow()
      }
    }
  })

  test('every initiative it belongs to exists', () => {
    for (const capability of capabilities) {
      for (const id of capability.initiativeIds) {
        expect(() => initiativeById(id)).not.toThrow()
      }
    }
  })

  test('every dependency and every part is a real capability', () => {
    const known = new Set(capabilities.map((capability) => capability.id))
    for (const capability of capabilities) {
      for (const id of [...capability.dependsOn, ...capability.composedOf]) {
        expect(known.has(id)).toBe(true)
      }
    }
  })

  test('nothing depends on itself, directly or through a chain', () => {
    const byId = new Map(capabilities.map((capability) => [capability.id, capability]))
    function reaches(from: string, target: string, seen = new Set<string>()): boolean {
      if (seen.has(from)) return false
      seen.add(from)
      const node = byId.get(from)
      if (!node) return false
      return node.dependsOn.some((next) => next === target || reaches(next, target, seen))
    }
    for (const capability of capabilities) {
      expect(reaches(capability.id, capability.id)).toBe(false)
    }
  })

  test('most of the catalogue still has to be built', () => {
    expect(capabilitiesToBuild().length).toBeGreaterThan(capabilities.length / 2)
  })

  test('the intake scan is a composition, not an agent', () => {
    const scan = capabilityById('intake-scan')
    expect(scan.composedOf.length).toBeGreaterThanOrEqual(4)
  })

  test('a capability may belong to two initiatives', () => {
    expect(capabilities.some((capability) => capability.initiativeIds.length > 1)).toBe(true)
  })

  test('some capabilities belong to no initiative at all', () => {
    expect(unownedCapabilities().length).toBeGreaterThan(0)
  })

  test('every agent names where the person decides', () => {
    for (const capability of capabilities.filter((candidate) => candidate.kind === 'agent')) {
      expect(capability.humanDecision.length).toBeGreaterThan(10)
    }
  })
})
