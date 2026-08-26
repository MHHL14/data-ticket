import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { AGENT_INFO_HEADINGS, WithinASituation } from './AgentInfo'
import { AgentName } from './icons'
import { agents } from '../model/agents'
import { capabilities, capabilityById, missingRegistersFor, whatItCannotDo, whatItWorksFrom } from '../model/capabilities'
import { registerById } from '../model/registers'
import { bankProfileFields } from '../model/bankProfile'
import { rungByNumber } from '../model/agentLadder'
import { situations } from '../model/situations'
import { situationRunFor } from '../situations'

/**
 * THE PANEL EVERY AGENT CARRIES, AND THE ONE HEADING THAT IS THE POINT OF IT.
 *
 * Six headings, in one order, on all twelve — so that a visitor learns the
 * panel once and reads the other eleven without looking for anything. The last
 * of them, *what it cannot do*, is the boundary of what the agent may claim,
 * and §9 of the design is a list of things this environment may never say. A
 * claim it cannot make is only worth something if it is attached to the agent
 * that would otherwise make it and cannot be left off, so most of what is
 * asked below is asked of **all twelve** rather than of one.
 *
 * **The claims are about content coming out of the model, never about wording.**
 * A test that pinned the sentences would be a copy of `capabilities.ts` in a
 * second file, and the day somebody improved a sentence they would improve it
 * twice. What is pinned is that the panel prints what the model holds: change
 * the model and the panel changes with it, which is the property that makes the
 * boundary trustworthy.
 */

const TWELVE = agents()

function unlock() {
  window.sessionStorage.setItem('fr-data-ecosystem:unlocked', 'yes')
}

/** One agent's name, standing on its own, outside any chain — the shape the agent list draws. */
function name(capabilityId: string) {
  render(<AgentName capabilityId={capabilityId} />)
  return userEvent.setup()
}

/** The same, inside a situation, which is what the shell publishes around a chain. */
function nameWithin(capabilityId: string, situationId: string) {
  render(
    <WithinASituation situationId={situationId}>
      <AgentName capabilityId={capabilityId} />
    </WithinASituation>,
  )
  return userEvent.setup()
}

function info(capabilityId: string) {
  return screen.getByTestId(`agent-info-${capabilityId}`)
}

async function openFor(capabilityId: string, user: ReturnType<typeof userEvent.setup>) {
  await user.click(info(capabilityId))
  return screen.getByRole('dialog')
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('the six headings', () => {
  test.each(TWELVE.map((agent) => [agent.name, agent.id]))(
    '%s carries all six, in the design’s order',
    async (_agentName, id) => {
      const user = name(id)
      const panel = await openFor(id, user)

      const drawn = within(panel)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent)

      expect(drawn).toEqual([...AGENT_INFO_HEADINGS])
    },
  )

  test('the order is the design’s and not this component’s idea of it', () => {
    expect([...AGENT_INFO_HEADINGS]).toEqual([
      'What it does',
      'What it reads',
      'What it needs from you, and why',
      'What it hands on',
      'Where you decide',
      'What it cannot do',
    ])
  })

  /**
   * A HEADING WITH NOTHING UNDER IT IS A HEADING THAT SHOULD NOT BE DRAWN, AND
   * NONE OF THE SIX IS EVER IN THAT STATE.
   *
   * Asked of every heading on every one of the twelve rather than of the one
   * that is famously required, because the six are fixed: if any of them could
   * come back empty, the fixed set is the wrong set. Measured as text under the
   * heading and before the next one, so a section that renders an empty list
   * fails here rather than looking full because the panel around it is.
   */
  test.each(TWELVE.map((agent) => [agent.name, agent.id]))(
    '%s has something to say under every one of them',
    async (_agentName, id) => {
      const user = name(id)
      const panel = await openFor(id, user)

      for (const heading of within(panel).getAllByRole('heading', { level: 3 })) {
        const section = heading.parentElement!
        const body = (section.textContent ?? '').replace(heading.textContent ?? '', '')
        expect(body.trim().length).toBeGreaterThan(20)
      }
    },
  )
})

