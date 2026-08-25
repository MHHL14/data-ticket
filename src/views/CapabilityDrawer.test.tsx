import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CapabilityDrawer } from './CapabilityDrawer'
import { registerById } from '../model/registers'
import { capabilityById } from '../model/capabilities'
import { WRITE_BACK, rungByNumber } from '../model/agentLadder'
import { investmentFor } from '../derive/investment'

describe('CapabilityDrawer', () => {
  test('says what it does in one sentence', () => {
    render(<CapabilityDrawer capabilityId="frim-bldm-proposal" onClose={() => {}} onOpen={() => {}} />)
    expect(screen.getByTestId('purpose')).toHaveTextContent(capabilityById('frim-bldm-proposal').purpose)
  })

  test('shows effort and benefit relative to the others, not as a bare letter', () => {
    render(<CapabilityDrawer capabilityId="frim-bldm-proposal" onClose={() => {}} onOpen={() => {}} />)
    expect(screen.getByTestId('build-bar')).toHaveAttribute('aria-valuenow')
    expect(screen.getByTestId('materiality-bar')).toHaveAttribute('aria-valuenow')
  })

  test('the count is presented as counted and the sizes as estimated', () => {
    render(<CapabilityDrawer capabilityId="frim-bldm-proposal" onClose={() => {}} onOpen={() => {}} />)
    expect(screen.getByTestId('places')).toHaveTextContent(/counted/i)
    expect(screen.getByTestId('estimates')).toHaveTextContent(/estimate/i)
  })

  test('lists what it reads, with the registers that do not exist marked', () => {
    render(<CapabilityDrawer capabilityId="frim-bldm-proposal" onClose={() => {}} onOpen={() => {}} />)
    expect(screen.getAllByText('to build').length).toBeGreaterThan(0)
  })

  test('names where the person decides', () => {
    render(<CapabilityDrawer capabilityId="frim-bldm-proposal" onClose={() => {}} onOpen={() => {}} />)
    expect(screen.getByTestId('human-decision')).toBeInTheDocument()
  })

  /**
   * WHAT THE SELECTION COST, ON THE SCREEN SOMEBODY ACTUALLY ARRIVES ON.
   *
   * Two of the thirteen were selected and the thing underneath them was not,
   * and a room approving thirteen use cases has to be able to see that two of
   * them will arrive doing less than the sentence at the top of this panel
   * promises. It is drawn in the section that answers *what has to come
   * first*, because that is the question, and the answer is that one of the
   * things that has to come first is not going to.
   *
   * Three properties, and all three are the point rather than the decoration:
   * the missing thing is named, what its absence costs is stated in terms of
   * the work rather than as a risk, and it is not a link — there is no panel
   * to go to, and a dead control here would be the environment offering a way
   * through to something nobody is building.
   */
  test('a capability standing on ground nobody is building says so, naming it and what it costs', () => {
    render(<CapabilityDrawer capabilityId="sourcing-agreement-consistency" onClose={() => {}} onOpen={() => {}} />)
    const missing = capabilityById('sourcing-agreement-consistency').unbuiltDependencies[0]!

    const panel = screen.getByTestId('unbuilt-dependencies')
    expect(panel).toHaveTextContent(missing.name)
    expect(panel).toHaveTextContent(missing.costs)
    expect(panel).toHaveTextContent(/not selected/i)
    expect(within(panel).queryAllByRole('button')).toHaveLength(0)
  })

  test('the other one says what a blast radius it cannot compute costs', () => {
    render(<CapabilityDrawer capabilityId="impact-of-sourcing-change" onClose={() => {}} onOpen={() => {}} />)
    const missing = capabilityById('impact-of-sourcing-change').unbuiltDependencies[0]!

    expect(screen.getByTestId('unbuilt-dependencies')).toHaveTextContent(missing.name)
    expect(screen.getByTestId('unbuilt-dependencies')).toHaveTextContent(missing.costs)
  })

  test('a capability whose dependencies are all being built shows no such panel', () => {
    render(<CapabilityDrawer capabilityId="frim-bldm-proposal" onClose={() => {}} onOpen={() => {}} />)
    expect(screen.queryByTestId('unbuilt-dependencies')).not.toBeInTheDocument()
  })

  /**
   * The submitter beside the owner, and the six that nobody filed. The line
   * they get does not name a person: on all six the person would be the
   * initiative owner printed directly above it, and a panel that says the same
   * name twice teaches a reader to skip the second one. What it says instead
   * is the thing the panel cannot otherwise show — that the six are the whole
   * of two owners' work and none of a third's — counted per initiative so it
   * moves the day one of them is filed.
   */
  test('a use case nobody filed says so, and says where the unfiled ones fall', () => {
    render(<CapabilityDrawer capabilityId="golden-source" onClose={() => {}} onOpen={() => {}} />)
    const line = screen.getByTestId('submitted-by')

    expect(line).toHaveTextContent(/not submitted/i)
    /* Its own owner's whole three, the shape stated rather than the desk named. */
    expect(line).toHaveTextContent(/3 of 3 under Christel Rademan/)
    /* And the contrast that makes the other three rows mean something. */
    expect(line).toHaveTextContent(/every one of the 5 under Willem Klomp has been filed/)
  })

  test('a use case somebody filed names them', () => {
    render(<CapabilityDrawer capabilityId="intake-agent" onClose={() => {}} onOpen={() => {}} />)

    expect(screen.getByTestId('submitted-by')).toHaveTextContent(capabilityById('intake-agent').submittedBy)
    expect(screen.getByTestId('submitted-by')).not.toHaveTextContent(/not submitted/i)
  })

  /** A precondition has no owner, so there is nobody to have filed it and nothing to say about who did. */
  test('a shared precondition says nothing about a submitter, because nobody files a floor', () => {
    render(<CapabilityDrawer capabilityId="provenance-log" onClose={() => {}} onOpen={() => {}} />)
    expect(screen.queryByTestId('submitted-by')).not.toBeInTheDocument()
  })

  test('a dependency is reachable', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    render(<CapabilityDrawer capabilityId="frim-bldm-proposal" onClose={() => {}} onOpen={onOpen} />)
    await user.click(screen.getByRole('button', { name: capabilityById('structured-lexicon-index').name }))
    expect(onOpen).toHaveBeenCalledWith('structured-lexicon-index')
  })

  /**
   * This slot used to read `a composition says it cannot exist before its
   * parts do`, rendered against the intake scan. The intake agent runs no
   * other agent, so there is no callout to find and the old test could only
   * pass by keeping a composition the owner's own words rule out. What is
   * worth pinning instead is the absence: the drawer must read as one leaf
   * agent with its own registers, not as glue over four others.
   */
  test('the intake agent reads as a leaf agent — its own registers, and no parts callout', () => {
    render(<CapabilityDrawer capabilityId="intake-agent" onClose={() => {}} onOpen={() => {}} />)
    expect(screen.queryByTestId('composed-of')).not.toBeInTheDocument()
    expect(screen.getByText(/Reads from/)).toBeInTheDocument()
  })

  /**
   * A bar without a value is a decorative rectangle, and worse than the
   * letter it replaced: a reader who cannot see it is left with nothing at
   * all. The comparison is the whole point of drawing it, so the scale it is
   * drawn against has to travel with the value.
   */
  test('every bar carries the scale it is drawn against, not only its value', () => {
    render(<CapabilityDrawer capabilityId="frim-bldm-proposal" onClose={() => {}} onOpen={() => {}} />)

    for (const testId of ['places-bar', 'build-bar', 'materiality-bar']) {
      const bar = screen.getByTestId(testId)
      expect(bar).toHaveAttribute('aria-valuemin')
      expect(bar).toHaveAttribute('aria-valuemax')
      expect(bar).toHaveAccessibleName()
    }
  })

  /**
   * The count is only worth anything if a reader can see what it is made of.
   * Three places in two blocks and three places in one are different claims,
   * and the ranking's own tie-break already knows that.
   */
  test('splits the count across the blocks and the triggers it serves', () => {
    render(<CapabilityDrawer capabilityId="smart-control-framework" onClose={() => {}} onOpen={() => {}} />)
    const summary = investmentFor('smart-control-framework')
    const places = screen.getByTestId('places')

    expect(within(places).getAllByTestId('block-bar')).toHaveLength(summary.blocks.length)
    expect(within(places).getAllByTestId('trigger-bar')).toHaveLength(summary.triggers.length)
  })

  /**
   * The domain scan was folded into the availability agent, and a fold that
   * reads as two capabilities stitched together has not been done. The drawer
   * has to show one agent asking one question in three places: it must name
   * the domain scan in its own purpose, say where it stops and asks somebody
   * else, and reach the other domain's own registers — not carry a second
   * paragraph about a second thing.
   */
  test('the availability agent reads as one capability, domain scan included', () => {
    render(<CapabilityDrawer capabilityId="availability-readiness" onClose={() => {}} onOpen={() => {}} />)

    expect(screen.getByTestId('purpose')).toHaveTextContent(/domain/i)
    expect(screen.getByTestId('human-decision')).toHaveTextContent(/domain/i)
    /*
      Asked of the register's own name rather than of the string 'BLDM'. What
      this line is checking is that the drawer reaches the other domain's
      register at all; it broke when that register was renamed to lead with
      what it is, which is a change to how it reads and not to what it reaches.
    */
    expect(screen.getByText(registerById('bldm').name)).toBeInTheDocument()
  })

  /**
   * The risk axis, up close. The drawer already says what a capability costs
   * and what it would return; how deep it reaches is the third question and
   * the one a room asks first out loud. It is rendered with its risk sentence,
   * because a rung number on its own reads as a rank.
   */
  test('says how deep it reaches, and what the risk of reaching that far is', () => {
    render(<CapabilityDrawer capabilityId="frim-bldm-proposal" onClose={() => {}} onOpen={() => {}} />)
    const section = screen.getByTestId('rung')
    const entry = rungByNumber(capabilityById('frim-bldm-proposal').rung)

    expect(section).toHaveTextContent(entry.name)
    expect(section).toHaveTextContent(entry.risk)
  })

  /**
   * And the answer to the question nobody has to ask, on every capability
   * rather than only on the list: nothing here writes back to a register on
   * its own authority.
   */
  test('every capability states that nothing in the design reaches the top rung', () => {
    render(<CapabilityDrawer capabilityId="provenance-log" onClose={() => {}} onOpen={() => {}} />)

    expect(screen.getByTestId('rung')).toHaveTextContent(/nothing in this design/i)
    expect(screen.getByTestId('rung')).toHaveTextContent(new RegExp(rungByNumber(WRITE_BACK).name, 'i'))
  })

  /**
   * The fold that carries the argument, read the way the room will read it.
   *
   * Conflict detection was a separate entry. It is the same comparison the
   * proposal already makes, run against a different set — and if the drawer
   * showed two sentences stitched end to end, a programme could still decide
   * to fund the proposing half and defer the flagging half, which is exactly
   * the outcome the fold exists to make impossible. So: one purpose covering
   * both, one human decision covering both, and no second capability offered
   * anywhere on the panel for somebody to point at.
   */
  test('the FRIM & BLDM agent reads as one capability that proposes and compares', () => {
    render(<CapabilityDrawer capabilityId="frim-bldm-proposal" onClose={() => {}} onOpen={() => {}} />)

    const purpose = screen.getByTestId('purpose')
    expect(purpose).toHaveTextContent(/proposes/i)
    expect(purpose).toHaveTextContent(/resembles/i)
    expect(screen.getByTestId('human-decision')).toHaveTextContent(/two readings|two consumers|reading/i)

    expect(screen.queryByText(/conflict detection/i)).not.toBeInTheDocument()
    expect(screen.queryByTestId('composed-of')).not.toBeInTheDocument()
  })

  /**
   * Nobody owns it is a question for the room, in the drawer as in the list.
   * It is stated, not flagged.
   */
  test('says plainly when nobody has been made responsible', () => {
    render(<CapabilityDrawer capabilityId="provenance-log" onClose={() => {}} onOpen={() => {}} />)
    expect(screen.getByTestId('owner')).toHaveTextContent(/nobody/i)
  })

  /**
   * A capability no screen has declared yet must say zero here too, and say
   * why it is zero. Rounding it up in the drawer would undo the honesty the
   * list is built on.
   *
   * The subject was the snapshot store until Prove declared it — which is
   * exactly how this count is meant to move, and why the test now names a
   * capability nothing has reached for yet rather than asserting a smaller
   * number about the one that has.
   */
  test('a count of zero says so, and says what the zero is', () => {
    render(<CapabilityDrawer capabilityId="agent-orchestration" onClose={() => {}} onOpen={() => {}} />)
    const places = screen.getByTestId('places')

    expect(places).toHaveTextContent('0')
    expect(screen.getByTestId('places-bar')).toHaveAttribute('aria-valuenow', '0')
  })

  test('what depends on it is reachable as well', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    render(<CapabilityDrawer capabilityId="structured-lexicon-index" onClose={() => {}} onOpen={onOpen} />)
/*
      The robot sits inside the button, so the control is named for the mark and
      then for the agent — see `ui/icons.tsx`. A register in the same position
      carries no mark and is named by its name alone, which is the distinction
      being made rather than an inconsistency.
    */
    await user.click(screen.getByRole('button', { name: `Agent ${capabilityById('lineage-qa').name}` }))
    expect(onOpen).toHaveBeenCalledWith('lineage-qa')
  })

  /**
   * This slot used to read `the parts of a composition are reachable`, walking
   * from the intake scan into the availability agent underneath it. There is
   * no such edge any more. The reachability it was really protecting — that
   * every named capability in this drawer is a control and the graph can be
   * walked — is already covered by the dependency and dependent tests either
   * side of it, so what replaces it is the edge the correction created: the
   * intake agent reaches the index it reads.
   */
  test('the intake agent reaches what it rests on', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    render(<CapabilityDrawer capabilityId="intake-agent" onClose={() => {}} onOpen={onOpen} />)
    await user.click(screen.getByRole('button', { name: capabilityById('structured-lexicon-index').name }))
    expect(onOpen).toHaveBeenCalledWith('structured-lexicon-index')
  })

  /**
   * An id can arrive from a hand-edited URL, and capabilityById throws on one
   * it does not know. A stack trace in front of the people this is being
   * shown to is the one failure nothing else here survives.
   */
  test('an unknown capability is a sentence rather than a crash', () => {
    render(<CapabilityDrawer capabilityId="not-a-capability" onClose={() => {}} onOpen={() => {}} />)
    expect(screen.getByText(/not-a-capability/)).toBeInTheDocument()
  })

  test('closing reports it', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<CapabilityDrawer capabilityId="intake-agent" onClose={onClose} onOpen={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })
})
