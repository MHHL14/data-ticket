import { investmentFor, rankedToBuild, loadBearing, waveFor, waves, unblocked, blockedBy, inheritedPlaces } from './investment'
import { capabilities, capabilitiesToBuild, capabilityById, ownedCapabilities } from '../model/capabilities'

describe('investmentFor', () => {
  test('reports how many places need it, and across how many blocks and triggers', () => {
    const summary = investmentFor('frim-bldm-proposal')
    expect(summary.places).toBeGreaterThan(0)
    expect(summary.blocks.length).toBeGreaterThan(0)
    expect(summary.triggers.length).toBeGreaterThan(0)
  })

  test('names the initiative and owner, or says plainly that nobody owns it', () => {
    expect(investmentFor('agent-orchestration').owners).toHaveLength(0)
    expect(investmentFor('frim-bldm-proposal').owners.length).toBeGreaterThan(0)
  })
})

/**
 * The composition mechanism, exercised against a composition built here.
 *
 * These two tests used to run against the intake scan, which the catalogue
 * described as an orchestration of four agents. It is not one — the owner's
 * own words make it a leaf agent that helps somebody write a request — so no
 * capability in the catalogue is composed of others today, and every test that
 * named one had to be replaced rather than relaxed.
 *
 * The mechanism itself stays, because `composedOf` stays: it is the model's
 * only way of saying a capability is nothing but its parts, and a field with
 * no enforcement behind it is worse than one with dormant enforcement — the
 * next person to add a composition would get something that reports itself
 * startable when there is no work in it to start. Kept, it has to stay under
 * test, and the only honest way to test it without a composition in the
 * catalogue is to hand it one. Both take a real capability and override its
 * parts, because `waveFor` needs an id the waves know.
 */
describe('the composition mechanism, with no composition left in the catalogue', () => {
  const asComposition = (id: string, parts: string[]) => ({ ...capabilityById(id), composedOf: parts })

  test('a composition inherits the places its parts are needed, and never adds them to its own', () => {
    const parts = ['availability-readiness', 'frim-bldm-proposal']
    const composed = asComposition('agent-orchestration', parts)

    expect(inheritedPlaces(composed)).toBe(
      parts.reduce((total, partId) => total + investmentFor(partId).places, 0),
    )
    expect(investmentFor('agent-orchestration').places).toBe(0)
  })

  test('an unbuilt part stands in the way even when it is scheduled earlier, because a composition is nothing but its parts', () => {
    const part = 'structured-lexicon-index'
    expect(waveFor(part)).toBeLessThan(waveFor('agent-orchestration'))
    expect(blockedBy(asComposition('agent-orchestration', [part]))).toContain(part)
  })
})