describe('what it cannot do', () => {
  test.each(TWELVE.map((agent) => [agent.name, agent.id]))(
    '%s states its boundary, and every sentence of it reaches the screen',
    async (_agentName, id) => {
      const user = name(id)
      await openFor(id, user)

      const boundary = screen.getByTestId('agent-info-cannot')
      expect(whatItCannotDo(id).length).toBeGreaterThan(0)
      for (const limit of whatItCannotDo(id)) expect(boundary.textContent).toContain(limit)
    },
  )

  /**
   * IT IS MARKED, AND THE MARK IS NOT COLOUR ALONE.
   *
   * The design says the last heading is highlighted. The highlight is a class
   * this environment already uses for a caveat, and what is asked here is that
   * the section carries it — a section that lost its treatment would still read
   * correctly and would stop being the thing a reader's eye goes to, which is
   * the whole of what "highlighted" was for.
   */
  test('the boundary is marked apart from the other five', async () => {
    const user = name('intake-agent')
    const panel = await openFor('intake-agent', user)

    const boundary = screen.getByTestId('agent-info-cannot')
    expect(boundary.className).toContain('agentinfo__section--boundary')

    const plain = within(panel)
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.parentElement!)
      .filter((section) => section !== boundary)
    for (const section of plain) expect(section.className).not.toContain('boundary')
  })

  /**
   * THE ONE LIMIT NOBODY WROTE DOWN, AND IT IS COUNTED RATHER THAN TYPED.
   *
   * Rung six is changing a register on its own authority and the catalogue does
   * not reach it. The sentence is derived from this agent's own rung, so an
   * agent filed at six would stop being given it instead of going on saying
   * something that had become untrue.
   */
  test.each(TWELVE.map((agent) => [agent.name, agent.id]))(
    '%s closes with the rung nothing in this catalogue reaches',
    async (_agentName, id) => {
      const user = name(id)
      await openFor(id, user)

      const said = screen.getByTestId('agent-info-write-back').textContent ?? ''
      expect(said).toContain(rungByNumber(6).what)
    },
  )
})

describe('what it reads', () => {
  /**
   * A REGISTER THAT DOES NOT EXIST IS MARKED **AND** SAYS WHAT ITS ABSENCE
   * COSTS THIS AGENT.
   *
   * Both halves, because either on its own is the failure. A mark with nothing
   * under it reads as a note to the programme; a consequence with no mark reads
   * as a general complaint about a register that is, as far as the reader can
   * tell, already there.
   */
  test.each(TWELVE.map((agent) => [agent.name, agent.id]))(
    '%s marks every register it reads that is not there, with what that costs it',
    async (_agentName, id) => {
      const user = name(id)
      await openFor(id, user)

      for (const registerId of capabilityById(id).reads) {
        const row = screen.getByTestId(`agent-info-reads-${registerId}`)
        const register = registerById(registerId)
        expect(row.textContent).toContain(register.name)

        if (register.status !== 'to-build') {
          expect(row.textContent).not.toContain('to build')
          expect(screen.queryByTestId(`agent-info-costs-${registerId}`)).toBeNull()
          continue
        }

        expect(row.textContent).toContain('to build')
        const costs = missingRegistersFor(id).find((entry) => entry.registerId === registerId)!
        expect(screen.getByTestId(`agent-info-costs-${registerId}`).textContent).toBe(costs.costs)
      }
    },
  )

  test('every register it reads is named, and no register it does not read is', async () => {
    const user = name('reconciliation-explanation')
    await openFor('reconciliation-explanation', user)

    const rows = within(screen.getByTestId('agent-info-reads')).getAllByRole('listitem')
    expect(rows.length).toBe(capabilityById('reconciliation-explanation').reads.length)
  })
})

