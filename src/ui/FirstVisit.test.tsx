import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FirstVisit, forgetFirstVisit, WELCOME_KEY } from './FirstVisit'
import { DEFAULT_VIEW } from '../routes'

/**
 * ARRIVING WITHOUT A GUIDE — ONCE, AND THEN NEVER AGAIN.
 *
 * The four things this has to do, each pinned below. It appears on a first
 * visit; it does not appear on a second; the dismissal survives a reload
 * because it is written down rather than held in a component; and it never
 * stands in front of the estate — a management team that has to dismiss a
 * modal before it can see a number has been told, before anything else, that
 * this environment thinks its own explanation is more important than its
 * contents.
 */
describe('FirstVisit', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  test('a first visit is met with what this is, that it is synthetic, and where to start', () => {
    render(<FirstVisit view={DEFAULT_VIEW} onChange={() => {}} />)

    const note = screen.getByTestId('first-visit')
    /*
      The plain word rather than the technical one. The gate says "synthetic"
      and the nav says "synthetic environment"; this is the sentence a reader
      meets while looking at the numbers themselves, and on that one claim
      nobody should have to translate.
    */
    expect(note).toHaveTextContent(/every figure in here is invented/i)
    /* Three places, counted rather than eyeballed: a fourth would be a menu. */
    expect(screen.getAllByTestId('first-visit-start')).toHaveLength(3)
  })

  test('dismissing it puts it away and writes that down', async () => {
    const user = userEvent.setup()
    render(<FirstVisit view={DEFAULT_VIEW} onChange={() => {}} />)

    await user.click(screen.getByRole('button', { name: /start looking/i }))

    expect(screen.queryByTestId('first-visit')).not.toBeInTheDocument()
    expect(window.localStorage.getItem(WELCOME_KEY)).not.toBeNull()
  })

  test('a second visit is not met with it at all', async () => {
    const user = userEvent.setup()
    const first = render(<FirstVisit view={DEFAULT_VIEW} onChange={() => {}} />)
    await user.click(screen.getByRole('button', { name: /start looking/i }))
    first.unmount()

    render(<FirstVisit view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.queryByTestId('first-visit')).not.toBeInTheDocument()
  })

  /**
   * The one property that makes it an explanation rather than an obstacle. A
   * dialog would take the focus, trap it, and put a scrim over the two hundred
   * rows the visitor came for; this is a note beside them.
   */
  test('it never stands in front of the content behind it', () => {
    render(<FirstVisit view={DEFAULT_VIEW} onChange={() => {}} />)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('first-visit')).not.toHaveAttribute('aria-modal')
    expect(document.activeElement).toBe(document.body)
  })

  test('each starting place is somewhere to go, and going there is one click', async () => {
    const user = userEvent.setup()
    const went: string[] = []
    /*
      The first two are actions inside a block now rather than places of their
      own, so what each start names is the block and the action it opens.
    */
    render(
      <FirstVisit
        view={DEFAULT_VIEW}
        onChange={(next) => went.push(next.about ? 'about' : `${next.destination}:${next.do}`)}
      />,
    )

    for (const start of screen.getAllByTestId('first-visit-start')) await user.click(start)

    expect(went).toEqual(['requirements:explore', 'requirements:change', 'about'])
  })

  /**
   * A store that throws — private browsing on some engines — costs the reader
   * one dismissal per visit and nothing else. A first-visit note that could
   * take the environment down on load would be the worst possible trade.
   */
  test('a storage that cannot be read is a first visit, not a crash', () => {
    forgetFirstVisit()
    expect(() => render(<FirstVisit view={DEFAULT_VIEW} onChange={() => {}} />)).not.toThrow()
  })
})
