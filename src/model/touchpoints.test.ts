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
   * WHAT A CAPABILITY THE OWNERS DID NOT SELECT TAKES AWAY WITH IT.
   *
   * When the catalogue was cut to the thirteen, every place a dropped
   * capability had been declared at was handed to a survivor, and the total
   * came out at exactly the number it went in at. That is the one outcome the
   * cut could not honestly produce. If the count of places is a fact rather
   * than a claim — and it is the only figure in this model nobody in the room
   * can argue away — then dropping five capabilities has to cost something in
   * it. A total that does not move is a total that was being kept level.
   *
   * Two of the re-homings were the ones that could not be defended. Delivery
   * monitoring watched a delivery series *month after month, with the patterns
   * in it*, and that sentence went nowhere: the agreement agent holds one
   * arrangement across the artefacts it is written in, and nothing in that
   * watches a series, so `entity-drawer:history` — that the same close slips
   * every year — was answered by an agent that has never looked at a second
   * month. `integration-view:lead-time` was worse: how much of a close was
   * spent waiting and how much computing involves no artefact, no signed scope
   * and no agreement at all. It landed on a document-drafting agent because it
   * had nowhere else to go, and it took that agent to eight places and second
   * place in the whole environment on a build the owners sized M.
   *
   * Both screens still draw those figures and both now say plainly that
   * nothing in the catalogue is being built to answer them — the same move the
   * integration block already makes about its missing Run action. The absence
   * is the finding. This pins it, because the cheapest way to make a ranking
   * look healthy is to hand an orphaned question to whichever survivor is
   * nearest.
   */
  test('a question its capability lost is left unanswered rather than re-homed onto a survivor', () => {
    const declared = touchpoints.map((touchpoint) => touchpoint.place)

    for (const abandoned of ['entity-drawer:history', 'integration-view:lead-time']) {
      expect(declared, `${abandoned} was answered by the capability the owners dropped`).not.toContain(abandoned)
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