describe('rankedToBuild', () => {
  test('only lists what has to be built', () => {
    for (const summary of rankedToBuild()) {
      expect(capabilityById(summary.capabilityId).status).toBe('to-build')
    }
  })

  /**
   * ONE FUNCTION, FOUR READERS. "What is still to build" was filtered in four
   * separate places — here, in `unblocked`, in the nav's count and on the
   * architecture drawing — and four expressions of one population agree right
   * up until the day one of them does not. The nav's figure and this list are
   * two clicks apart, so the day they disagree is the day a reader stops
   * believing either.
   */
  test('is the same population the rest of the environment counts', () => {
    expect(rankedToBuild().map((summary) => summary.capabilityId).sort()).toEqual(
      capabilitiesToBuild().map((capability) => capability.id).sort(),
    )
    expect(unblocked().every((summary) => capabilitiesToBuild().some((c) => c.id === summary.capabilityId))).toBe(true)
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

  /**
   * THE ONE FIGURE IN A WAVE'S SENTENCE, AND IT USED TO BE TYPED INTO IT.
   *
   * The first wave's `why` is rendered — a management team reads it off the
   * screen — and it ended *six of the thirteen cannot start without one of
   * them*, both numbers stored. This file's own opening paragraph is that the
   * counted and the estimated must never be allowed to look alike, and a
   * stored count is the worst of both: it reads as counted and behaves as
   * authored, so it goes on being quoted long after the graph underneath it
   * has moved. It is derived now, and this asserts that it still is.
   */
  test('the first wave says how much of the programme rests on it, counted from the graph', () => {
    const foundation = waves[0]!.capabilityIds
    const resting = ownedCapabilities().filter((capability) =>
      capability.dependsOn.some((dependencyId) => foundation.includes(dependencyId)),
    )

    expect(resting.length).toBeGreaterThan(0)
    expect(waves[0]!.why).toContain(`${resting.length} of the ${ownedCapabilities().length} use cases`)
  })

  /**
   * THE ORDERING *INSIDE* A WAVE, WHICH USED TO BE DECORATION AND IS NOW
   * LOAD-BEARING.
   *
   * The test above compares wave numbers, and a wave number is all it can see:
   * four capabilities that all sit in wave 4 satisfy it in any order at all.
   * That was harmless while a wave held at most one dependency edge within
   * itself. The selection changed the shape — the trust-and-evidence wave now
   * holds four of them, the generator before the monitor before the framework,
   * with the stores threaded in — and both the wave's `why` and the comments
   * beside its entries read the array as a sequence: "both of which come before
   * it inside it" is a claim about `indexOf`, not about `waveFor`.
   *
   * So the order is asserted rather than left to whoever next edits the list.
   * A reordering that put the monitoring agent above the generator it reads
   * would leave every wave assertion green and quietly make three sentences
   * false, which is the failure this whole environment argues against.
   *
   * The second assertion is there because the first is vacuously true of a
   * catalogue with no dependency edge inside any wave, and a test that passes
   * by having nothing to check is a test that has stopped watching.
   */
  test('inside a wave, a capability comes after anything in the same wave it depends on', () => {
    const edgesWithin = waves.flatMap((wave) =>
      wave.capabilityIds.flatMap((id) =>
        capabilityById(id).dependsOn.filter((dependencyId) => wave.capabilityIds.includes(dependencyId)),
      ),
    )
    expect(edgesWithin.length).toBeGreaterThan(0)

    for (const wave of waves) {
      wave.capabilityIds.forEach((id, index) => {
        for (const dependencyId of capabilityById(id).dependsOn) {
          const dependencyAt = wave.capabilityIds.indexOf(dependencyId)
          if (dependencyAt === -1) continue

          expect(dependencyAt, `wave ${wave.number}: ${id} depends on ${dependencyId}`).toBeLessThan(index)
        }
      })
    }
  })

  /** Known-empty today, and deliberately so — see `no capability in the catalogue is a composition today`. */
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

  /**
   * This slot used to read `the intake scan is in the last wave, because it
   * needs four others first`. The reason was sound and the thing it was said
   * about was wrong: the intake agent runs no other agent, so nothing holds it
   * at the back of the schedule. It sits with the questions that stop the
   * chain, one wave behind the index it reads, and the last wave is now
   * ambition alone.
   */
  test('the intake agent sits with the questions that stop the chain, not at the back of the schedule', () => {
    expect(waveFor('intake-agent')).toBe(2)
    expect(waveFor('intake-agent')).toBeGreaterThan(waveFor('structured-lexicon-index'))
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
    /*
      Wave 4 is where the same-wave rule now bites: the monitoring agent runs
      the rules the generator writes and compares against the history the
      snapshot store keeps, and all three are scheduled together. It used to be
      the sourcing agreement agent waiting on the structured agreements beside
      it, which the owners did not select — so the agent is startable now, and
      what it is waiting on is on nobody's schedule at all.
    */
    expect(startable).not.toContain('dq-monitoring')
    expect(startable.length).toBeLessThan(waves.flatMap((wave) => wave.capabilityIds).length)
  })

  /**
   * This slot used to read `does not include the intake scan, however much
   * anyone would like it to`, and it asserted four parts standing in its way.
   * There are no parts: the intake agent reads registers and helps a person
   * write a request. It is startable once the lexicon index is scheduled ahead
   * of it, and saying otherwise would be scheduling around a constraint that
   * does not exist. The stricter treatment of parts is still tested — against
   * a composition the test builds, since the catalogue has none.
   */
  test('includes the intake agent, which waits on nothing but the index scheduled ahead of it', () => {
    expect(unblocked().map((summary) => summary.capabilityId)).toContain('intake-agent')
    expect(investmentFor('intake-agent').blockedBy).toHaveLength(0)
  })
})
