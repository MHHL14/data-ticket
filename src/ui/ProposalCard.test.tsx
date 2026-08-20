import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProposalCard } from './ProposalCard'
import { SETTLES, decide, termApprovalProposals, type Proposal } from '../model/proposals'
import { EMPTY_SESSION, serialiseSession, withDecision } from '../model/session'
import { SessionProvider } from './SessionContext'
import { periodLabel } from '../model/periods'

/**
 * One card, three actions, and every state a proposal can be in. Built once
 * here so that no screen has to grow its own — and tested once here for the
 * same reason: these are the states a screen that rolled its own would never
 * all reach.
 */

const AT_2026 = '2026-06'

const proposal: Proposal = termApprovalProposals(AT_2026)[0]!

function renderCard(overrides: Partial<Parameters<typeof ProposalCard>[0]> = {}) {
  const onDecide = vi.fn()
  render(<ProposalCard proposal={proposal} decision={null} period={AT_2026} onDecide={onDecide} {...overrides} />)
  return onDecide
}

describe('ProposalCard', () => {
  test('states what is proposed, what it rests on, and how sure it is', () => {
    renderCard()

    expect(screen.getByText(proposal.proposes)).toBeInTheDocument()

    for (const line of proposal.basis) {
      expect(screen.getByText(line.what)).toBeInTheDocument()
      expect(screen.getByText(line.detail)).toBeInTheDocument()
    }

    expect(screen.getByTestId('proposal-confidence')).toHaveTextContent(proposal.confidence.because)
  })

  /**
   * An agent that only ever states conclusions is the thing this environment
   * is arguing against. Where it does not know, the card says so beside the
   * proposal rather than under a disclosure.
   */
  test('prints the open question where the proposal has one', () => {
    renderCard()
    expect(screen.getByTestId('proposal-open-question')).toHaveTextContent(proposal.openQuestion!)
  })

  /**
   * WHERE TO GO AND LOOK, RATHER THAN HOW MUCH TO DOUBT.
   *
   * The open question says where the agent does not know; this says which one
   * fact the answer rests on and what it would have been without it. A card
   * that carried the first and not the second leaves a reader with a number to
   * weigh instead of a place to check, which is exactly the difference between
   * a proposal somebody can act on in a bank and one they cannot.
   */
  test('prints what would have changed its mind, and names the thing it turns on', () => {
    renderCard()

    const said = screen.getByTestId('proposal-counterfactual')
    expect(said).toHaveTextContent(proposal.wouldChange.hinges)
    expect(said).toHaveTextContent(proposal.wouldChange.otherwise)
  })

  /**
   * THE FIRST DECISION OF ITS KIND SAYS SO, AND SAYS WHAT IT BECOMES.
   *
   * An environment that reached for the nearest thing that looked like a
   * precedent would be worse than one with none, because the invented one is
   * the one that gets cited afterwards. So the empty state is where the
   * argument is actually made rather than something to hide.
   */
  test('says plainly that nothing comparable has been decided, where nothing has', () => {
    renderCard()

    expect(screen.getByTestId('proposal-no-precedent')).toHaveTextContent(proposal.settles.question)
    expect(screen.queryByTestId('proposal-precedent')).not.toBeInTheDocument()
  })

  /**
   * AND IT READS AS ENGLISH FOR EVERY CLASS OF QUESTION.
   *
   * The class was run into the sentence — *nothing in this record settles
   * {question} yet* — and two of the three classes are clauses rather than
   * nouns, so the month's checks printed *nothing in this record settles what
   * to do about a check that failed yet*, which a reader has to take two runs
   * at. Checked against every class the environment has, because the one that
   * broke was the one nobody had read on this card.
   */
  test('and the empty state reads as a sentence whichever class of question it names', () => {
    for (const question of Object.values(SETTLES)) {
      const { unmount } = render(
        <ProposalCard
          proposal={{ ...proposal, settles: { ...proposal.settles, question } }}
          decision={null}
          period={AT_2026}
          onDecide={() => {}}
        />,
      )

      const said = screen.getByTestId('proposal-no-precedent').textContent ?? ''
      expect(said).toContain(`Nothing of this kind — ${question} — has been decided in this record before`)
      expect(said).not.toContain(`settles ${question} yet`)
      unmount()
    }
  })

  /**
   * And where something has, it is on the card rather than filed somewhere a
   * person would have to go and look — which is the whole of the difference
   * between approving as an investigation and approving as a decision.
   */
  test('cites a comparable earlier decision with what was decided, by which desk, and on what grounds', () => {
    const queue = termApprovalProposals(AT_2026)
    const reason = 'Credits may already hold this concept under another name.'
    const earlier = decide(queue[1]!, 'reject', { reason }, AT_2026)

    /*
      Loaded from a stored file rather than pushed into state, because that is
      the journey a colleague's session actually makes: somebody exports, sends
      it on, and the precedent has to be there when the next person opens the
      card.
    */
    const stored = serialiseSession(withDecision(EMPTY_SESSION, earlier))
    const storage = { getItem: () => stored, setItem: () => {}, removeItem: () => {} }

    render(
      <SessionProvider storage={storage}>
        <ProposalCard proposal={queue[0]!} decision={null} period={AT_2026} onDecide={vi.fn()} />
      </SessionProvider>,
    )

    const cited = screen.getByTestId('proposal-precedent')
    expect(cited).toHaveTextContent(queue[1]!.proposes)
    expect(cited).toHaveTextContent(reason)
    expect(cited).toHaveTextContent(queue[1]!.settles.desk)
    expect(cited).toHaveTextContent('was declined')
  })

  test('accepting records the decision with no further asking', async () => {
    const user = userEvent.setup()
    const onDecide = renderCard()

    await user.click(screen.getByRole('button', { name: 'Accept' }))

    expect(onDecide).toHaveBeenCalledWith('accept', {})
  })

  test('adjusting cannot be recorded until it says what changed', async () => {
    const user = userEvent.setup()
    const onDecide = renderCard()

    await user.click(screen.getByRole('button', { name: 'Adjust' }))
    const confirm = screen.getByRole('button', { name: 'Record adjustment' })
    expect(confirm).toBeDisabled()

    await user.type(screen.getByLabelText('What should it say instead?'), 'Over the remaining life, not twelve months.')
    await user.click(confirm)

    expect(onDecide).toHaveBeenCalledWith('adjust', { adjustment: 'Over the remaining life, not twelve months.' })
  })

  test('rejecting cannot be recorded until it says why', async () => {
    const user = userEvent.setup()
    const onDecide = renderCard()

    await user.click(screen.getByRole('button', { name: 'Reject' }))
    const confirm = screen.getByRole('button', { name: 'Record rejection' })
    expect(confirm).toBeDisabled()

    await user.type(screen.getByLabelText('Why not?'), 'The population is not the one this report counts.')
    await user.click(confirm)

    expect(onDecide).toHaveBeenCalledWith('reject', { reason: 'The population is not the one this report counts.' })
  })

  test('backing out of an action leaves the three on offer again and records nothing', async () => {
    const user = userEvent.setup()
    const onDecide = renderCard()

    await user.click(screen.getByRole('button', { name: 'Reject' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('button', { name: 'Accept' })).toBeInTheDocument()
    expect(onDecide).not.toHaveBeenCalled()
  })

  /**
   * A decided proposal that still offers its three buttons is an environment
   * that has not noticed what the visitor did — and the second click would
   * overwrite the first without saying so.
   */
  test('a decided proposal shows its decision rather than the buttons again', () => {
    renderCard({ decision: decide(proposal, 'accept', {}, AT_2026) })

    expect(screen.getByTestId('proposal-decision')).toHaveTextContent('You accepted this')
    expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adjust' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument()
  })

  test('an adjusted proposal shows what was changed, and a rejected one shows why', () => {
    const { rerender } = render(
      <ProposalCard
        proposal={proposal}
        decision={decide(proposal, 'adjust', { adjustment: 'Over the remaining life.' }, AT_2026)}
        period={AT_2026}
        onDecide={() => {}}
      />,
    )
    expect(screen.getByTestId('proposal-decision')).toHaveTextContent('Over the remaining life.')

    rerender(
      <ProposalCard
        proposal={proposal}
        decision={decide(proposal, 'reject', { reason: 'Wrong population.' }, AT_2026)}
        period={AT_2026}
        onDecide={() => {}}
      />,
    )
    expect(screen.getByTestId('proposal-decision')).toHaveTextContent('Wrong population.')
  })

  /**
   * A decision taken in one month and read in another has to say which month
   * it was taken in, or the trail is a list of things that were always true.
   */
  test('names the period the decision was taken in', () => {
    renderCard({ decision: decide(proposal, 'accept', {}, '2023-03'), period: AT_2026 })
    expect(screen.getByTestId('proposal-decision')).toHaveTextContent(periodLabel('2023-03'))
  })
})