describe('what it needs from you, and why', () => {
  /**
   * THE REASON IS THE FIELD'S OWN SENTENCE, WHICH IS WHY IT STOPPED BEING DEAD
   * WEIGHT.
   *
   * `field.why` has been declared on every field since the field model was
   * built and rendered nowhere since the forms were cut, on the stated
   * understanding that this panel is where it lands. This is that landing, and
   * it is asked of every field on every agent that reads it.
   */
  test.each(TWELVE.map((agent) => [agent.name, agent.id]))(
    '%s prints the registered facts that name it, each with the field’s own reason',
    async (_agentName, id) => {
      const user = name(id)
      await openFor(id, user)

      for (const field of bankProfileFields) {
        const row = screen.queryByTestId(`agent-info-needs-${field.id}`)
        if (!field.readBy.includes(id)) {
          expect(row).toBeNull()
          continue
        }

        expect(row!.textContent).toContain(field.label)
        expect(row!.textContent).toContain(field.why)
      }
    },
  )

  test('a field whose answer costs something to get wrong carries its warning here too', async () => {
    const user = name('control-quality-requirements')
    await openFor('control-quality-requirements', user)

    const criticality = bankProfileFields.find((field) => field.id === 'criticality')!
    expect(screen.getByTestId('agent-info-needs-criticality').textContent).toContain(criticality.warning!)
  })

  test.each(TWELVE.map((agent) => [agent.name, agent.id]))(
    '%s also says what it works from that no field names',
    async (_agentName, id) => {
      const user = name(id)
      await openFor(id, user)

      expect(screen.getByTestId('agent-info-works-from').textContent).toBe(whatItWorksFrom(id))
    },
  )

  /**
   * THREE OF THE TWELVE ARE NAMED BY NO REGISTERED FACT AT ALL, AND THE HEADING
   * IS STILL NOT EMPTY.
   *
   * The golden source agent, the physical mapping agent and the lineage agent
   * read none of the eight — which is true and is exactly why the sentence
   * about what an agent works from had to exist. Pinned as a count so that the
   * day one of them gains a field this stops claiming something it has stopped
   * being about.
   */
  test('the three that no registered fact names still answer the heading', async () => {
    const named = TWELVE.filter((agent) => bankProfileFields.some((field) => field.readBy.includes(agent.id)))
    expect(TWELVE.length - named.length).toBe(3)

    for (const agent of TWELVE.filter((candidate) => !named.includes(candidate))) {
      const user = name(agent.id)
      await openFor(agent.id, user)
      expect(screen.queryByTestId('agent-info-needs')).toBeNull()
      expect((screen.getByTestId('agent-info-works-from').textContent ?? '').length).toBeGreaterThan(40)
      cleanup()
    }
  })
})

describe('what it hands on', () => {
  /**
   * WHO TAKES THE WORK ON IS READ OFF THE CHAIN, WHICH IS WHY IT DIFFERS BY
   * SITUATION.
   *
   * The lineage agent is handed the attribute that fell in one chain and is the
   * first step of another. A panel that answered the same way in both would be
   * describing an agent rather than the work it is standing in.
   */
  test('inside a chain it names the agents that take it on, and what they do with it', async () => {
    const user = nameWithin('intake-agent', 'set-up-a-use-case')
    await openFor('intake-agent', user)

    const takers = (situationRunFor('set-up-a-use-case')?.runs.agents ?? []).filter((agent) =>
      (agent.takesFrom ?? []).includes('intake-agent'),
    )
    expect(takers.length).toBeGreaterThan(0)

    const said = screen.getByTestId('agent-info-hands-on').textContent ?? ''
    for (const taker of takers) {
      expect(said).toContain(capabilityById(taker.capabilityId).name)
      expect(said).toContain(taker.doing)
    }
  })

  test('the last step of a chain says nothing takes over from it, rather than drawing an empty list', async () => {
    const chain = situationRunFor('set-up-a-use-case')!.runs.agents
    const last = chain[chain.length - 1]!
    expect(chain.some((agent) => (agent.takesFrom ?? []).includes(last.capabilityId))).toBe(false)

    const user = nameWithin(last.capabilityId, 'set-up-a-use-case')
    await openFor(last.capabilityId, user)

    expect(screen.getByTestId('agent-info-hands-on').textContent).toContain('Nothing takes over from it')
  })

  test('opened outside any chain it answers for every situation the agent stands in', async () => {
    const user = name('lineage-qa')
    await openFor('lineage-qa', user)

    const said = screen.getByTestId('agent-info-hands-on').textContent ?? ''
    const stands = situations.filter((situation) => situation.chain.includes('lineage-qa'))
    expect(stands.length).toBeGreaterThan(1)
    for (const situation of stands) expect(said).toContain(situation.title)
  })

  test('and an agent no chain runs says so rather than showing a hole', async () => {
    expect(situations.some((situation) => situation.chain.includes('pdm-functional-mapping'))).toBe(false)

    const user = name('pdm-functional-mapping')
    await openFor('pdm-functional-mapping', user)

    expect(screen.getByTestId('agent-info-hands-on').textContent).toContain('No situation in this environment runs it')
  })
})

