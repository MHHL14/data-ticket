import type { ViewState } from '../../routes'
import { NewUseCaseFlow } from './NewUseCaseFlow'
import { Queue } from '../../ui/Queue'
import { useSession } from '../../ui/SessionContext'
import { periodLabel } from '../../model/periods'

export { touchpoints } from './changeTouchpoints'

/**
 * THREE WAYS SOMETHING NEW ARRIVES.
 *
 * They are not three screens that happen to sit together. They are the same
 * chain entered at three different points, and the difference between them is
 * the whole of what an estate like this costs to run.
 *
 * **A report somebody wants** runs the chain forwards from nothing, and it is
 * the one everybody pictures — but it is the rarest of the three.
 *
 * **A change to a report that exists** runs the same chain from a point most of
 * the way along it, and it carries the largest volume by a distance. What makes
 * it cheap is everything that does *not* have to be redone, and the reason it is
 * not cheap today is that nobody can say what that is without redoing it.
 *
 * **A change at the source** runs the chain backwards. It starts at the impact
 * and repairs forwards, and it is the one that proves the estate is not a
 * straight line.
 *
 * The queue sits under all three, because it is the same queue: whatever way
 * something arrived, it ends up on somebody's desk, and that is the honest
 * answer to how much of this is really automated.
 */

export function ChangeView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const { estate } = useSession()

  if (view.flow === 'new') return <NewUseCaseFlow view={view} onChange={onChange} />

  /*
    The other two arrive with the next task. A door that opens onto a screen
    saying what is behind it is worth more than one that is not there: a
    visitor who clicks it learns what the path is, which is most of the
    argument, and the environment has not claimed to have walked it.
  */
  if (view.flow === 'delta' || view.flow === 'source') {
    return <NotYet view={view} onChange={onChange} />
  }

  /**
   * EVERYTHING WAITING ON SOMEBODY, WHICHEVER DOOR IT CAME THROUGH.
   *
   * The approvals raised out of the intake, and the requests raised out of
   * Explore, in one list. They are one queue because they are one queue: a
   * negative search answer that somebody turned into a request is on a desk in
   * exactly the sense a definition approval is, and it waits the same way.
   *
   * Splitting them would also have put this screen at odds with the figure
   * beside it in the nav, which counts both — and a nav figure the screen
   * behind it cannot account for is the contradiction that costs every other
   * number on the page its credibility.
   */
  const waiting = [
    ...estate.session.requests.map((request) => ({
      id: `request:${request.id}`,
      what: `“${request.wording}” — raised out of a search that came back short`,
      waitingOn: request.waitingOn,
      status: 'requested' as const,
      says: `Raised as at ${periodLabel(request.period)}, carrying ${request.carried.length} things the search already knew so that none of them is typed twice.`,
    })),
    ...estate.demands.flatMap((demand) => estate.demandApprovals(demand.id, view.period)),
  ]

  return (
    <section className="change" data-testid="change-view">
      <header className="change__head">
        <h1 className="list__title">Change</h1>
        <hr className="list__rule" />
        <p className="list__caption">
          Three ways something new arrives, and they are the same chain entered at three points. The first is the only
          place in this environment where you stop looking at it and start using it: raise a report of your own, and
          watch every figure recompute around it.
        </p>
      </header>

      <div className="change__doors" data-testid="change-doors">
        <Door
          title="A report somebody wants"
          detail="The chain forwards from nothing. Eleven steps: what you want and what it rests on, the scope, what the agent makes of it, and then the answers — conflicts, availability, gaps, criticality, build, and whose desk each part of it lands on."
          action="Raise a reporting demand"
          onOpen={() => onChange({ ...view, flow: 'new', step: 1, demand: undefined })}
        />
        <Door
          title="A change to a report that exists"
          detail="The same chain from most of the way along it, and the point is what does not have to be redone. This is the path that carries the volume in real life, and the one that deserves the shortest lead time."
          action="Open a report and change it"
          onOpen={() => onChange({ ...view, flow: 'delta', step: 1, demand: undefined })}
        />
        <Door
          title="A change at the source"
          detail="The chain backwards. A supplier changes what it sends, or an entity falls away: impact first — which attributes, which products, which reports, and which of those are regulatory — and only then repair forwards."
          action="Trace an impact"
          onOpen={() => onChange({ ...view, flow: 'source', step: 1, demand: undefined })}
        />
      </div>

      {estate.demands.length > 0 && (
        <section className="change__panel" data-testid="raised-demands">
          <h2 className="change__panel-title">What you have raised</h2>
          <ul className="change__breaks">
            {estate.demands.map((demand) => (
              <li key={demand.id}>
                <button
                  className="table__name"
                  type="button"
                  onClick={() => onChange({ ...view, flow: 'new', demand: demand.id, step: 11 })}
                >
                  {demand.name}
                </button>
                <span className="change__basis-where">
                  {estate.takenFor(demand.id).length} requirements taken, serving from{' '}
                  {periodLabel(demand.scope.fromPeriod)}. It is in the consumer list as at {periodLabel(view.period)}.
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="change__panel">
        <h2 className="change__panel-title">Waiting on somebody</h2>
        <p className="change__lead">
          Whatever way something arrived, it ends on a desk. This is where the lead time lives, and it is the only
          honest answer to how much of this is really automated: the agents prepare, and not one of them decides.
        </p>
        <Queue
          entries={waiting}
          empty={
            <>
              Nothing is waiting on anybody, because you have not raised anything yet. Take the first door and this
              fills up — with requests that stay requested, which is the point.
            </>
          }
        />
      </section>
    </section>
  )
}

function Door({
  title,
  detail,
  action,
  onOpen,
}: {
  title: string
  detail: string
  action: string
  onOpen: () => void
}) {
  return (
    <section className="change__door">
      <h2 className="change__door-title">{title}</h2>
      <p className="change__lead">{detail}</p>
      <button className="button" type="button" onClick={onOpen}>
        {action}
      </button>
    </section>
  )
}

function NotYet({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  return (
    <section className="change" data-testid="change-not-yet">
      <header className="change__head">
        <h1 className="list__title">{view.flow === 'delta' ? 'A change to a report' : 'A change at the source'}</h1>
        <hr className="list__rule" />
        <p className="list__caption">
          This path is specified and is not built yet. Saying so costs less than a screen that appears to walk it — and
          what it would do is the argument either way.
        </p>
      </header>
      <div className="change__panel">
        <button className="button" type="button" onClick={() => onChange({ ...view, flow: undefined, step: undefined })}>
          Back to the three ways in
        </button>
      </div>
    </section>
  )
}
