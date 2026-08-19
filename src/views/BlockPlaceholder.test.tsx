import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BlockPlaceholder } from './BlockPlaceholder'
import { DEFAULT_VIEW } from '../routes'
import { blockCount } from '../derive/counts'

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
    expect(screen.getByTestId('placeholder-count')).toHaveTextContent(/more than one consumer defines differently/i)
  })
})
