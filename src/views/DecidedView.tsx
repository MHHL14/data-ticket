import type { ViewState } from '../routes'
import type { Estate, Waiting } from '../derive/withSession'
import { wayInById } from '../model/destinations'
import { ACTIONS } from '../model/actions'

/** The four of the fifteen a visitor can actually walk into today. */
const ANSWERED = ACTIONS.filter((action) => action.answeredBy !== null)
import { CURRENT_PERIOD, periodLabel } from '../model/periods'
import { Queue } from '../ui/Queue'
import { Export } from '../ui/Export'
import { toCsv } from '../ui/csv'
import { month, type Cell, type Sheet } from '../ui/workbook'
import { useSession } from '../ui/SessionContext'
import { ToBuild } from '../ui/ObjectDrawer'
import { AgentName } from '../ui/icons'

/**
 * WHAT YOU DECIDED, WHAT IT DID, AND WHAT YOU WOULD BE TAKING ON.
 *
 * The last screen, and it is about the visitor rather than about the
 * environment. Somebody who opened a link somebody else sent them and clicked
 * for twenty minutes has taken half a dozen decisions; the strongest possible
 * ending is their own list of them, the figures each one moved, what is now
 * sitting on somebody else's desk because of it, and what would have to exist
 * for any of it to be real work rather than clicking.
 *
 * **The order is the argument.** What you decided first, because it is theirs.
 * What it did second, because that is the claim. What is now waiting third,
 * because that is the half that keeps the claim honest — deciding to correct
 * something is not correcting it. And what you would be taking on last, because
 * an ask made before the evidence is a pitch.
 *
 * **Before any decision it says so plainly.** A management team member who has
 * read rather than clicked is not shown four empty panels; they are told they
 * have decided nothing yet, and given the four doors.
 */
