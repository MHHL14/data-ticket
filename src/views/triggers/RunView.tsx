import type { ViewState, RunPath } from '../../routes'
import type { Deviation } from '../../derive/quality'
import { periodAsked, RUN_PATHS } from '../../routes'
import { AskedPeriod } from '../../ui/AskedPeriod'
import { touchpoints } from './runTouchpoints'
import { attributeById } from '../../model/attributes'
import { entities, deliversIn } from '../../model/entities'
import { periodLabel } from '../../model/periods'
import { BOOKS_CLOSE_DAY } from '../../model/rebuilds'
import { ProposalCard } from '../../ui/ProposalCard'
import { Queue } from '../../ui/Queue'
import { useSession } from '../../ui/SessionContext'
import { capabilityAt, ToBuild} from '../../ui/ObjectDrawer'
import { AgentName } from '../../ui/icons'

export { touchpoints } from './runTouchpoints'

/**
 * HOW DID LAST MONTH GO — AND WHAT ARE YOU GOING TO DO ABOUT IT.
 *
 * Four ways into one month. From the period, because that is how somebody who
 * runs the close arrives. From a report, because that is how the person who has
 * to file it arrives, and their question is not "what failed" but "can I send
 * it". From an entity, because a late January is worth a conversation only if it
 * is the fourth late January. From a deviation, because that is where all three
 * of the others end up.
 *
 * **And they all end in the same place on purpose.** Every path here finishes
 * at a break with three things a person can do about it, and that is the whole
 * argument of this screen: an environment that reported the month back and
 * stopped would be the fifth dashboard in an estate that already has four.
 *
 * **The count in the header is the one that moves.** Deviations found is what
 * the checks said and it does not move for anybody — none of the three actions
 * makes a check stop failing. What moves is how many of them are still sitting
 * on a desk, and it moves in the nav two inches to the left at the same moment,
 * because it is the same figure read through the same layer.
 */

const PATH_LABELS: Record<RunPath, string> = {
  period: 'From the period',
  report: 'From a report',
  entity: 'From an entity',
  deviation: 'From a deviation',
}

/** How many of the month's breaks to put on the screen at once. */
const SHOWN = 6

function percent(share: number): string {
  return `${(share * 100).toFixed(1)}%`
}

