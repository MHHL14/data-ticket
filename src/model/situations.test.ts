import { capabilities } from './capabilities'
import { firstVerb, situationById, situationGroups, situations, situationsIn } from './situations'

describe('the eight situations', () => {
  test('there are eight of them', () => {
    expect(situations).toHaveLength(8)
  })

  /**
   * FOUR, TWO AND TWO, BECAUSE THAT IS HOW THE BANK ITSELF DIVIDES THE WORK.
   *
   * The split is not decoration and it is not an even carve-up. Change is
   * where most of the argument lives — four of the eight — because that is
   * where a demand arrives, a definition gets settled and a source gets
   * agreed. Run is the two things the cycle asks every month. Govern is the
   * two somebody outside the department eventually asks for. A group that
   * quietly emptied, or one that swelled to take everything, would mean the
   * grouping had stopped being the bank's own and started being a filing
   * convenience.
   */
  test('four Change, two Run and two Govern', () => {
    expect(situationsIn('change')).toHaveLength(4)
    expect(situationsIn('run')).toHaveLength(2)
    expect(situationsIn('govern')).toHaveLength(2)
  })

  test('every situation is in one of the three declared groups, and every group is used', () => {
    const declared = situationGroups.map((group) => group.id)
    for (const situation of situations) expect(declared).toContain(situation.group)
    for (const group of declared) expect(situationsIn(group).length).toBeGreaterThan(0)
  })

  test('no two situations share an id', () => {
    expect(new Set(situations.map((situation) => situation.id)).size).toBe(situations.length)
  })

  /**
   * EVERY CHAIN NAMES AGENTS THAT EXIST, AND ONLY AGENTS.
   *
   * A chain is a list of capability ids and nothing stops it naming a register
   * or a precondition — the structured lexicon index is a capability too, and
   * it is not something that takes a turn in front of a person. A situation
   * that named one would draw a step in the chain that no info panel, no
   * progress row and no handover could ever be written for, which is the nav
   * disagreeing with the screen a layer down from the nav.
   */
  test('every chain names capabilities that exist, and every one of them is an agent', () => {
    for (const situation of situations) {
      for (const capabilityId of situation.chain) {
        const capability = capabilities.find((candidate) => candidate.id === capabilityId)
        expect(capability, `${situation.id} names ${capabilityId}`).toBeDefined()
        expect(capability!.kind).toBe('agent')
      }
    }
  })

  /**
   * A CHAIN IS AGENTS WORKING IN TURN, SO ONE AGENT IS NOT A CHAIN.
   *
   * This is the whole reason there are two entrances rather than two lists of
   * the same thing: a situation is several agents handing work to each other
   * with a person deciding in between, and a single agent on its own is the
   * *other* door. A situation that shrank to one step would have quietly moved
   * to the wrong side of that distinction while still carrying a star.
   */
  test('every chain runs at least two agents, and never the same one twice', () => {
    for (const situation of situations) {
      expect(situation.chain.length).toBeGreaterThanOrEqual(2)
      expect(new Set(situation.chain).size).toBe(situation.chain.length)
    }
  })

  /**
   * EIGHT DIFFERENT VERBS, AND THE FIRST WORD CARRIES THE DISTINCTION.
   *
   * A visitor reads a list of eight down the left-hand edge and never gets
   * past the first word of any of them. *Set up* · *Change* · *Source* ·
   * *Define* · *Perform* · *Reconcile* · *Validate* · *Establish* — eight
   * verbs, so the first word alone tells them which one they came for. Two
   * situations both beginning *Change* would need to be read to the end to be
   * told apart, and nobody reads eight titles to the end.
   *
   * It is a design constraint rather than a happy accident of the current
   * wording, which is why it is pinned here rather than left to whoever adds
   * the ninth.
   */
  test('every situation starts with a verb no other situation starts with', () => {
    const verbs = situations.map(firstVerb)
    expect(new Set(verbs).size).toBe(situations.length)
  })

  test('a situation can be found by its id, and an unknown id says so', () => {
    expect(situationById(situations[0]!.id).title).toBe(situations[0]!.title)
    expect(() => situationById('no-such-situation')).toThrow(/no-such-situation/)
  })

  /**
   * The declaration order is the reading order, so the groups do not
   * interleave. The screen renders group by group; a Run situation sitting
   * between two Change ones would put the same heading on the screen twice and
   * make the grouping look like a mistake.
   */
  test('the situations are declared grouped, in the order the groups are declared', () => {
    const order = situations.map((situation) => situationGroups.findIndex((group) => group.id === situation.group))
    expect(order).toEqual([...order].sort((left, right) => left - right))
  })
})