describe('where you decide', () => {
  test.each(TWELVE.map((agent) => [agent.name, agent.id]))(
    '%s names the human decision, with the risk its rung carries',
    async (_agentName, id) => {
      const user = name(id)
      const panel = await openFor(id, user)

      expect(panel.textContent).toContain(capabilityById(id).humanDecision)
      expect(screen.getByTestId('agent-info-rung').textContent).toContain(rungByNumber(capabilityById(id).rung).risk)
    },
  )
})

/**
 * THE CONTENT COMES OUT OF THE MODEL, AND THIS IS THE CLAIM THAT SAYS SO
 * WITHOUT COPYING IT.
 *
 * Everything above asks for one field at a time. This asks the whole of it at
 * once, over all twelve: the purpose, the boundary, what it works from, the
 * human decision and every register's name are strings that live in
 * `capabilities.ts` and `registers.ts`, and every one of them is on the screen.
 * A panel that started composing its own sentences would still pass the
 * individual claims and fail this one the moment it dropped a model string for
 * a better-sounding one of its own.
 */
describe('nothing on the panel is written on the panel', () => {
  test.each(TWELVE.map((agent) => [agent.name, agent.id]))(
    '%s says what the model says about it, all of it',
    async (_agentName, id) => {
      const capability = capabilityById(id)
      const user = name(id)
      const panel = await openFor(id, user)
      const said = panel.textContent ?? ''

      expect(said).toContain(capability.purpose)
      expect(said).toContain(capability.humanDecision)
      expect(said).toContain(whatItWorksFrom(id))
      for (const limit of whatItCannotDo(id)) expect(said).toContain(limit)
      for (const registerId of capability.reads) expect(said).toContain(registerById(registerId).name)
      for (const entry of missingRegistersFor(id)) expect(said).toContain(entry.costs)
    },
  )
})

describe('the ⓘ, and where it is drawn', () => {
  test.each(TWELVE.map((agent) => [agent.name, agent.id]))('%s carries one wherever its name stands', (_a, id) => {
    name(id)
    expect(info(id)).toBeInTheDocument()
  })

  /**
   * THE SEVEN THAT ARE NOT AGENTS CARRY NONE, FOR THE REASON THEY CARRY NO
   * ROBOT.
   *
   * A register does not do anything, needs nothing from anybody and has no
   * boundary to state; a panel on one would have six headings and no answers.
   */
  test.each(
    capabilities.filter((capability) => !TWELVE.includes(capability)).map((capability) => [capability.name, capability.id]),
  )('%s is not an agent, and carries none', (_a, id) => {
    render(<AgentName capabilityId={id} />)
    expect(screen.queryByTestId(`agent-info-${id}`)).toBeNull()
  })

  /**
   * A NAME THAT IS ALREADY INSIDE SOMEBODY ELSE'S CONTROL CANNOT CARRY ONE, AND
   * SAYS SO AT THE CALL SITE.
   *
   * Four screens put a whole row inside a button of their own, and a button
   * inside a button is invalid markup no browser resolves the way either party
   * meant. The panel is reachable from those rows by the route those rows are
   * already for.
   */
  test('a bare name carries no ⓘ and keeps its robot', () => {
    render(<AgentName capabilityId="intake-agent" bare />)
    expect(screen.queryByTestId('agent-info-intake-agent')).toBeNull()
    expect(screen.getByRole('img', { name: 'Agent' })).toBeInTheDocument()
  })

  test('nor does a name that is already the way through to the capability', () => {
    render(<AgentName capabilityId="intake-agent" onOpenCapability={vi.fn()} />)
    expect(screen.queryByTestId('agent-info-intake-agent')).toBeNull()
  })

  test('the mark says which agent it is about, so a listener moving between controls is told', () => {
    name('lineage-qa')
    expect(
      screen.getByRole('button', { name: 'What Lineage Q&A agent needs, and what it cannot do' }),
    ).toBeInTheDocument()
  })
})

