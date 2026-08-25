import { blocks } from '../model/blocks'
import { capabilities, capabilityById, unownedCapabilities } from '../model/capabilities'
import { initiatives } from '../model/initiatives'
import { touchpointCount } from '../model/touchpoints'
import {
  blocksNoInitiativeCovers,
  crossingsOfPlace,
  crossingsOfSequence,
  initiativeSummaries,
  recordedCrossingCount,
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
   *
   * AND THEN IT WENT THE SAME WAY A THIRD TIME, WHICH IS THE POINT.
   *
   * The catalogue was cut from thirty entries to twenty use cases and five
   * shared preconditions, and then to the thirteen and six the owners actually
   * selected. After both cuts every one of the thirteen is declared somewhere.
   * Nothing an owner carries stands at zero any more. The assertion
   * that *owned* work is still undeclared could only be satisfied by putting a
   * capability back or by taking a declaration away, and both would be the
   * catalogue lying to keep a test green.
   *
   * What survives is the invariant the test exists for — a zero counts rather
   * than dropping out of a sum — and it is now asserted where the zero actually
   * is: agent orchestration, which nothing has reached for yet and which nobody
   * owns. That the last undeclared thing in the catalogue is one of the five
   * with no name beside it is not a coincidence worth hiding.
   */
  test('every initiative gets a summary, and an undeclared capability counts zero rather than dropping out', () => {
    const summaries = initiativeSummaries()

    expect(summaries.map((summary) => summary.initiativeId)).toEqual(initiatives.map((initiative) => initiative.id))

    const undeclared = capabilities.filter((capability) => touchpointCount(capability.id) === 0)
    expect(undeclared.length).toBeGreaterThan(0)
    expect(undeclared.every((capability) => unownedCapabilities().includes(capability))).toBe(true)

    for (const summary of summaries) {
      const ownedHere = capabilities.filter((capability) => capability.initiativeIds.includes(summary.initiativeId))
      expect(summary.places).toBe(ownedHere.reduce((total, capability) => total + touchpointCount(capability.id), 0))
      expect(summary.capabilities).toBe(ownedHere.length)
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
 * forever, and one of the two did not survive the selection — what it rested
 * on is not being built by anybody, which is a hole rather than a crossing.
 * Derived, the same rules go on turning up several nobody recorded, including
 * the case the brief for this work names: a register that belongs to no
 * initiative with two initiatives waiting on it.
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

    expect(found.filter((crossing) => crossing.recorded)).toHaveLength(recordedCrossingCount())
    expect(found.filter((crossing) => !crossing.recorded).length).toBeGreaterThan(0)
  })

  /**
   * The label is per kind, and this is the case that proved it has to be.
   *
   * The availability agent is the crossing of place the owners agreed on. Once
   * the structured lexicon index became a shared precondition belonging to
   * nobody, that same agent gained a crossing of *sequence* — it cannot be
   * finished without work no initiative owns. Nobody agreed that one; nobody
   * had noticed it. Under a flat list of recorded ids it would have arrived on
   * the screen wearing "agreed with the owners in August", which is the one
   * thing this section must never do.
   */
  test('a capability recorded for one kind of crossing does not claim the label for the other', () => {
    const sequence = crossingsOfSequence().find((crossing) => crossing.dependencyId === 'structured-lexicon-index')

    expect(sequence).toBeDefined()
    expect(sequence!.waiting.map((entry) => entry.capabilityId)).toContain('availability-readiness')
    expect(sequence!.recorded).toBe(false)

    expect(crossingsOfPlace().find((crossing) => crossing.capabilityId === 'availability-readiness')!.recorded).toBe(
      true,
    )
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
  /**
   * THE RECORDED ONE IS NOT HERE ANY MORE, AND THAT IS THE ASSERTION.
   *
   * The owners recorded one crossing of sequence in August: the impact of a
   * sourcing change rested on the lineage initiative's impact analysis, so the
   * sourcing owner could not deliver her own use case alone. Impact analysis
   * was not selected. The rule finds nothing here now — correctly, because
   * there is no second initiative on the far end of it — and what the
   * capability actually waits on is recorded where the consequence is felt, on
   * the capability, as an unbuilt dependency.
   *
   * Asserted rather than deleted, because the tempting repair is to give that
   * agent a dependency on the lineage MVP so the crossing comes back. The MVP
   * answers questions and does not compute a blast radius; the crossing would
   * be a screen offering a room somebody to go and talk to who cannot help.
   */
  test('the crossing the owners recorded is gone, because what it waited on is nobody’s work now', () => {
    const waiting = crossingsOfSequence().flatMap((crossing) => crossing.waiting.map((entry) => entry.capabilityId))
    expect(waiting).not.toContain('impact-of-sourcing-change')

    expect(capabilityById('impact-of-sourcing-change').unbuiltDependencies).toHaveLength(1)

    /*
      And nothing here points at a capability that is not there. The tempting
      way to write the line above is to name the dependency that left the
      catalogue and assert it is absent — which puts a dead id back in the
      source tree, where `capabilities.test.ts` scans for exactly that. Every
      id this list produces has to resolve, which is the same claim made
      without naming a ghost.
    */
    for (const crossing of crossingsOfSequence()) {
      expect(() => capabilityById(crossing.dependencyId)).not.toThrow()
    }
  })

  /**
   * The one that is recorded nowhere. It only appears because the rule was
   * written rather than the answers, and it is the sharpest of them: two
   * initiatives are waiting on something that belongs to no initiative at all.
   *
   * It used to be the snapshot store, and the selection moved it. The
   * reconciliation agent went to the control owners, so both of the snapshot
   * store's dependants now sit under one initiative — while the policy index
   * arrived underneath two agents of one owner and one of another, which is
   * the same finding on a register nobody had heard of a month ago.
   */
  test('finds the unrecorded one — two initiatives waiting on work nobody owns', () => {
    const index = crossingsOfSequence().find((crossing) => crossing.dependencyId === 'structured-policy-index')

    expect(index).toBeDefined()
    expect(index!.ownedBy).toEqual([])
    expect(new Set(index!.waiting.map((entry) => entry.initiativeId)).size).toBe(2)
  })

  test('and it is not one anybody wrote down', () => {
    const index = crossingsOfSequence().find((crossing) => crossing.dependencyId === 'structured-policy-index')!

    expect(index.recorded).toBe(false)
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
