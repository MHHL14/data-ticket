import { agents, agentsUnder, listedUnder, whatYouDoWith } from './agents'
import { blocks } from './blocks'
import { capabilities, capabilityById } from './capabilities'

describe('the twelve agents', () => {
  test('there are twelve of them', () => {
    expect(agents()).toHaveLength(12)
  })

  /**
   * THE TWELVE ARE COUNTED OUT OF THE CATALOGUE, NEVER LISTED A SECOND TIME.
   *
   * A second list of agent ids kept beside `capabilities.ts` would be a second
   * place the twelve are written down, and the day one of them is renamed or
   * dropped the two would disagree in silence — which is the failure this whole
   * environment argues against, and the one Task 1 of this plan has just
   * finished paying for once.
   */
  test('they are exactly the capabilities the catalogue files as agents', () => {
    const filed = capabilities.filter((capability) => capability.kind === 'agent').map((capability) => capability.id)
    expect(agents().map((agent) => agent.id)).toEqual(filed)
  })

  /**
   * ONE INTEGRATED WORKFLOW IS NOT A ROW, AND THAT IS DELIBERATE.
   *
   * It is one of the thirteen use cases the owners selected, so it is in the
   * catalogue — and it is not something a visitor clicks. It is the
   * environment itself: the chains, the handovers and the decisions in
   * between. Drawn as a thirteenth agent beside the twelve it would read as
   * one more thing you could run, which would leave a visitor looking for the
   * screen where you run the whole department.
   */
  test('the integrated workflow is in the catalogue and is not one of the twelve', () => {
    expect(capabilities.map((capability) => capability.id)).toContain('one-integrated-workflow')
    expect(agents().map((agent) => agent.id)).not.toContain('one-integrated-workflow')
  })

  /**
   * THE FOUR BLOCKS STOPPED BEING NAVIGATION AND BECAME THESE HEADINGS.
   *
   * Which is only worth doing if the four headings between them account for
   * every agent exactly once. A block with nothing under it would be a heading
   * over an empty space, and an agent under two would be a visitor counting
   * thirteen in a list of twelve.
   */
  test('every agent is listed under exactly one block, and every block has agents under it', () => {
    const grouped = blocks.flatMap((block) => agentsUnder(block.id))
    expect(grouped.map((agent) => agent.id).sort()).toEqual(agents().map((agent) => agent.id).sort())
    for (const block of blocks) expect(agentsUnder(block.id).length).toBeGreaterThan(0)
  })

  test('every agent names a block that exists', () => {
    for (const agent of agents()) {
      expect(blocks.map((block) => block.id)).toContain(listedUnder(agent.id))
    }
  })

  test('asking for the block of something that is not one of the twelve says so', () => {
    expect(() => listedUnder('one-integrated-workflow')).toThrow(/one-integrated-workflow/)
  })
})

/**
 * THE SECOND COLUMN OF THE AGENT LIST, AND WHY IT IS NOT `purpose` CUT SHORT.
 *
 * `purpose` says what a capability *is*, at length, for a room deciding
 * whether to fund it. This says what a person *does* with it, in one line, on
 * a list they are choosing from — so it is in the imperative and it starts
 * with a verb. The two are different sentences about the same thing, and the
 * tests below pin the difference rather than the wording, so that an owner
 * rewording their own line does not break anything and a line quietly
 * replaced by the investment sentence does.
 */
describe('what you do with each agent', () => {
  test('every one of the twelve carries a line, and every line is different', () => {
    const lines = agents().map((agent) => whatYouDoWith(agent.id))

    expect(lines).toHaveLength(agents().length)
    expect(new Set(lines).size).toBe(lines.length)
  })

  /**
   * The imperative is the whole point of the column. *Find the authoritative
   * source of a datum* is something a reader can decide they want; *proposes
   * the authoritative register with its reasoning* is a description of a
   * product. A line that had drifted into the third person would still read
   * well and would have stopped doing the job.
   */
  test('every line starts with a verb in the imperative, not with a description of the agent', () => {
    for (const agent of agents()) {
      const line = whatYouDoWith(agent.id)
      const first = line.split(' ')[0] ?? ''

      expect(first).toMatch(/^[A-Z][a-z]+$/)
      expect(first).not.toMatch(/s$/)
    }
  })

  /**
   * One line on one row. The screen puts it in a column beside the name and
   * lives or dies on all twelve rows being the same height, so the constraint
   * is on the sentence rather than on the stylesheet.
   */
  test('every line is one clause — no full stop, no semicolon, and short enough for a row', () => {
    for (const agent of agents()) {
      const line = whatYouDoWith(agent.id)

      expect(line).not.toMatch(/[.;]/)
      expect(line.length).toBeLessThanOrEqual(60)
    }
  })

  test('it is a different sentence from the investment case, not the same one abbreviated', () => {
    for (const agent of agents()) {
      expect(capabilityById(agent.id).purpose).not.toContain(whatYouDoWith(agent.id))
    }
  })

  /**
   * SEVEN OF THE NINETEEN CARRY NO LINE, AND THE BLANK IS THE STATEMENT.
   *
   * The five registers and agent orchestration are the shared preconditions —
   * built, read, and never something a person does anything with directly —
   * and *one integrated workflow* is deliberately not a thing you click. A
   * line invented for any of them would sit on no screen and would make the
   * twelve genuine ones indistinguishable from seven authored ones.
   */
  test('nothing that is not an agent carries one', () => {
    const notAgents = capabilities.filter((capability) => capability.kind !== 'agent')

    expect(notAgents.length).toBeGreaterThan(0)
    for (const capability of notAgents) expect(capability.whatYouDoWithIt).toBeUndefined()
  })
})
