import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SessionBar } from './SessionBar'
import { SessionProvider } from './SessionContext'
import { EMPTY_SESSION, SESSION_KEY, serialiseSession, withDecision, type SessionStorage } from '../model/session'
import { decide, termApprovalProposals } from '../model/proposals'

/**
 * What this visitor has done, and the three things they can do with it: carry
 * it out, bring one back in, and throw it away. Reset is the one that matters
 * on a shared link — two weeks in, the environment is full of other people's
 * decisions, and a visitor who cannot clear them is being shown somebody
 * else's estate.
 */

const AT_2026 = '2026-06'
const proposal = termApprovalProposals(AT_2026)[0]!
const decided = withDecision(EMPTY_SESSION, decide(proposal, 'accept', {}, AT_2026))

function stubStorage(initial?: string): SessionStorage & { held: Map<string, string> } {
  const held = new Map<string, string>()
  if (initial !== undefined) held.set(SESSION_KEY, initial)

  return {
    held,
    getItem: (key) => held.get(key) ?? null,
    setItem: (key, value) => void held.set(key, value),
    removeItem: (key) => void held.delete(key),
  }
}

function renderBar(storage: SessionStorage) {
  render(
    <SessionProvider storage={storage}>
      <SessionBar />
    </SessionProvider>,
  )
}

describe('SessionBar', () => {
  test('says so plainly when the visitor has decided nothing', () => {
    renderBar(stubStorage())
    expect(screen.getByTestId('session-count')).toHaveTextContent('Nothing decided yet')
  })

  test('counts what the visitor has decided', () => {
    renderBar(stubStorage(serialiseSession(decided)))
    expect(screen.getByTestId('session-count')).toHaveTextContent('1 decision')
  })

  /**
   * A reset that took effect on the first click would be the one control in
   * the environment that destroys work without asking — and it sits three
   * inches from the period switch, which is the control people click most.
   */
  test('reset asks before it throws anything away', async () => {
    const user = userEvent.setup()
    const storage = stubStorage(serialiseSession(decided))
    renderBar(storage)

    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(screen.getByTestId('session-count')).toHaveTextContent('1 decision')

    await user.click(screen.getByRole('button', { name: 'Discard them' }))
    expect(screen.getByTestId('session-count')).toHaveTextContent('Nothing decided yet')
    expect(storage.held.has(SESSION_KEY)).toBe(false)
  })

  test('backing out of a reset leaves the decisions where they were', async () => {
    const user = userEvent.setup()
    renderBar(stubStorage(serialiseSession(decided)))

    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await user.click(screen.getByRole('button', { name: 'Keep them' }))

    expect(screen.getByTestId('session-count')).toHaveTextContent('1 decision')
  })

  test('carries the session out as a file of exactly what is in it', () => {
    renderBar(stubStorage(serialiseSession(decided)))
    const link = screen.getByRole('link', { name: 'Export' })
    const href = link.getAttribute('href')!

    expect(link).toHaveAttribute('download')
    expect(JSON.parse(decodeURIComponent(href.slice(href.indexOf(',') + 1)))).toEqual(decided)
  })

  test('brings one back in, and the estate counts it', async () => {
    const user = userEvent.setup()
    const storage = stubStorage()
    renderBar(storage)

    await user.upload(
      screen.getByLabelText('Import'),
      new File([serialiseSession(decided)], 'session.json', { type: 'application/json' }),
    )

    expect(await screen.findByTestId('session-count')).toHaveTextContent('1 decision')
  })

  /**
   * A file that is not a session must not take the environment down with it —
   * and it must not silently look like it worked either.
   */
  test('a file that is not a session leaves the environment standing', async () => {
    const user = userEvent.setup()
    renderBar(stubStorage())

    await user.upload(screen.getByLabelText('Import'), new File(['not a session'], 'notes.txt', { type: 'text/plain' }))

    expect(await screen.findByTestId('session-count')).toHaveTextContent('Nothing decided yet')
  })
})
