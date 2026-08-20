import { render, screen, within } from '@testing-library/react'
import { Queue, type QueueEntry } from './Queue'
import { CURRENT_PERIOD, periodIndex, periodLabel, periods, type Period } from '../model/periods'

/**
 * THE QUEUE AS AN AGENDA RATHER THAN A LIST.
 *
 * What is drawn here is the only honest answer this environment has to *how
 * much of this is really automated*: the desks a request crosses and the fact
 * that it is sitting on one of them. The half that was missing is what makes it
 * an agenda — how long it has been there, how that compares with everything
 * else on the list, and what cannot move until it does.
 *
 * Four things three days old and one thing fourteen months old are entirely
 * different situations. A queue that reports them identically reports the
 * handover and hides its cost, which is the whole of what this screen exists to
 * show.
 */

const AT = CURRENT_PERIOD

function monthsBefore(count: number): Period {
  return periods[periodIndex(AT) - count]!
}

function entry(id: string, months: number, overrides: Partial<QueueEntry> = {}): QueueEntry {
  return {
    id,
    what: `Agree what ${id} means`,
    waitingOn: 'the lexicon owner',
    status: 'requested',
    says: 'Requested, not agreed.',
    raisedAt: monthsBefore(months),
    blocking: `Everything downstream of ${id}.`,
    ...overrides,
  }
}

describe('a queue that ages visibly', () => {
  test('says how long the queue as a whole has been standing, before any one thing on it', () => {
    render(<Queue entries={[entry('a', 1), entry('b', 4), entry('c', 12)]} empty="Nothing." period={AT} />)

    const said = screen.getByTestId('queue-ageing')
    expect(said).toHaveTextContent('3 things are on a desk')
    /* The median of one, four and twelve is four; the longest is twelve. */
    expect(said).toHaveTextContent('median has been there 4 months')
    expect(said).toHaveTextContent('longest, 12 months')
  })

  test('every entry says how long it has waited, and how that stands against the median', () => {
    render(<Queue entries={[entry('a', 1), entry('b', 4), entry('c', 12)]} empty="Nothing." period={AT} />)

    expect(screen.getByTestId('queue-age-a')).toHaveTextContent('Waiting 1 month — 3 months less than the median')
    expect(screen.getByTestId('queue-age-b')).toHaveTextContent('Waiting 4 months — exactly the median')
    expect(screen.getByTestId('queue-age-c')).toHaveTextContent('Waiting 12 months — 8 months longer than the median')
  })

  test('and the month it has been on that desk since, so the wait can be checked against something', () => {
    render(<Queue entries={[entry('a', 5)]} empty="Nothing." period={AT} />)

    expect(screen.getByTestId('queue-age-a')).toHaveTextContent(`On this desk since ${periodLabel(monthsBefore(5))}`)
  })

  /** The one somebody has to answer for is named as such rather than left to be worked out by comparison. */
  test('the longest wait is marked', () => {
    render(<Queue entries={[entry('a', 2), entry('b', 17)]} empty="Nothing." period={AT} />)

    expect(screen.getByTestId('queue-age-b')).toHaveTextContent('Longest wait here — 17 months')
    expect(screen.getByTestId('queue-age-a')).not.toHaveTextContent('Longest wait here')
  })

  /**
   * A wait with no consequence attached to it is how something comes to sit for
   * a year: nobody looking at the list can see what it is holding up.
   */
  test('every entry says what waits on it', () => {
    render(<Queue entries={[entry('a', 3)]} empty="Nothing." period={AT} />)

    const said = screen.getByTestId('queue-blocking-a')
    expect(said).toHaveTextContent('Waiting on it')
    expect(said).toHaveTextContent('Everything downstream of a.')
  })

  /**
   * COUNTED, NEVER STORED — WHICH IS VISIBLE FROM OUTSIDE.
   *
   * The same entries drawn at two months read two different ages. Nothing about
   * the entries changed between the two renders, so there is nowhere an age
   * could have been kept.
   */
  test('the same queue read at two months shows two ages', () => {
    const entries = [entry('a', 6)]

    const first = render(<Queue entries={entries} empty="Nothing." period={AT} />)
    expect(screen.getByTestId('queue-age-a')).toHaveTextContent('Waiting 6 months')
    first.unmount()

    render(<Queue entries={entries} empty="Nothing." period={monthsBefore(4)} />)
    expect(screen.getByTestId('queue-age-a')).toHaveTextContent('Waiting 2 months')
  })

  test('grouped by desk, because four on one desk and one each on four are different situations', () => {
    render(
      <Queue
        entries={[entry('a', 1), entry('b', 2, { waitingOn: 'Data Sourcing' })]}
        empty="Nothing."
        period={AT}
      />,
    )

    const desks = screen.getAllByRole('heading', { level: 3 })
    expect(desks.map((desk) => desk.textContent)).toEqual([
      'Waiting on the lexicon owner1 request',
      'Waiting on Data Sourcing1 request',
    ])
    expect(within(desks[0]!).queryByText('Data Sourcing')).toBeNull()
  })

  /** An empty queue says so. There is no queue to age, and no median of nothing to report. */
  test('an empty queue says so rather than drawing an empty list', () => {
    render(<Queue entries={[]} empty="Nothing is waiting on anybody." period={AT} />)

    expect(screen.getByTestId('queue-empty-state')).toHaveTextContent('Nothing is waiting on anybody.')
    expect(screen.queryByTestId('queue')).not.toBeInTheDocument()
    expect(screen.queryByTestId('queue-ageing')).not.toBeInTheDocument()
  })
})