export function DecidedView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const { estate } = useSession()

  const summary = estate.whatYouDecided(CURRENT_PERIOD)
  const waiting = estate.waitingOn(CURRENT_PERIOD)

  if (summary.empty) {
    return (
      <section className="change" data-testid="decided-view">
        <header className="change__head">
          <h1 className="list__title">What you decided</h1>
          <hr className="list__rule" />
        </header>

        <div className="change__panel" data-testid="decided-empty">
          <p className="change__headline">You have not decided anything yet, so there is nothing here about you.</p>
          <p className="change__lead">
            That is a state and not a blank screen. Everything in this environment is counted at the moment it is shown,
            including this: the list below fills up as you settle a definition, take a row into a report of your own, or
            decide what happens to a break in the month. Nothing is stored anywhere but in this browser, and{' '}
            <em>Reset</em> at the top of the screen empties it again.
          </p>
          {/*
            The four occasions, each now an action inside the block that owns
            the work rather than a place of its own — so a chip carries a
            visitor to that block with that action open. Only the four that
            have a screen behind them are here; the other eleven are named on
            the blocks themselves and marked as not built. See `model/actions.ts`.
          */}
          <p className="change__lead">Four things to do, and each of them ends in something you can decide.</p>
          <div className="change__chips">
            {ANSWERED.map((action) => (
              <button
                className="button button--quiet"
                type="button"
                key={action.id}
                onClick={() =>
                  onChange({
                    ...view,
                    destination: action.block,
                    do: action.answeredBy!,
                    selected: null,
                    path: undefined,
                  })
                }
              >
                {action.button} — {action.question.toLowerCase()}
              </button>
            ))}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="change" data-testid="decided-view">
      <header className="change__head">
        <h1 className="list__title">What you decided</h1>
        <hr className="list__rule" />
        <p className="list__caption">
          {summary.acts.length} {summary.acts.length === 1 ? 'decision' : 'decisions'}, {summary.moved.length}{' '}
          {summary.moved.length === 1 ? 'figure' : 'figures'} moved because of them, and {waiting.length}{' '}
          {waiting.length === 1 ? 'thing' : 'things'} now waiting on somebody who is not you. Read as at{' '}
          {periodLabel(CURRENT_PERIOD)}, like everything else here.
        </p>
        {/*
          THE SESSION TRAIL AS SOMETHING THAT LEAVES THE ROOM.

          The one artefact on this screen a visitor would actually forward: what
          they decided, what it moved, and what is now on somebody's desk. The
          decisions and what-changed tabs are the two every workbook here
          carries — on this screen they are the subject rather than the context,
          and the data sheet is the queue those decisions created.
        */}
        <Export
          build={() => toCsv(trail(summary, waiting))}
          sheets={() => [waitingSheet(waiting)]}
          what="What you decided in this session"
          question="What did I decide, what did it move, and what is now waiting on somebody?"
          period={CURRENT_PERIOD}
          rows={summary.acts.length}
          label={`Export ${summary.acts.length} ${summary.acts.length === 1 ? 'decision' : 'decisions'} as CSV`}
        />
      </header>

      <div className="change__body">
        <section className="change__panel">
          <h2 className="change__panel-title">What you decided</h2>
          <ul className="change__breaks" data-testid="decided-acts">
            {summary.acts.map((act) => (
              <li key={act.id}>
                <strong>{act.what}</strong> — you {act.said}, as at {periodLabel(act.period)}.
                {act.detail !== '' && <span className="change__basis-where">“{act.detail}”</span>}
                <span className="change__basis-where">
                  Taken through {wayInById(act.where).label}, which is where that kind of thing is settled.
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="change__panel">
          <h2 className="change__panel-title">What it did to the environment</h2>
          {summary.moved.length === 0 ? (
            <p className="change__note" data-testid="decided-moved">
              Nothing counted moved. That is what a rejection is: a decision that nothing changes, recorded so that the
              next person to ask does not have to decide it again.
            </p>
          ) : (
            <table className="minitable" data-testid="decided-moved">
              <thead>
                <tr>
                  <th scope="col">Figure</th>
                  <th scope="col" className="table__num">Before you</th>
                  <th scope="col" className="table__num">Now</th>
                  <th scope="col">Why it moved</th>
                </tr>
              </thead>
              <tbody>
                {summary.moved.map((row) => (
                  <tr key={row.what} data-testid={`moved-${row.what.replace(/\s+/g, '-').toLowerCase()}`}>
                    <td>{row.what}</td>
                    <td className="table__num">{row.from}</td>
                    <td className="table__num">
                      <strong>{row.to}</strong>
                    </td>
                    <td>
                      <span className="table__sub">{row.because}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="change__panel" data-testid="decided-waiting">
          <h2 className="change__panel-title">And what is now waiting on somebody else</h2>
          <p className="change__lead">
            This is the half that keeps the rest of the screen honest. Deciding to correct a break is not correcting it;
            raising a request is not being answered; agreeing a definition is asking somebody to agree it. Every agent
            in this environment prepares, and not one of them decides — so what a decision does is move work from a
            queue nobody has looked at onto a named desk, where it sits for as long as it sits. That is the lead time,
            and it is the only honest answer to how much of this is really automated.
          </p>
          <Queue
            entries={waiting}
            period={CURRENT_PERIOD}
            empty={
              <>
                Nothing is waiting on anybody. Everything you decided was settled by you — a break accepted with a
                reason is closed by the person who accepted it, which is the one of the three actions that does not
                hand the work on.
              </>
            }
          />
        </section>

        <section className="change__panel" data-testid="decided-taking-on">
          <h2 className="change__panel-title">And what you would be taking on</h2>
          <p className="change__lead">
            Every one of those decisions was taken in a place that had already said what it could not answer on its
            own. This is that list, for the ways in you actually used — ranked by how many places in the whole
            environment need each one, which is the only part of an investment case nobody in the room can argue away:
            it is arrived at by adding up sentences the screens wrote about themselves, in places you clicked on the
            way here.
          </p>
          <ul className="change__breaks">
            {summary.takingOn.map((row) => (
              <li key={row.capability.id} data-testid={`taking-${row.capability.id}`}>
                <button
                  className="table__name"
                  type="button"
                  onClick={() => onChange({ ...view, destination: 'to-be-built', selected: row.capability.id })}
                >
                  {/* The whole row is this screen's own control, so the ⓘ has nowhere to go inside it — see `bare`. */}
                  <AgentName capabilityId={row.capability.id} bare />
                </button>
                <ToBuild />
                {!row.owned && <span className="tag tag--bad">nobody owns it</span>}
                <span className="change__basis-where">
                  {row.capability.purpose} Needed in {row.places}{' '}
                  {row.places === 1 ? 'place' : 'places'} across the environment, {row.placesHere} of them on the ways in
                  you used. Build {row.capability.build}, materiality {row.capability.materiality}.
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  )
}

/**
 * THE TRAIL AS COLUMNS.
 *
 * Three sections in one file, each under its own heading row, because that is
 * how somebody reads this screen and a file that split them into three
 * downloads would be three things to attach to one mail. The workbook does the
 * same three properly — a tab each — which is exactly the difference between
 * the two formats.
 */
function trail(
  summary: ReturnType<Estate['whatYouDecided']>,
  waiting: readonly Waiting[],
): string[][] {
  return [
    ['What you decided', '', '', ''],
    ['What was decided about', 'What you did', 'On what grounds', 'As at'],
    ...summary.acts.map((act) => [act.what, act.said, act.detail, act.period]),
    ['', '', '', ''],
    ['What it did to the environment', '', '', ''],
    ['Figure', 'Before you', 'Now', 'Why it moved'],
    ...summary.moved.map((row) => [row.what, `${row.from}`, `${row.to}`, row.because]),
    ['', '', '', ''],
    ['And what is now waiting on somebody', '', '', ''],
    ['What is being asked for', 'On whose desk', 'Raised as at', 'What waits on it'],
    ...waiting.map((entry) => [entry.what, entry.waitingOn, entry.raisedAt, entry.blocking]),
  ]
}

/** The queue as the workbook's data sheet: what a decision handed to somebody else. */
function waitingSheet(waiting: readonly Waiting[]): Sheet {
  return {
    name: 'Waiting on somebody',
    columns: ['What is being asked for', 'On whose desk', 'Raised as at', 'What waits on it', 'Why the wait exists'],
    rows: waiting.map((entry): Cell[] => [
      entry.what,
      entry.waitingOn,
      month(entry.raisedAt),
      entry.blocking,
      entry.says,
    ]),
    emptyBecause:
      'Nothing is waiting on anybody. Everything decided was settled by the person who decided it — a break accepted with a reason is closed by them, which is the one of the three actions that does not hand the work on.',
  }
}