export function RunView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  /* The month is part of what is being asked here, so it is read from the
     question rather than from a frame around it. See `AskedPeriod`. */
  const period = periodAsked(view)
  const { estate, decide } = useSession()

  const path = (RUN_PATHS.includes(view.path as RunPath) ? view.path : 'period') as RunPath
  const month = estate.periodRun(period)
  const waiting = estate.undecidedDeviations(period)

  /* The way through from anywhere on this screen to the decision it ends in. */
  const openDeviation = (deviation: Deviation) =>
    onChange({ ...view, path: 'deviation', selected: estate.deviationId(deviation) })

  return (
    <section className="change" data-testid="run-view">
      <header className="change__head">
        <h1 className="list__title">Run the month</h1>
        <hr className="list__rule" />
        {/*
          The month is the question here rather than a frame around it: this
          screen is about what arrived, what was rebuilt, what ran and what
          went wrong, and every one of those is an event in a particular close.
        */}
        <AskedPeriod view={view} onChange={onChange} label="Reading the close of" />
        <p className="list__caption">{month.says}</p>
        <p className="change__headline">
          <span data-testid="run-found">{month.deviations.length}</span> deviations found this month, of which{' '}
          <strong data-testid="run-waiting">{waiting.length}</strong> are still waiting on somebody to decide what
          happens next. That second figure is the one you can move from here, and it is the figure printed beside{' '}
          <em>Run the checks</em> on the quality block.
        </p>
      </header>

      <div className="change__chips" data-testid="run-ways-in">
        {RUN_PATHS.map((candidate) => (
          <button
            className="button button--quiet"
            type="button"
            key={candidate}
            aria-pressed={candidate === path}
            onClick={() => onChange({ ...view, path: candidate, selected: null })}
          >
            {PATH_LABELS[candidate]}
          </button>
        ))}
      </div>

      {path === 'period' && <FromThePeriod view={view} onOpen={openDeviation} />}
      {path === 'report' && <FromAReport view={view} onChange={onChange} onOpen={openDeviation} />}
      {path === 'entity' && <FromAnEntity view={view} onChange={onChange} onOpen={openDeviation} />}
      {path === 'deviation' && (
        <section className="change__body" data-testid="run-deviation">
          <div className="change__panel">
            <h2 className="change__panel-title">
              {view.selected === null
                ? `The ${Math.min(SHOWN, month.deviations.length)} largest breaks of ${periodLabel(period)}`
                : 'This break'}
            </h2>
            <p className="change__lead">
              Ordered by the records behind them, because nothing in this estate assigns a severity and inventing one
              here would be the environment taking a judgement away from the person whose job it is. Three things can be
              done with each: correct the records at the source, ask for the delivery again, or accept it — out loud,
              with the reason recorded.
            </p>

            {month.deviations.length === 0 ? (
              <p className="change__note" data-testid="run-no-deviations">
                Not one check deviated in {periodLabel(period)}. There is nothing here to decide, which is the one
                state this screen is glad to be in.
              </p>
            ) : (
              (view.selected === null
                ? estate.deviationProposals(period).slice(0, SHOWN)
                : [estate.deviationProposalById(view.selected, period)].filter(
                    (proposal): proposal is NonNullable<typeof proposal> => proposal !== null,
                  )
              ).map((proposal) => (
                <ProposalCard
                  key={proposal.id}
                  proposal={proposal}
                  decision={estate.decisionFor(proposal.id)}
                  period={period}
                  onDecide={(action, detail) => decide(proposal, action, detail, period)}
                />
              ))
            )}

            {view.selected !== null && (
              <button
                className="button button--quiet"
                type="button"
                onClick={() => onChange({ ...view, selected: null })}
              >
                See the rest of the month
              </button>
            )}

            <p className="callout__requires">
              Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'run-view:decision').id} />
              <ToBuild />
            </p>
          </div>

          {/*
            The other half of the decision, and the screen is worth less without
            it. Correcting a break is not correcting it: the work moves from a
            queue nobody has looked at onto a named desk, and it sits there for
            as long as it sits. Accepting it with a reason is the one of the
            three that ends here, which is why this list is shorter than the
            decisions above it.
          */}
          <div className="change__panel" data-testid="run-handed-on">
            <h2 className="change__panel-title">And what that handed to somebody else</h2>
            <Queue
              period={period}
              entries={estate.waitingOn(period).filter((entry) => entry.id.startsWith('handover:'))}
              empty={
                <>
                  Nothing has been handed on. Either nothing has been decided here yet, or what was decided was accepted
                  with a reason — which is the one of the three actions that is settled by the person taking it.
                </>
              }
            />
          </div>

          <div className="change__panel">
            <h2 className="change__panel-title">What no check was ever written for</h2>
            <p className="change__lead">
              Everything above is a rule somebody thought to write. A figure that moved this month for a reason nobody
              anticipated is invisible here, and it is invisible everywhere else in the bank too — which is the honest
              limit of a screen built entirely out of checks.
            </p>
            <p className="callout__requires">
              Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'run-view:deviation').id} />
              <ToBuild />
            </p>
          </div>
        </section>
      )}
    </section>
  )
}

/* ============================================================ the period */

/**
 * The month in the order it happened in: the deliveries land, the products
 * rebuild, the checks run. A screen that led with the pass rate would report
 * the last consequence first, and a bad month almost always has its cause
 * several steps upstream of where anybody notices it.
 */
