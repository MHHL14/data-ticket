import { agents, agentsUnder, listedUnder } from './agents'
import { blocks } from './blocks'
import { capabilities } from './capabilities'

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
