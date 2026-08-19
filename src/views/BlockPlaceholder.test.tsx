import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BlockPlaceholder } from './BlockPlaceholder'
import { DEFAULT_VIEW } from '../routes'
import { blockCount, termTotalAsAt } from '../derive/counts'

describe('BlockPlaceholder', () => {
  test('carries the block name as its heading, so the nav and the screen agree', () => {
    render(<BlockPlaceholder blockId="sourcing" view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Sourcing', level: 1 })).toBeInTheDocument()
  })

  test('states the question the block answers', () => {
    render(<BlockPlaceholder blockId="quality" view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByText(/can we trust it, and can we prove it/i)).toBeInTheDocument()
  })

  test('says plainly that it is not built yet', () => {
    render(<BlockPlaceholder blockId="quality" view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByText(/not built yet/i)).toBeInTheDocument()
  })

  test('names what the block will hold', () => {
    render(<BlockPlaceholder blockId="sourcing" view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByText(/delivery agreements/i)).toBeInTheDocument()
  })

  test('offers a route back to the block that is built', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<BlockPlaceholder blockId="sourcing" view={DEFAULT_VIEW} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /Requirements & Definitions/ }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ destination: 'requirements', selected: null }))
  })

  /**
   * Counted here too, rather than typed: this asserted the literal 6, which
   * would have gone on passing at every period while the nav's own figure had
   * stopped being six — which is the fault the assertion exists to catch.
   */
  test('accounts for the number the nav shows beside the block', () => {
    render(<BlockPlaceholder blockId="sourcing" view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByTestId('placeholder-count')).toHaveTextContent(
      String(blockCount('sourcing', DEFAULT_VIEW.period)),
    )
  })

  test('and it accounts for the figure at the period the visitor is on, not at the last one', () => {
    render(<BlockPlaceholder blockId="sourcing" view={{ ...DEFAULT_VIEW, period: '2022-01' }} onChange={() => {}} />)
    expect(screen.getByTestId('placeholder-count')).toHaveTextContent(String(blockCount('sourcing', '2022-01')))
    expect(screen.getByTestId('placeholder-count')).not.toHaveTextContent('6 entities')
  })

  /**
   * This asserted that Integration showed no number, which was true while the
   * block had no model behind it. It has one now — eleven data products and
   * three consumer data sets, counted at the period — so the assertion is
   * replaced rather than softened: the one block still without a screen
   * accounts for its own figure, which is the rule that was always being
   * tested.
   */
  test('the one block still without a screen accounts for the number the nav shows', () => {
    render(<BlockPlaceholder blockId="quality" view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByTestId('placeholder-count')).toHaveTextContent(/counted from the model/i)
    expect(screen.getByTestId('placeholder-count')).toHaveTextContent(/departs from the agreed definition/i)
  })

  /**
   * The requirements screen carries the note recording why this phrasing was
   * wrong twice: "N of those 179 are defined differently by more than one
   * consumer" counted terms against attributes, two different populations in
   * one fraction, and "more than one consumer" is false of eight of the nine —
   * each has exactly one deviating consumer, and the second reading is the
   * lexicon's, which is not a consumer. That screen was corrected and this one
   * went on saying it, one click away, about the same nine terms.
   */
  test('it explains the conflict count the way the corrected screen does', () => {
    render(<BlockPlaceholder blockId="quality" view={DEFAULT_VIEW} onChange={() => {}} />)
    const count = screen.getByTestId('placeholder-count')

    expect(count).not.toHaveTextContent(/more than one consumer/i)
    expect(count).toHaveTextContent(/at least one consumer/i)
    expect(count).toHaveTextContent(`${termTotalAsAt(DEFAULT_VIEW.period)} terms`)
  })
})
