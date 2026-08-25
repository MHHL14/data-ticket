import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FirstVisit, forgetFirstVisit, WELCOME_KEY } from './FirstVisit'
import { DEFAULT_VIEW, type ViewState } from '../routes'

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

  /**
   * THE FRONT DOOR IS WORTH 290 PIXELS. NO OTHER SCREEN IS.
   *
   * The note is 290 pixels tall, and on the front door that is exactly what it
   * is worth: a visitor lands there, has nothing else to read, and this is the
   * one place the three starting places are of any use to them. Every other
   * screen in the environment already has something on it that the visitor
   * came for, and 290 pixels of explanation above it pushed five of the twelve
   * agents off the bottom of a 1440x900 screen — on a first visit, which is
   * the state every forwarded link produces.
   *
   * So it does not go away, it gets out of the way. **A deep link is a normal
   * way to share this**: somebody sends `#/agents` rather than the front door,
   * and a reader who arrives at a list of figures with nothing telling them
   * the figures are invented is the exact failure the note was written to
   * prevent. Dropping it everywhere but home would have traded a layout
   * problem for that one.
   *
   * What is left is one line and the way to put it away. Counted below rather
   * than eyeballed, because the standing rule on every screen here is to cut
   * elements rather than words, and a line plus a control plus a small link
   * back to the whole explanation is how a one-line note becomes a three-line
   * one.
   */
  describe('away from the front door', () => {
    /* Any screen that is not the front door; the agent list is the one that hurt. */
    const onTheAgentList: ViewState = { ...DEFAULT_VIEW, destination: 'agents' }

    test('it is one line and the way to put it away, and nothing else', () => {
      render(<FirstVisit view={onTheAgentList} onChange={() => {}} />)

      const note = screen.getByTestId('first-visit')
      expect(within(note).queryByRole('heading')).not.toBeInTheDocument()
      expect(screen.queryAllByTestId('first-visit-start')).toHaveLength(0)
      /* One control, and it is the dismissal: a second would be a third element. */
      const controls = within(note).getAllByRole('button')
      expect(controls).toHaveLength(1)
      expect(controls[0]).toHaveAccessibleName(/start looking/i)
    })

    /**
     * The load-bearing half of the note, which is the half about the numbers.
     * A reader who never learns what the three starting places are has lost a
     * convenience; a reader who never learns the figures are invented has been
     * misled.
     */
    test('the one line carries the claim the whole note exists for', () => {
      render(<FirstVisit view={onTheAgentList} onChange={() => {}} />)

      const line = screen.getByTestId('first-visit-brief').textContent ?? ''
      expect(line).toMatch(/invented/i)
      expect(line).toMatch(/structure is real/i)
      /*
        Written for this job rather than cut off the front of the paragraph: one
        sentence, ending where a sentence ends. A truncation would read as a
        fragment, and the first thing a stranger reads is the worst place in the
        environment to put one.
      */
      expect(line.trim()).toMatch(/\.$/)
      expect(line.trim().slice(0, -1)).not.toContain('.')
    })

    /* The provenance page is a screen like any other, and not the front door. */
    test('the front door is the front door, not everything reached from it', () => {
      render(<FirstVisit view={{ ...DEFAULT_VIEW, about: true }} onChange={() => {}} />)
      expect(screen.queryAllByTestId('first-visit-start')).toHaveLength(0)
    })

    test('the front door keeps the whole of it', () => {
      render(<FirstVisit view={DEFAULT_VIEW} onChange={() => {}} />)

      expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument()
      expect(screen.getAllByTestId('first-visit-start')).toHaveLength(3)
    })

    /**
     * One dismissal, wherever it is taken. The shortened note is the same note,
     * so putting it away on a list has to put away the full one on the front
     * door — a visitor who has said "stop telling me" and is then told again on
     * the next screen has been ignored.
     */
    test('putting the short one away puts the whole one away too', async () => {
      const user = userEvent.setup()
      const onAList = render(<FirstVisit view={onTheAgentList} onChange={() => {}} />)
      await user.click(screen.getByRole('button', { name: /start looking/i }))
      onAList.unmount()

      render(<FirstVisit view={DEFAULT_VIEW} onChange={() => {}} />)
      expect(screen.queryByTestId('first-visit')).not.toBeInTheDocument()
    })
  })
})
