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
   * ALL FOUR OF DELIVERY MONITORING'S PLACES WENT, AND THEY WENT IN TWO
   * PASSES, BECAUSE ONLY TWO OF THEM LOOKED WRONG AT FIRST.
   *
   * The first two were indefensible on sight. Delivery monitoring watched a
   * delivery series *month after month, with the patterns in it*, and that
   * sentence went nowhere: the agreement agent holds one arrangement across
   * the artefacts it is written in, and nothing in that watches a series, so
   * `entity-drawer:history` — that the same close slips every year — was
   * answered by an agent that has never looked at a second month.
   * `integration-view:lead-time` was worse: how much of a close was spent
   * waiting and how much computing involves no artefact, no signed scope and
   * no agreement at all. It landed on a document-drafting agent because it had
   * nowhere else to go.
   *
   * The other two are the ones worth reading, because they read as defensible
   * and that is what made them expensive. A delivery arriving short of the
   * scope it was signed for (`sourcing-view:delivery`) and what turned up
   * against what was promised for a period (`run-view:arrivals`) really are
   * the agreement one step later in time, which is why the agreement agent's
   * purpose grew a clause to hold them. But the owners had already modelled
   * that work as a capability of its own, and then did not select it.
   * Crediting half of a dropped capability to a survivor took an agent that
   * had declared three places of its own to eight — four of them delivery
   * monitoring's — and near the top of the most-needed list, on a build its
   * owner sized M and on scope nobody signed off. Drop has to mean drop, and
   * the count has to feel it.
   *
   * All four figures are still drawn, and each of the four screens now says
   * plainly that nothing on the selected list answers the question under it —
   * the same move the integration block already makes about its missing Run
   * action. The absence is the finding. This pins it, because the cheapest way
   * to make a ranking look healthy is to hand an orphaned question to
   * whichever survivor is nearest.
   */
  test('a question its capability lost is left unanswered rather than re-homed onto a survivor', () => {
    const declared = touchpoints.map((touchpoint) => touchpoint.place)

    const abandoned = [
      'entity-drawer:history',
      'integration-view:lead-time',
      'sourcing-view:delivery',
      'run-view:arrivals',
    ]

    for (const place of abandoned) {
      expect(declared, `${place} was answered by the capability the owners dropped`).not.toContain(place)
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
