import type { Period } from '../model/periods'
import { periodLabel } from '../model/periods'
import { useEstate } from './SessionContext'

/**
 * WHAT WAITS ON WHOM, AND FOR HOW LONG.
 *
 * The only honest answer to "how much of this is really automated" is a list of
 * the desks a request has to cross and the fact that it is sitting on one of
 * them. Every agent in this environment prepares; not one of them decides, and
 * the moment a screen resolved an approval on the click that raised it, the
 * whole lead-time argument would be gone — replaced by a demonstration that a
 * new report can be stood up in an afternoon, which is not true and is not what
 * anybody is being asked to fund.
 *
 * So this component draws a queue and never a result. It has no action on it at
 * all, and that absence is the content: there is nothing here for the visitor
 * to press, because the next move belongs to somebody else.
 *
 * **A queue that ages silently is a list; one that ages visibly is an agenda.**
 * Reporting what is on a desk without reporting how long it has been there
 * reports the handover and hides its cost — four things three days old and one
 * thing fourteen months old read identically. So every entry says how long it
 * has waited, against the median of the queue it is actually in, and what
 * cannot move until it does. None of that is stored: the entry carries the
 * month it was raised in, and the wait is counted from there to the month being
 * read at, through the session layer like every other figure.
 *
 * **Grouped by role rather than listed flat.** Four requests on one desk and
 * one each on four desks are completely different situations — the first is a
 * conversation and the second is a project — and a flat list reports them
 * identically.
 */

export interface QueueEntry {
  id: string
  /** What is being asked for, in one line. */
  what: string
  /** The desk it is on. A role, never a person. */
  waitingOn: string
  status: 'requested' | 'in-progress' | 'approved'
  /** Why this wait exists, in the environment's own voice. */
  says: string
  /** The month it was raised in. Its age is counted from this and never stored. */
  raisedAt: Period
  /** What cannot move until this does. A wait with no consequence is how one sits for a year. */
  blocking: string
}

const STATUS_LABELS: Record<QueueEntry['status'], string> = {
  requested: 'Requested',
  'in-progress': 'In progress',
  approved: 'Approved',
}

const STATUS_TONE: Record<QueueEntry['status'], string> = {
  requested: 'warn',
  'in-progress': 'warn',
  approved: 'good',
}

export function Queue({
  entries,
  empty,
  period,
}: {
  entries: readonly QueueEntry[]
  /** What to say when nothing waits on anybody. Absence is a state, not a blank. */
  empty: React.ReactNode
  /** The month the queue is read at. Every age on it is the distance back from here. */
  period: Period
}) {
  /*
    Counted over exactly the entries being drawn, through the session layer.
    There is more than one queue in this environment — everything handed on, the
    handovers alone, one report's approvals — and a median counted over a
    different population from the one on screen would be worse than no median at
    all.
  */
  const ageing = useEstate().queueAgeing(entries, period)
  const { monthsIn, againstTheMedian } = useEstate()

  if (entries.length === 0) {
    return (
      <p className="queue__empty" data-testid="queue-empty-state">
        {empty}
      </p>
    )
  }

  const desks = [...new Set(entries.map((entry) => entry.waitingOn))]

  return (
    <div className="queue" data-testid="queue">
      {/*
        The shape of the queue before any one thing in it, because that is the
        judgement: eight months against a median of seven is an ordinary
        approval and eight against a median of one is something dropped, and a
        reader cannot tell which without being told the middle.
      */}
      <p className="queue__ageing" data-testid="queue-ageing">
        {ageing.says}
      </p>

      {desks.map((desk) => {
        const here = entries.filter((entry) => entry.waitingOn === desk)

        return (
          <section className="queue__desk" key={desk}>
            <h3 className="queue__role">
              Waiting on {desk}
              <span className="queue__count">
                {here.length} {here.length === 1 ? 'request' : 'requests'}
              </span>
            </h3>
            <ul className="queue__list">
              {here.map((entry) => (
                <li key={entry.id} data-testid={`queue-${entry.id}`}>
                  <span className={`tag tag--${STATUS_TONE[entry.status]}`}>{STATUS_LABELS[entry.status]}</span>{' '}
                  {entry.what}
                  <span className="queue__age" data-testid={`queue-age-${entry.id}`}>
                    {/*
                      The wait and the comparison in one line, and the month it
                      was raised in beside them — because "eight months" without
                      "since October 2025" is a figure a reader cannot check
                      against anything they know.
                    */}
                    {againstTheMedian(ageing.waited[entry.id] ?? 0, ageing.median, ageing.sole)} On this desk since{' '}
                    {periodLabel(entry.raisedAt)}
                    {!ageing.sole && ageing.longest > 0 && (ageing.waited[entry.id] ?? 0) === ageing.longest && (
                      <span className="tag tag--warn">Longest wait here — {monthsIn(ageing.longest)}</span>
                    )}
                  </span>
                  <span className="queue__blocking" data-testid={`queue-blocking-${entry.id}`}>
                    <strong>Waiting on it · </strong>
                    {entry.blocking}
                  </span>
                  <span className="queue__says">{entry.says}</span>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
