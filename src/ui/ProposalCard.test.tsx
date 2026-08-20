import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProposalCard } from './ProposalCard'
import { decide, termApprovalProposals, type Proposal } from '../model/proposals'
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