/**
 * IT IS A DIALOG, AND IT BEHAVES LIKE ONE.
 *
 * The drawers in this environment are deliberately not modal — they sit beside
 * a list. This one is over the page, and a reader who tabs out of it while it
 * covers what they were reading has lost the page. So: the role, the focus
 * moving in, the focus staying in, escape closing it, and the focus coming back
 * to the mark it was opened from. This environment has been through a keyboard
 * pass and these are its own patterns.
 */
describe('the panel as a dialog', () => {
  test('it is a modal dialog, named for the agent it is about', async () => {
    const user = name('golden-source')
    const panel = await openFor('golden-source', user)

    expect(panel).toHaveAttribute('aria-modal', 'true')
    expect(panel).toHaveAccessibleName('Agent Golden source agent')
  })

  test('opening it moves the focus into it', async () => {
    const user = name('golden-source')
    const panel = await openFor('golden-source', user)

    expect(panel.contains(document.activeElement)).toBe(true)
  })

  test('escape closes it and puts the focus back on the mark it was opened from', async () => {
    const user = name('golden-source')
    await openFor('golden-source', user)

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(info('golden-source')).toHaveFocus()
  })

  test('so does the close button', async () => {
    const user = name('golden-source')
    const panel = await openFor('golden-source', user)

    await user.click(within(panel).getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(info('golden-source')).toHaveFocus()
  })

  test('the focus stays inside while it is open', async () => {
    const user = name('golden-source')
    const panel = await openFor('golden-source', user)

    await user.tab()
    expect(panel.contains(document.activeElement)).toBe(true)

    await user.tab()
    expect(panel.contains(document.activeElement)).toBe(true)

    await user.tab({ shift: true })
    await user.tab({ shift: true })
    expect(panel.contains(document.activeElement)).toBe(true)
  })

  /**
   * AND ESCAPE BELONGS TO THE PANEL RATHER THAN TO WHAT IS BEHIND IT.
   *
   * The application binds escape on the window to close an open drawer. A panel
   * opened from a name inside a drawer would otherwise close both at once, and
   * a reader who pressed escape to dismiss a pop-up would lose the screen they
   * were reading. The key is taken in the capture phase so that the topmost
   * thing gets it, which is what a reader means by it.
   */
  test('escape inside the panel does not also close the drawer behind it', async () => {
    unlock()
    window.location.hash = '#/to-be-built?sel=lineage-qa'
    const user = userEvent.setup()
    render(<App />)

    const drawer = screen.getByRole('complementary', { name: capabilityById('lineage-qa').name })
    await user.click(within(drawer).getByTestId('agent-info-lineage-qa'))
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('complementary', { name: capabilityById('lineage-qa').name })).toBeInTheDocument()
  })
})

/**
 * ALL FOUR PLACES AN AGENT IS NAMED, DRIVEN RATHER THAN ASSERTED.
 *
 * §3 says the ⓘ is beside an agent's name in the chain, in the agent list, in
 * the progress rows and under every result. Three of those four only exist part
 * of the way through a run, so the run is actually started here — a claim that
 * the panel opens from the progress rows is worth nothing if the progress rows
 * were never on the screen.
 */
