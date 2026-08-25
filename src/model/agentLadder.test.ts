import { RETRIEVE, WRITE_BACK, ladder, rungByNumber } from './agentLadder'
import { capabilities } from './capabilities'
import { touchpointCount } from './touchpoints'

describe('the agent ladder', () => {
  test('has six rungs, numbered one to six with nothing skipped', () => {
    expect(ladder.map((entry) => entry.rung)).toEqual([1, 2, 3, 4, 5, 6])
  })

  /**
   * A number on its own says nothing about what could go wrong with it, and a
   * ladder drawn 1 to 6 invites the reading that 6 is the good end. Every rung
   * carries the sentence that says why it is riskier than the one below, and
   * the sentence is the content — this pins that none of them is a stub.
   */
  test('every rung says in words what its risk is', () => {
    for (const entry of ladder) {
      expect(entry.risk.length, `rung ${entry.rung}`).toBeGreaterThan(60)
      expect(entry.what.length, `rung ${entry.rung}`).toBeGreaterThan(10)
      expect(entry.name.length, `rung ${entry.rung}`).toBeGreaterThan(2)
    }
  })

  test('every capability carries a rung on the ladder', () => {
    for (const capability of capabilities) {
      expect(() => rungByNumber(capability.rung), capability.id).not.toThrow()
    }
  })

  /**
   * THE ANSWER TO THE FIRST QUESTION A SCEPTICAL ROOM ASKS.
   *
   * *Does any of this change anything by itself?* Nothing here does. The top
   * rung is empty on purpose, and the emptiness is the design rather than a
   * stage the work has not reached — so it is asserted here, in the model,
   * before any screen gets to say it.
   */
  test('the top rung is empty: nothing writes back to a register on its own authority', () => {
    expect(capabilities.filter((capability) => capability.rung === WRITE_BACK)).toHaveLength(0)
    expect(rungByNumber(WRITE_BACK).risk).toMatch(/empty|nothing here/i)
  })

  test('every other rung carries something, so the empty one is a statement rather than a sparse table', () => {
    for (const entry of ladder.filter((candidate) => candidate.rung !== WRITE_BACK)) {
      expect(
        capabilities.filter((capability) => capability.rung === entry.rung),
        `rung ${entry.rung} — ${entry.name}`,
      ).not.toHaveLength(0)
    }
  })

  /**
   * The claim the ladder exists to make without anybody saying it: retrieving —
   * the rung where nothing is proposed, nothing is drafted and nothing is
   * changed — is where more of what this environment needs sits than on any
   * other rung, and it is also the cheapest to build and the one a supervisor
   * asks fewest questions about. Counted rather than asserted in prose, on the
   * one figure in this model that is a fact: the places the screens declare.
   *
   * IT USED TO READ *THE BOTTOM TWO RUNGS CARRY MOST OF IT*, AND THE SELECTION
   * IS WHY IT DOES NOT SAY SO ANY MORE.
   *
   * Coverage analysis compared and did nothing else — set arithmetic over
   * registers the bank already keeps, needed in seven places. Delivery
   * monitoring compared and did nothing else, in four more. Their owners
   * folded coverage analysis into a control framework that also *drafts* an
   * evidence pack a supervisor reads, and the cut handed delivery monitoring's
   * places to an agreement agent that writes a change through three documents.
   * A capability is filed at the deepest rung it reaches, so those places
   * moved up the ladder in decisions that were not about risk at all, and the
   * bottom two rungs came out one place short of a majority.
   *
   * ALL FOUR OF DELIVERY MONITORING'S HAVE SINCE GONE RATHER THAN MOVED, AND
   * THE ARITHMETIC IS WORTH FOLLOWING.
   *
   * Watching a series month after month, instrumenting a close, and reading an
   * arrival against the scope it was signed for are not things the agreement
   * agent does. The owners had modelled that work as a capability of its own
   * and then not selected it, so all four places asking for it are declared
   * nowhere now — see `touchpoints.test.ts`. Seven places moved up the ladder
   * rather than eleven, out of fifty-seven rather than sixty-one, and the
   * bottom two rungs hold a majority with a place to spare: thirty of
   * fifty-seven.
   *
   * A MAJORITY RATHER THAN HALF, AND THE CONVENTION IS PICKED ON PURPOSE.
   *
   * Thirty of sixty-one is half a place short of half and one place short of a
   * majority, and the two readings put a different sign in front of the same
   * figure — which is how the paragraph above once said *short of half* about
   * one line and *over half* about the next. Half is arithmetic. A majority is
   * the claim somebody would actually make out loud about a ranking, and it is
   * the harder of the two to hold, so both sentences above are written in it.
   *
   * Which is also why the assertion below is still the one it was: a majority
   * that three further declarations anywhere above rung 2 would take away is
   * not a sentence to put in front of a management team, and loosening or
   * tightening a comparison to track a figure across that line is how a test
   * stops meaning anything.
   *
   * The claim that survived is pinned instead — and certainly rather than
   * filing either capability at its shallower half, which is what the ladder
   * exists to stop anybody doing. Retrieving carries more than any other rung,
   * by a wide margin, and that is the sentence a room needs.
   */
  test('more of what the environment needs sits on the rung that changes nothing than on any other', () => {
    const places = (rung: number) =>
      capabilities
        .filter((capability) => capability.rung === rung)
        .reduce((total, capability) => total + touchpointCount(capability.id), 0)

    const others = ladder.filter((entry) => entry.rung !== RETRIEVE).map((entry) => places(entry.rung))

    expect(places(RETRIEVE)).toBeGreaterThan(Math.max(...others))
  })

  /**
   * The fold's own consequence, on the ladder this time. Conflict detection is
   * a rung 2 behaviour — it points, it does not assert — and it sits inside a
   * rung 3 capability, because the agent that compares is the agent that
   * proposes. The rung is the deepest reach, never the shallowest, or a
   * capability could be filed under the safest thing it happens to do.
   */
  test('a capability is filed at the deepest rung it reaches, not the shallowest', () => {
    const frim = capabilities.find((capability) => capability.id === 'frim-bldm-proposal')!

    expect(frim.rung).toBe(3)
    expect(frim.purpose).toMatch(/resembles/i)
  })
})
