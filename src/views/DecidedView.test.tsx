import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { DecidedView } from './DecidedView'
import { RunView } from './triggers/RunView'
import { ExploreView } from './triggers/ExploreView'
import { SessionProvider } from '../ui/SessionContext'
import { DEFAULT_VIEW, type ViewState } from '../routes'

/**
 * WHERE THE VISITOR COMES OUT.
 *
 * For somebody who opened a shared link and clicked for twenty minutes, this is
 * the strongest possible ending, because it is about their own choices rather
 * than about the demonstration. Which is exactly why the empty state matters as
 * much as the full one: a management team member who has read rather than
 * clicked must be told plainly that they have decided nothing, not shown three
 * empty panels.
 */

const AT: ViewState = { ...DEFAULT_VIEW, destination: 'decided', askedPeriod: '2026-06' }

/**
 * The closing screen beside a screen a decision can be taken on, because what
 * this screen is for is only observable after somebody has acted somewhere
 * else entirely.
 */
function Harness({ start, act }: { start: ViewState; act?: 'run' | 'explore' }) {
  const [view, setView] = useState(start)

  return (
    <SessionProvider storage={null}>
      {act === 'run' && <RunView view={{ ...view, destination: 'quality', do: 'run', path: 'deviation' }} onChange={setView} />}
      {act === 'explore' && <ExploreView view={{ ...view, destination: 'requirements', do: 'explore' }} onChange={setView} />}
      <DecidedView view={view} onChange={setView} />
    </SessionProvider>
  )
}

describe('before anything is decided', () => {
  test('says so plainly rather than rendering empty', () => {
    render(<Harness start={AT} />)

    expect(screen.getByTestId('decided-empty')).toHaveTextContent(/have not decided anything yet/i)
    expect(screen.queryByTestId('decided-acts')).not.toBeInTheDocument()
    /* And it says where to go, because nowhere in this environment ends in a wall. */
    expect(within(screen.getByTestId('decided-empty')).getAllByRole('button').length).toBeGreaterThan(0)
  })
})

describe('after a decision', () => {
  test('lists what the visitor decided, in their own terms', async () => {
    const user = userEvent.setup()
    render(<Harness start={AT} act="run" />)

    await user.click(screen.getAllByRole('button', { name: 'Correct it' })[0]!)

    const acts = screen.getByTestId('decided-acts')
    expect(within(acts).getAllByRole('listitem')).toHaveLength(1)
    expect(acts).toHaveTextContent(/sent it back to be corrected/)
  })

  /** The claim this whole environment makes, on the screen whose subject is the visitor. */
  test('names the figures it moved, with what each was before', async () => {
    const user = userEvent.setup()
    render(<Harness start={AT} act="run" />)

    await user.click(screen.getAllByRole('button', { name: 'Correct it' })[0]!)

    const moved = screen.getByTestId('decided-moved')
    expect(moved).toHaveTextContent(/Breaks of the month waiting on a decision/)
    expect(within(moved).getAllByTestId(/^moved-/).length).toBeGreaterThan(0)
  })

  /**
   * AND THE HALF THAT MAKES IT HONEST.
   *
   * Deciding to correct something is not correcting it. The break comes off one
   * queue and goes onto somebody's desk, and the closing screen has to show
   * both halves or it is claiming that a click repaired a book.
   */
  test('shows what is now waiting on somebody because of it', async () => {
    const user = userEvent.setup()
    render(<Harness start={AT} act="run" />)

    await user.click(screen.getAllByRole('button', { name: 'Correct it' })[0]!)

    expect(within(screen.getByTestId('decided-waiting')).getByTestId('queue')).toBeInTheDocument()
    expect(screen.getByTestId('decided-waiting')).toHaveTextContent(/Waiting on the data owner/)
  })

  /** Accepting a break with a reason settles it; it does not hand it to anybody. */
  test('a break accepted with a reason lands in the trail and not on a desk', async () => {
    const user = userEvent.setup()
    render(<Harness start={AT} act="run" />)

    const card = screen.getAllByTestId(/^proposal-deviation:/)[0]!
    await user.click(within(card).getByRole('button', { name: 'Accept it, with a reason' }))
    await user.type(
      within(card).getByLabelText('Why is this being accepted rather than corrected?'),
      'The book is right and the check reads it under a definition nobody agreed.',
    )
    await user.click(within(card).getByRole('button', { name: 'Record rejection' }))

    expect(screen.getByTestId('decided-acts')).toHaveTextContent(/accepted it, with a reason/)
    expect(screen.getByTestId('decided-waiting')).toHaveTextContent(/Nothing is waiting/)
  })

  test('says what the visitor would be taking on, and whether anybody owns it', async () => {
    const user = userEvent.setup()
    render(<Harness start={AT} act="explore" />)

    await user.click(within(screen.getByTestId('explore-ways-in')).getAllByRole('button')[0]!)
    await user.click(screen.getAllByRole('button', { name: 'Accept' })[0]!)

    const taking = screen.getByTestId('decided-taking-on')
    expect(within(taking).getAllByTestId(/^taking-/).length).toBeGreaterThan(0)
    expect(taking).toHaveTextContent(/needed in/i)
  })
})
