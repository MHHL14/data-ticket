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
    render(<CapabilityDrawer capabilityId="coverage-analysis" onClose={() => {}} onOpen={() => {}} />)
    const summary = investmentFor('coverage-analysis')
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
    await user.click(screen.getByRole('button', { name: capabilityById('semantic-bridge').name }))
    expect(onOpen).toHaveBeenCalledWith('semantic-bridge')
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
