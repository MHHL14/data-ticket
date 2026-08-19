import { blocks } from '../model/blocks'
import { capabilities, unownedCapabilities } from '../model/capabilities'
import { initiatives } from '../model/initiatives'
import { touchpointCount } from '../model/touchpoints'
import {
  blocksNoInitiativeCovers,
  crossingsAlreadyRecorded,
  crossingsOfPlace,
  crossingsOfSequence,
  initiativeSummaries,
} from './initiatives'

describe('initiativeSummaries', () => {
  /**
   * This used to end by asserting that some initiative was still at zero
   * places, and the sourcing initiative was that initiative — until the
   * sourcing block was built and its two screens declared what they cannot
   * answer without the golden source and the agreement consistency agent. The
   * assertion was true when it was written and is now false about a better
   * world, so it is restated rather than relaxed: what it was really pinning
   * is that work nobody has declared counts as zero rather than falling out of
   * the sum, and that is still checkable — every initiative owns capabilities
   * no screen has declared, and every total still includes them at zero.
   */
  test('every initiative gets a summary, and undeclared capabilities count zero rather than dropping out', () => {
    const summaries = initiativeSummaries()

    expect(summaries.map((summary) => summary.initiativeId)).toEqual(initiatives.map((initiative) => initiative.id))

    for (const summary of summaries) {
      const owned = capabilities.filter((capability) => capability.initiativeIds.includes(summary.initiativeId))
      const undeclared = owned.filter((capability) => touchpointCount(capability.id) === 0)

      expect(undeclared.length).toBeGreaterThan(0)
      expect(summary.places).toBe(owned.reduce((total, capability) => total + touchpointCount(capability.id), 0))
    }
  })

  test('counts capabilities, what is still to build and the places, from the model', () => {
    for (const summary of initiativeSummaries()) {
      const owned = capabilities.filter((capability) => capability.initiativeIds.includes(summary.initiativeId))

      expect(summary.capabilities).toBe(owned.length)
      expect(summary.toBuild).toBe(owned.filter((capability) => capability.status === 'to-build').length)
      expect(summary.places).toBe(owned.reduce((total, capability) => total + touchpointCount(capability.id), 0))
    }
  })

  /**
   * Every capability of every initiative is accounted for exactly once. A
   * summary that quietly dropped one would understate the initiative that owns
   * it on the one screen a management team reads for who carries what.
   */
  test('the four summaries and the unowned list account for the whole catalogue', () => {
    const owned = initiativeSummaries().reduce((total, summary) => total + summary.capabilities, 0)

    expect(owned + unownedCapabilities().length).toBe(capabilities.length)
  })
})

describe('blocksNoInitiativeCovers', () => {
  test('finds the block that is nobody’s home', () => {
    expect(blocksNoInitiativeCovers()).toEqual(['integration'])
  })

  test('every other block is somebody’s', () => {
    const covered = blocks.map((block) => block.id).filter((id) => !blocksNoInitiativeCovers().includes(id))

    for (const id of covered) {
      expect(initiatives.some((initiative) => initiative.primaryBlock === id)).toBe(true)
    }
  })
})

/**
 * The crossings are the reason this screen is worth building, and they have to
 * be *found* rather than listed. Two were written down in the owner
 * conversations of August 2026; a list would have carried exactly those two
 * forever. Derived, the same rules turn up four more that nobody recorded —
 * including one the brief for this work names as the interesting case: the
 * snapshot store belongs to nobody, and two initiatives are waiting on it.
 */
describe('what the rules find beyond what was written down', () => {
  /**
   * The recorded list is history, never content. Exactly the two agreed with
   * the owners come back marked as agreed, and everything else the rules turn
   * up is marked as new — which is the only claim on this screen a room has not
   * already heard.
   */
  test('exactly the two recorded crossings say they were recorded, and the rest are new', () => {
    const found = [...crossingsOfPlace(), ...crossingsOfSequence()]

    expect(found.filter((crossing) => crossing.recorded)).toHaveLength(crossingsAlreadyRecorded.length)
    expect(found.filter((crossing) => !crossing.recorded).length).toBeGreaterThan(0)
  })
})

describe('crossingsOfPlace', () => {
  test('finds a capability whose places land outside its initiative’s block', () => {
    const found = crossingsOfPlace()

    expect(found.map((crossing) => crossing.capabilityId)).toContain('availability-readiness')

    const availability = found.find((crossing) => crossing.capabilityId === 'availability-readiness')!
    expect(availability.initiativeId).toBe('translation')
    expect(availability.homeBlock).toBe('requirements')
    expect(availability.landsIn).toEqual(['sourcing'])
  })

  test('a crossing is only reported where a place actually lands outside the home block', () => {
    for (const crossing of crossingsOfPlace()) {
      expect(crossing.landsIn.length).toBeGreaterThan(0)
      expect(crossing.landsIn).not.toContain(crossing.homeBlock)
    }
  })
})

describe('crossingsOfSequence', () => {
  test('finds the recorded one — a capability resting on another initiative’s work', () => {
    const impact = crossingsOfSequence().find((crossing) => crossing.dependencyId === 'impact-analysis')

    expect(impact).toBeDefined()
    expect(impact!.ownedBy).toEqual(['lineage'])
    expect(impact!.waiting.map((entry) => entry.capabilityId)).toEqual(['impact-of-sourcing-change'])
  })

  /**
   * The one that is recorded nowhere. It only appears because the rule was
   * written rather than the answers, and it is the sharpest of the three: two
   * initiatives are waiting on something that belongs to no initiative at all.
   */
  test('finds the unrecorded one — two initiatives waiting on work nobody owns', () => {
    const snapshot = crossingsOfSequence().find((crossing) => crossing.dependencyId === 'snapshot-store')

    expect(snapshot).toBeDefined()
    expect(snapshot!.ownedBy).toEqual([])
    expect(new Set(snapshot!.waiting.map((entry) => entry.initiativeId)).size).toBe(2)
  })

  test('the third one is not one of the two anybody wrote down', () => {
    const snapshot = crossingsOfSequence().find((crossing) => crossing.dependencyId === 'snapshot-store')!

    expect(snapshot.recorded).toBe(false)
  })

  test('a dependency is grouped once, however many initiatives are waiting on it', () => {
    const ids = crossingsOfSequence().map((crossing) => crossing.dependencyId)

    expect(new Set(ids).size).toBe(ids.length)
  })

  test('nothing is reported where the waiting capability and its dependency share an initiative', () => {
    for (const crossing of crossingsOfSequence()) {
      for (const entry of crossing.waiting) {
        expect(crossing.ownedBy).not.toContain(entry.initiativeId)
      }
    }
  })
})