describe('the four places it opens from', () => {
  async function arrive(hash: string) {
    unlock()
    window.localStorage.clear()
    window.location.hash = hash
    const user = userEvent.setup()
    render(<App />)
    return user
  }

  test('the chain, where the agents that will work on this are named', async () => {
    const user = await arrive('#/situations?sel=perform-a-quality-check')

    const chain = screen.getByTestId('action-stage-question')
    await user.click(within(chain).getByTestId('agent-info-dq-monitoring'))

    expect(screen.getByRole('dialog')).toHaveAccessibleName(`Agent ${capabilityById('dq-monitoring').name}`)
  })

  test('the agent list', async () => {
    const user = await arrive('#/agents')

    await user.click(screen.getByTestId('agent-info-golden-source'))

    expect(screen.getByRole('dialog')).toHaveAccessibleName(`Agent ${capabilityById('golden-source').name}`)
  })

  /**
   * The agents take their turns on a timer, so the two places that only exist
   * once a run is under way are actually run: the clock is driven rather than
   * waited on, and the click is fired directly because a user-event with a
   * delay of its own and a fake clock argue with each other.
   */
  function start(turns: number) {
    vi.useFakeTimers()
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /Perform a data quality check/ }))
    })
    for (let turn = 0; turn < turns; turn += 1) act(() => vi.advanceTimersByTime(700))
  }

  test('the progress rows, while the agents are running', async () => {
    await arrive('#/situations?sel=perform-a-quality-check')
    start(1)

    const step = screen.getByTestId('agent-step-dq-monitoring')
    act(() => {
      fireEvent.click(within(step).getByTestId('agent-info-dq-monitoring'))
    })

    expect(screen.getByRole('dialog')).toHaveAccessibleName(`Agent ${capabilityById('dq-monitoring').name}`)
  })

  test('and under the result, where the answer says who produced it', async () => {
    await arrive('#/situations?sel=perform-a-quality-check')
    start(5)

    const answer = screen.getByTestId('action-stage-results')
    act(() => {
      fireEvent.click(within(answer).getAllByTestId('agent-info-dq-monitoring')[0]!)
    })

    expect(screen.getByRole('dialog')).toHaveAccessibleName(`Agent ${capabilityById('dq-monitoring').name}`)
  })

  /**
   * AND THE CHAIN AS IT IS DRAWN ON THE LIST OF SITUATIONS, WHICH IS THE SAME
   * NAME IN A FIFTH PLACE.
   *
   * §3 names four places and the rule is *everywhere the name stands*, which is
   * why the ⓘ is drawn by the component every name comes through rather than
   * added per screen. This is the screen that proves the difference: nobody
   * added anything to it, and the same agent named in three of the eight chains
   * opens a panel from each of them that answers for the chain it was opened in.
   */
  test('the chain as it is drawn on the list of eight', async () => {
    const user = await arrive('#/situations')

    const chain = screen.getByTestId('chain-establish-lineage')
    await user.click(within(chain).getByTestId('agent-info-lineage-qa'))

    const said = screen.getByTestId('agent-info-hands-on').textContent ?? ''
    const takers = (situationRunFor('establish-lineage')?.runs.agents ?? []).filter((agent) =>
      (agent.takesFrom ?? []).includes('lineage-qa'),
    )
    expect(takers.length).toBeGreaterThan(0)
    for (const taker of takers) expect(said).toContain(capabilityById(taker.capabilityId).name)
    for (const elsewhere of situations.filter(
      (situation) => situation.id !== 'establish-lineage' && situation.chain.includes('lineage-qa'),
    )) {
      expect(said).not.toContain(elsewhere.title)
    }
  })

  /**
   * AND THE PANEL OPENED FROM A CHAIN KNOWS WHICH CHAIN IT IS IN, WITHOUT THE
   * SHELL HAVING BEEN TOLD WHICH ACTION IT IS DRAWING.
   *
   * The situation reaches the panel as context. What is checked is the
   * consequence: the same agent, opened from inside one situation, answers
   * *what it hands on* for that situation and not for all eight.
   */
  test('it answers for the chain it was opened inside', async () => {
    const user = await arrive('#/situations?sel=perform-a-quality-check')

    const chain = screen.getByTestId('action-stage-question')
    await user.click(within(chain).getByTestId('agent-info-lineage-qa'))

    const said = screen.getByTestId('agent-info-hands-on').textContent ?? ''
    const elsewhere = situations.filter(
      (situation) => situation.id !== 'perform-a-quality-check' && situation.chain.includes('lineage-qa'),
    )
    expect(elsewhere.length).toBeGreaterThan(0)
    for (const situation of elsewhere) expect(said).not.toContain(situation.title)
  })
})