function FromThePeriod({ view, onOpen }: { view: ViewState; onOpen: (deviation: Deviation) => void }) {
  /* The month is part of what is being asked here, so it is read from the
     question rather than from a frame around it. See `AskedPeriod`. */
  const period = periodAsked(view)
  const { estate } = useSession()
  const month = estate.periodRun(period)
  const lead = month.leadTime

  return (
    <div className="change__body" data-testid="run-period">
      <section className="change__panel" data-testid="run-arrivals">
        <h2 className="change__panel-title">What arrived</h2>
        <p className="change__lead">
          Six delivery agreements, six deadlines, and what actually happened against each. The day is working days after
          the close; the books shut on day {BOOKS_CLOSE_DAY}.
        </p>
        <table className="minitable">
          <thead>
            <tr>
              <th scope="col">Entity</th>
              <th scope="col" className="table__num">Landed on day</th>
              <th scope="col" className="table__num">Agreed by day</th>
              <th scope="col" className="table__num">Completeness</th>
              <th scope="col">Against the agreement</th>
            </tr>
          </thead>
          <tbody>
            {month.arrivals.map((arrival) => (
              <tr key={arrival.entityId}>
                <td>{arrival.entityName}</td>
                <td className="table__num">{arrival.landedOnDay}</td>
                <td className="table__num">{arrival.deadlineDay}</td>
                <td className="table__num">{percent(arrival.completeness)}</td>
                <td>
                  {arrival.onTime ? (
                    <span className="tag tag--good">inside the window</span>
                  ) : (
                    <span className="tag tag--bad">
                      {arrival.daysLate} working {arrival.daysLate === 1 ? 'day' : 'days'} late
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {/*
          THE ONE PANEL ON THIS SCREEN WITH NOTHING BEHIND IT, SAID RATHER THAN
          FILLED IN.

          This footer read "Requires · Sourcing agreement (DSA) agent". The
          declaration behind it had been inherited from *delivery monitoring*
          when the catalogue was cut, on the argument that what turned up read
          against what was signed is the agreement one step later in time. The
          argument holds; the owners' decision is the thing it has to answer
          to, and they modelled watching deliveries as an entry of its own and
          then did not select it. Naming the agreement agent here credited it
          with half a dropped capability's work, on a build its owner sized M,
          and left the count of places saying the selection had cost nothing.

          The declaration is gone from `runTouchpoints.ts` and the table stays
          exactly as it was, with an absence stated under it. That is the same
          choice Integration & Products makes about its missing Run action, for
          the same reason: a name with no agent behind it costs more than an
          admitted gap, because a room that later finds out one name was
          decorative stops believing the ones that were not.
        */}
        <p className="change__note">
          Every day and every percentage above is read out of records this environment already holds — and read by
          nobody until somebody opens this page in the week the close is being struck. Watching arrivals was scoped as
          a capability of its own and then left out of the thirteen, so a book that has not turned up stays something
          a person discovers rather than something anybody is told.
        </p>
        <p className="callout__requires" data-testid="arrivals-unanswered">
          Requires · nothing on the selected list
        </p>
      </section>

      <section className="change__panel" data-testid="run-products">
        <h2 className="change__panel-title">What was rebuilt</h2>
        <p className="change__lead">
          {month.missedTheClose.length === 0
            ? 'Every run of the month published before the books closed.'
            : `${month.missedTheClose.length} of ${month.products.length} runs did not publish before the books closed on day ${BOOKS_CLOSE_DAY}. A product that publishes after it has missed the month rather than merely run late.`}
        </p>
        <table className="minitable">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col" className="table__num">Ran on day</th>
              <th scope="col">Outcome</th>
              <th scope="col">What held it up</th>
            </tr>
          </thead>
          <tbody>
            {month.products.map((product) => (
              <tr key={product.productId}>
                <td>{product.productName}</td>
                <td className="table__num">{product.ranOnDay ?? '—'}</td>
                <td>
                  {product.withinClose ? (
                    <span className="tag tag--good">published</span>
                  ) : (
                    <span className="tag tag--bad">missed the close</span>
                  )}
                </td>
                <td>
                  <span className="table__sub">{product.because}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="change__panel" data-testid="run-checks">
        <h2 className="change__panel-title">What ran, and what it found</h2>
        {/*
          THE SHARE SITS BESIDE THE FIGURE IT IS A SHARE OF.

          This read *1,068 checks ran, 812 passed and 256 deviated — 76.0% of
          what ran*, with the percentage hard against the deviation count. It
          is the pass rate, and 256 of 1,068 is 24%; a risk reader scanning the
          line saw three quarters of the book failing. Nothing was miscounted —
          the clause was in the wrong place.
        */}
        <p className="change__headline" data-testid="run-checks-said">
          {month.quality.checked.toLocaleString('en-GB')} checks ran —{' '}
          {month.quality.passed.toLocaleString('en-GB')} passed, {percent(month.quality.passRate)} of what ran, and{' '}
          {month.quality.deviated.toLocaleString('en-GB')} deviated. {month.quality.notRun} could not run at all.
        </p>
        <p className="change__lead">
          {month.standing.length} of those breaks were already there before this month. A check that has deviated every
          month for two years reads exactly like one that broke this morning on any screen showing only the current
          month, which is why they are counted apart.
        </p>
        {/*
          WHAT THE ELEVEN DAYS ARE ELEVEN DAYS OF.

          It said *the close took 11 working days*, three lines under a table
          whose own scale is *working days after the close, and the books shut
          on day 15*, and two lines above *it published on day 16*. Eleven and
          sixteen, on one panel, for one month. Nothing was miscounted:
          `leadTimeFor` measures from the first delivery landing, not from the
          close — waiting is first delivery to last, computing is last delivery
          to last publish — and on this month the first book arrived on day
          five. So the figure was right and the clock it was hung on was never
          stated. It is now, in the same sentence, and the day the last product
          published is what ties the two scales together.
        */}
        {lead !== null && (
          <p className="change__note" data-testid="run-lead">
            From the first delivery to the last product published took {lead.totalDays} working days:{' '}
            {lead.waitingDays} waiting for the last delivery and {lead.computingDays} building once everything had
            arrived. It published on day {lead.lastPublishedDay}, which is {lead.withinClose ? 'inside' : 'past'} the
            day the books shut.
          </p>
        )}

        <h3 className="change__subheading">The largest of them</h3>
        <ul className="change__breaks">
          {month.deviations
            .slice()
            .sort((left, right) => right.recordsDeviating - left.recordsDeviating)
            .slice(0, SHOWN)
            .map((deviation) => (
              <li key={estate.deviationId(deviation)}>
                <strong>{attributeById(deviation.attributeId).name}</strong> —{' '}
                {deviation.recordsDeviating.toLocaleString('en-GB')} records failing at{' '}
                {entities.find((entity) => entity.id === deviation.entityId)?.name ?? deviation.entityId}, deviating
                since {periodLabel(deviation.deviatingSince)}
                <button className="button button--quiet" type="button" onClick={() => onOpen(deviation)}>
                  Decide what happens to it
                </button>
              </li>
            ))}
        </ul>
      </section>
    </div>
  )
}

/* ============================================================ a report */

function FromAReport({
  view,
  onChange,
  onOpen,
}: {
  view: ViewState
  onChange: (next: ViewState) => void
  onOpen: (deviation: Deviation) => void
}) {
  /* The month is part of what is being asked here, so it is read from the
     question rather than from a frame around it. See `AskedPeriod`. */
  const period = periodAsked(view)
  const { estate } = useSession()
  const consumers = estate.consumers(period)
  const chosen = consumers.find((useCase) => useCase.id === view.selected) ?? null

  if (chosen === null) {
    return (
      <div className="change__body">
        <section className="change__panel">
          <h2 className="change__panel-title">Is my report all right this month?</h2>
          <p className="change__lead">
            Not "what failed" but "can I send it" — which is a different question with a different answer, and the one
            nobody can get today without tracing a batch log by hand. Every consumer answers it, including one you
            raised yourself.
          </p>
          <div className="change__chips">
            {consumers.map((useCase) => (
              <button
                className="button button--quiet"
                type="button"
                key={useCase.id}
                onClick={() => onChange({ ...view, selected: useCase.id })}
              >
                {useCase.name}
              </button>
            ))}
          </div>
        </section>
      </div>
    )
  }

  const run = estate.reportRun(chosen.id, period)

  return (
    <div className="change__body" data-testid="run-report">
      <section className="change__panel">
        <h2 className="change__panel-title">{run.useCaseName}</h2>
        <p className="change__headline" data-testid="run-delivered">
          {run.delivered
            ? `It could be delivered for ${periodLabel(period)}.`
            : `It could not be delivered for ${periodLabel(period)}.`}
        </p>
        <ul className="change__breaks" data-testid="run-because">
          {run.because.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="callout__requires">
          Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'run-view:report').id} />
          <ToBuild />
        </p>
      </section>

      <section className="change__panel">
        <h2 className="change__panel-title">What it rests on</h2>
        <table className="minitable">
          <thead>
            <tr>
              <th scope="col">Run</th>
              <th scope="col" className="table__num">Ran on day</th>
              <th scope="col">Outcome</th>
            </tr>
          </thead>
          <tbody>
            {run.products.map((product) => (
              <tr key={product.productId}>
                <td>{product.productName}</td>
                <td className="table__num">{product.ranOnDay ?? '—'}</td>
                <td>
                  {product.withinClose ? (
                    <span className="tag tag--good">published</span>
                  ) : (
                    <span className="tag tag--bad">missed the close</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {/*
          RUNS, NOT A PART OF THE CHECKS.

          This read *96 checks stand over the data behind it, and 141 of them
          deviated* — a subset larger than the set it was drawn from, on the
          screen a reader goes to when they want to know whether last month
          holds. Both figures were counted and both were right: a check is
          written once and runs once per delivering entity per month, so the
          runs outnumber the checks. It was *of them* that was wrong, and the
          same sentence in `Assurance` was wrong in the same way.
        */}
        <p className="change__note" data-testid="run-report-checks">
          {run.checks} checks stand over the data behind it as at {periodLabel(period)}, and{' '}
          {run.deviations.length} of the runs behind them deviated.
        </p>
      </section>

      <section className="change__panel">
        <h2 className="change__panel-title">And what is open under it</h2>
        {run.deviations.length === 0 ? (
          <p className="change__note">Nothing standing over this report's data deviated this month.</p>
        ) : (
          <ul className="change__breaks">
            {run.deviations.slice(0, SHOWN).map((deviation) => (
              <li key={estate.deviationId(deviation)}>
                <strong>{attributeById(deviation.attributeId).name}</strong> —{' '}
                {deviation.recordsDeviating.toLocaleString('en-GB')} records failing at{' '}
                {entities.find((entity) => entity.id === deviation.entityId)?.name ?? deviation.entityId}, deviating
                since {periodLabel(deviation.deviatingSince)}
                <button className="button button--quiet" type="button" onClick={() => onOpen(deviation)}>
                  Decide what happens to it
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          className="button button--quiet"
          type="button"
          onClick={() => onChange({ ...view, selected: null })}
        >
          Another report
        </button>
      </section>
    </div>
  )
}

/* ============================================================ an entity */

function FromAnEntity({
  view,
  onChange,
  onOpen,
}: {
  view: ViewState
  onChange: (next: ViewState) => void
  onOpen: (deviation: Deviation) => void
}) {
  /* The month is part of what is being asked here, so it is read from the
     question rather than from a frame around it. See `AskedPeriod`. */
  const period = periodAsked(view)
  const { estate } = useSession()
  const live = entities.filter((entity) => deliversIn(entity, period))
  const chosen = live.find((entity) => entity.id === view.selected) ?? null

  if (chosen === null) {
    return (
      <div className="change__body">
        <section className="change__panel">
          <h2 className="change__panel-title">What does this supplier's history actually look like?</h2>
          <p className="change__lead">
            {live.length} entities were delivering as at {periodLabel(period)}. A late January is worth a
            conversation only when it is the fourth late January, and that is a thing to be seen rather than described.
          </p>
          <div className="change__chips">
            {live.map((entity) => (
              <button
                className="button button--quiet"
                type="button"
                key={entity.id}
                onClick={() => onChange({ ...view, selected: entity.id })}
              >
                {entity.name}
              </button>
            ))}
          </div>
        </section>
      </div>
    )
  }

  const run = estate.entityRun(chosen.id, period)

  return (
    <div className="change__body" data-testid="run-entity">
      <section className="change__panel">
        <h2 className="change__panel-title">{run.entityName}</h2>
        <p className="change__headline">{run.says}</p>

        <h3 className="change__subheading">Every delivery, in order</h3>
        <ul className="run__strip" data-testid="run-history">
          {run.history.map((row) => (
            <li
              className={`strip__cell strip__cell--${row.daysLate > 0 ? 'late' : row.meetsStandard ? 'met' : 'short'}`}
              key={row.period}
              title={`${periodLabel(row.period)} — ${percent(row.completeness)} complete, ${
                row.daysLate === 0 ? 'inside the window' : `${row.daysLate} working days late`
              }`}
            >
              <span className="shell__sr-only">
                {periodLabel(row.period)} — {percent(row.completeness)} complete,{' '}
                {row.daysLate === 0 ? 'inside the window' : `${row.daysLate} working days late`}
              </span>
            </li>
          ))}
        </ul>
        {/*
          The swatch is the span and the words sit beside it, which is what the
          class is for. Putting the text inside a ten-pixel square stacked three
          labels on top of each other — the browser found it, and no test would
          have, because the markup was perfectly valid and read correctly to a
          screen reader.
        */}
        <p className="strip__legend">
          <span className="strip__key strip__key--met" /> met the agreed completeness{' '}
          <span className="strip__key strip__key--short" /> arrived short of it{' '}
          <span className="strip__key strip__key--late" /> arrived late
        </p>

        {run.patterns.length > 0 && (
          <>
            <h3 className="change__subheading">What recurs</h3>
            <ul className="change__breaks">
              {run.patterns.map((pattern) => (
                <li key={`${pattern.kind}-${pattern.occurrences.join('-')}`}>{pattern.what}</li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="change__panel">
        <h2 className="change__panel-title">And what its book failed on this month</h2>
        {/* The same misplaced clause as on the period panel; see the comment there. */}
        <p className="change__note" data-testid="run-entity-said">
          {run.quality.checked.toLocaleString('en-GB')} checks ran against this book in {periodLabel(period)} —{' '}
          {run.quality.passed.toLocaleString('en-GB')} passed, {percent(run.quality.passRate)} of what ran, and{' '}
          {run.quality.deviated.toLocaleString('en-GB')} deviated. The estate-wide figure is an average over six books
          in wildly different health, and is true of none of them.
        </p>
        {run.deviations.length > 0 && (
          <ul className="change__breaks">
            {run.deviations
              .slice()
              .sort((left, right) => right.recordsDeviating - left.recordsDeviating)
              .slice(0, SHOWN)
              .map((deviation) => (
                <li key={estate.deviationId(deviation)}>
                  <strong>{attributeById(deviation.attributeId).name}</strong> —{' '}
                  {deviation.recordsDeviating.toLocaleString('en-GB')} records failing, deviating since{' '}
                  {periodLabel(deviation.deviatingSince)}
                  <button className="button button--quiet" type="button" onClick={() => onOpen(deviation)}>
                    Decide what happens to it
                  </button>
                </li>
              ))}
          </ul>
        )}
        <button
          className="button button--quiet"
          type="button"
          onClick={() => onChange({ ...view, selected: null })}
        >
          Another entity
        </button>
      </section>
    </div>
  )
}
