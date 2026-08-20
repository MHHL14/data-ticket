/**
 * WHAT WAITS ON WHOM.
 *
 * The only honest answer to "how much of this is really automated" is a list
 * of the desks a request has to cross and the fact that it is sitting on one of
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
}: {
  entries: readonly QueueEntry[]
  /** What to say when nothing waits on anybody. Absence is a state, not a blank. */
  empty: React.ReactNode
}) {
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
