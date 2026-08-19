import { touchpoints, touchpointsFor, touchpointCount, blocksFor, triggersFor } from './touchpoints'
import { capabilities, capabilityById } from './capabilities'
import { blocks } from './blocks'
import { initiativeById } from './initiatives'

describe('touchpoints', () => {
  test('every touchpoint names a capability that exists', () => {
    for (const touchpoint of touchpoints) {
      expect(() => capabilityById(touchpoint.capabilityId)).not.toThrow()
    }
  })

  test('every place is unique', () => {
    expect(new Set(touchpoints.map((touchpoint) => touchpoint.place)).size).toBe(touchpoints.length)
  })

  test('every touchpoint names a block that exists', () => {
    const known = new Set(blocks.map((block) => block.id))
    for (const touchpoint of touchpoints) {
      expect(known.has(touchpoint.blockId)).toBe(true)
    }
  })

  /** Known-empty today — see `no capability in the catalogue is a composition today` in `capabilities.test.ts`. */
  test('a composition has no touchpoints of its own', () => {
    for (const capability of capabilities.filter((candidate) => candidate.composedOf.length > 0)) {
      expect(touchpointsFor(capability.id)).toHaveLength(0)
    }
  })

  test('the load-bearing capabilities are needed in more than one block', () => {
    const spanning = capabilities.filter((capability) => blocksFor(capability.id).length > 1)
    expect(spanning.length).toBeGreaterThan(0)
  })

  test('touchpointCount agrees with the declarations', () => {
    for (const capability of capabilities) {
      expect(touchpointCount(capability.id)).toBe(touchpointsFor(capability.id).length)
    }
  })

  test('a capability with no touchpoints is not counted as needed anywhere', () => {
    const orphan = capabilities.find((capability) => touchpointCount(capability.id) === 0)
    if (orphan) {
      expect(blocksFor(orphan.id)).toHaveLength(0)
      expect(triggersFor(orphan.id)).toHaveLength(0)
    }
  })

  /**
   * The first of the two crossings, and the one that needs touchpoints before
   * it can be stated at all: a capability whose initiative owns one block and
   * whose touchpoints land in another. The availability & readiness agent is
   * the case the owner conversations produced — the question is asked at intake, which
   * is why it belongs to the translation initiative, and every place it is
   * actually needed is a sourcing question, which is where the answer lives.
   *
   * The other crossing, a dependency reaching across an initiative boundary,
   * needs no touchpoints and is pinned in `capabilities.test.ts`.
   */
  test('a capability is needed in a block its own initiative does not own', () => {
    const crossing = capabilities.filter((capability) => {
      if (capability.initiativeIds.length === 0) return false
      const owned = capability.initiativeIds.map((id) => initiativeById(id).primaryBlock)
      const where = blocksFor(capability.id)
      return where.length > 0 && where.every((blockId) => !owned.includes(blockId))
    })
    expect(crossing.map((capability) => capability.id)).toContain('availability-readiness')
  })
})
