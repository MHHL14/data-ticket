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
   * THE SAME RESTATEMENT, A SECOND TIME, FOR THE SAME REASON.
   *
   * This once asserted that some initiative was still at zero places, and the
   * sourcing initiative was that initiative — until the sourcing block was
   * built and its two screens declared what they cannot answer without the
   * golden source and the agreement consistency agent. It was restated then to
   * say that *every* initiative still owns capabilities no screen has declared.
   *
   * That has now gone the same way. The Change trigger's third path is a source
   * or entity change, and the capability named "impact of a sourcing change" is
   * that path exactly; declaring anything less on that screen to keep this line
   * green would be under-declaring what the screen genuinely leans on, which is
   * the one thing the whole touchpoint apparatus exists to prevent. The sourcing
   * initiative now has every capability it owns declared somewhere, which is
   * the world getting better rather than the count getting looser.
   *
   * So the claim about *which* initiatives have undeclared work is dropped, and
   * both halves of what this test was actually pinning are kept and made
   * sharper: work nobody has declared still exists, it still counts as zero,
   * and every initiative total is still exactly the sum over what it owns —
   * zeros included rather than silently absent. If undeclared work ever fell
   * out of a sum instead of counting as nought, the second assertion catches it
   * for every initiative, which is what it always did.
   */
  test('every initiative gets a summary, and undeclared capabilities count zero rather than dropping out', () => {
    const summaries = initiativeSummaries()

    expect(summaries.map((summary) => summary.initiativeId)).toEqual(initiatives.map((initiative) => initiative.id))

    const owned = capabilities.filter((capability) => capability.initiativeIds.length > 0)
    expect(owned.filter((capability) => touchpointCount(capability.id) === 0).length).toBeGreaterThan(0)

    for (const summary of summaries) {
      const ownedHere = capabilities.filter((capability) => capability.initiativeIds.includes(summary.initiativeId))
      expect(summary.places).toBe(ownedHere.reduce((total, capability) => total + touchpointCount(capability.id), 0))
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
