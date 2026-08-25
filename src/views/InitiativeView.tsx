import { CURRENT_PERIOD } from '../model/periods'
import { useRef } from 'react'
import type { BlockId } from '../model/types'
import type { ViewState } from '../routes'
import { blockById, blocks } from '../model/blocks'
import { AgentName } from '../ui/icons'
import { capabilities, ownedCapabilities, unownedCapabilities } from '../model/capabilities'
import { initiativeById, initiatives } from '../model/initiatives'
import { touchpointCount } from '../model/touchpoints'
import { useEstate } from '../ui/SessionContext'
import { Export } from '../ui/Export'

/**
 * The same work, read along the project organisation instead of along the
 * ecosystem — because every initiative has an owner, and an owner who cannot
 * find their own work in this environment will not believe the rest of it
 * either.
 *
 * **The table is the easy half.** Owner, how many capabilities, how many still
 * to build, how many places in the environment need them, and which blocks
 * those places land in. Every figure counted, and an initiative nothing has
 * declared for yet says nought rather than dropping off the list — a screen
 * that shows three rows where the programme has four is a screen that has
 * quietly taken a decision on somebody's behalf.
 *
 * **Three things underneath it are why the screen exists**, and all three are
 * the same kind of statement: a fact for the room to decide about.
 *
 * *The block nobody covers.* One of the four is no initiative's home.
 *
 * *The capabilities nobody owns.* Six of them, and they are the shared
 * preconditions rather than six use cases somebody forgot — which is why
 * nobody has been made responsible: none of them delivers anything on its own.
 *
 * *The crossings.* Derived rather than listed — see `derive/initiatives.ts` for
 * why that distinction is the point rather than a tidiness. Two came out of the
 * owner conversations; the rules that find those two find four more nobody
 * wrote down, including the snapshot store that belongs to no initiative while
 * two initiatives wait on it.
 *
 * **None of it is dressed as an alarm.** No warning tint, no status pill, no
 * exclamation. Every one of these is a question this environment is not
 * entitled to answer — who picks up the integration block, who takes the five,
 * whether Christel knows she cannot finish her fourth alone — and putting a
 * warning colour on a question answers it for the people whose job it is to
 * decide.
 */

function blockLabels(ids: BlockId[]): string {
  return ids.map((id) => blockById(id).label).join(' · ')
}

/**
 * Where a crossing came from.
 *
 * Not a status and deliberately not a pill: "recorded nowhere" is not worse
 * than "agreed in August", it is newer. Both get the same quiet line, and the
 * one distinction between them is the one a reader actually needs — whether the
 * room has had this conversation yet.
 */
function Recorded({ recorded }: { recorded: boolean }) {
  return (
    <span className="own__source">
      {recorded ? 'agreed with the owners in August' : 'recorded nowhere — found in the model'}
    </span>
  )
}

/**
 * A capability's name, and the way through to what it would cost and who waits
 * on it.
 *
 * A thin wrapper over `AgentName` rather than a button of its own: the name and
 * the robot beside it are one component everywhere in this environment — see
 * `ui/icons.tsx` — and this keeps the local name the rest of the file reads by.
 */
function Reach({
  capabilityId,
  onOpen,
}: {
  capabilityId: string
  onOpen: (capabilityId: string) => void
}) {
  return <AgentName capabilityId={capabilityId} onOpenCapability={onOpen} />
}

export function InitiativeView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const estate = useEstate()
  const summaries = estate.initiativeSummaries()
  const uncovered = estate.blocksNoInitiativeCovers()
  const owned = ownedCapabilities()
  const unowned = unownedCapabilities()
  const place = estate.crossingsOfPlace()
  const sequence = estate.crossingsOfSequence()

  /**
   * Nobody's home block is not the same as nobody's work. One initiative's
   * places do land in the uncovered block even though no initiative claims it,
   * and that is worth counting rather than glossing: the block is unowned, not
   * untouched, and the two invite different questions of the room.
   */
  const reachingIn = summaries.filter((summary) => summary.landsIn.some((blockId) => uncovered.includes(blockId)))

  const newlyFound = [...place, ...sequence].filter((crossing) => !crossing.recorded).length

  function open(capabilityId: string) {
    onChange({ ...view, selected: capabilityId })
  }

  /* The table as it is drawn, which is what the export reads. See `ui/csv.ts`. */
  const table = useRef<HTMLTableElement>(null)

  return (
    <section className="list">
      <header className="list__head">
        <h1 className="list__title">Initiatives</h1>
        <hr className="list__rule" />

        <p className="list__caption">
          The same work read along the project organisation rather than along the ecosystem.{' '}
          <strong>{initiatives.length} initiatives</strong>, each with an owner, carrying{' '}
          {/*
            ONE PARTITION, READ FROM BOTH ENDS. This half was a sum of each
            initiative's own count — one addend per initiative that carries a
            capability — and the half after it counts the capabilities nobody
            carries. Two capabilities with one owner each and one capability
            with two owners give the same sum, so the sentence agreed with
            itself only while nothing was jointly owned. Nothing is today; the
            model has always allowed it, and the day it happened this sentence
            would have started contradicting its own second half in silence.
          */}
          <strong>
            {owned.length} of the {capabilities.length} capabilities
          </strong>{' '}
          between them. The other {unowned.length} belong to nobody.
        </p>

        <p className="list__filtered">
          Nothing below is a warning. Every figure is counted from the model, and the three sections under the table are
          questions for the people in the room rather than answers this environment is entitled to give.
        </p>

        {/*
          This screen writes its own table rather than going through ObjectList,
          because it is a picture of the project organisation rather than a list
          of the estate — so it has to be given the export by hand, and it is the
          screen most likely to be forwarded to somebody who owns one of the four
          rows. A table that could not be taken away here would be the one gap in
          "every table exports", which is why a test names this route with the
          rest of them rather than trusting the shared shape.
        */}
        <Export
          table={table}
          what="Initiatives and what each one carries"
          period={CURRENT_PERIOD}
          rows={initiatives.length}
        />
      </header>

      <table className="table table--wide" aria-label="Initiatives and what each one carries" ref={table}>
        <thead>
          <tr>
            <th scope="col">Initiative</th>
            <th scope="col">Owner</th>
            <th scope="col">Home block</th>
            <th scope="col" className="table__num">
              Capabilities
            </th>
            <th scope="col" className="table__num">
              Still to build
            </th>
            <th scope="col" className="table__num">
              Needed in
              <span className="table__hint">counted from the screens</span>
            </th>
            <th scope="col">Where those places land</th>
          </tr>
        </thead>
        <tbody>
          {summaries.map((summary) => (
            <tr key={summary.initiativeId} data-testid="initiative-row">
              <td>{summary.name}</td>
              <td>{summary.owner}</td>
              <td>{blockById(summary.homeBlock).label}</td>
              <td className="table__num">
                <strong className="count">{summary.capabilities}</strong>
              </td>
              <td className="table__num">
                <strong className="count">{summary.toBuild}</strong>
                {summary.toBuild === summary.capabilities && (
                  <span className="table__sub">all of them</span>
                )}
              </td>
              {/*
                A zero here is an answer about how far this environment has got,
                not a verdict on the initiative — not every block has a screen
                yet. It keeps its cell and loses only its weight, the same
                treatment the investment list gives the same figure.
              */}
              <td className="table__num">
                <strong className={summary.places === 0 ? 'count count--none' : 'count'} data-testid="places">
                  {summary.places}
                </strong>
                {summary.places === 0 && <span className="table__sub">no screen declares it yet</span>}
              </td>
              <td>
                {summary.landsIn.length === 0 ? (
                  <span className="table__none">Nowhere yet</span>
                ) : (
                  <>
                    {blockLabels(summary.landsIn)}
                    {!summary.landsIn.includes(summary.homeBlock) && (
                      <span className="table__sub">not in its own home block</span>
                    )}
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="owns">
        {/* ------------------------------------------- THE BLOCK NOBODY COVERS */}
        <section className="own" data-testid="uncovered-blocks">
          <h2 className="own__title">
            The {uncovered.length === 1 ? 'block' : 'blocks'} no initiative covers
            <span className="own__count">
              {uncovered.length} of {blocks.length}
            </span>
          </h2>

          <p className="own__claim">
            {uncovered.map((blockId) => blockById(blockId).label).join(' · ')} — nobody’s home block. Every other block
            is somebody’s.
          </p>

          <p className="own__note">
            {reachingIn.length === 0
              ? 'No initiative’s work lands there either, so the block is untouched as well as unclaimed.'
              : `Unowned is not untouched: ${reachingIn.length} of the ${summaries.length} initiatives already ${
                  reachingIn.length === 1 ? 'has places' : 'have places'
                } landing there — ${reachingIn
                  .map((summary) => summary.owner)
                  .join(' · ')} — without anybody having been made responsible for the block.`}{' '}
            That is a project organisation question and it is left standing as one.
          </p>
        </section>

        {/* ------------------------------------- THE CAPABILITIES NOBODY OWNS */}
        <section className="own" data-testid="unowned-capabilities">
          <h2 className="own__title">
            The capabilities nobody owns
            <span className="own__count">
              {unowned.length} of {capabilities.length}
            </span>
          </h2>

          <p className="own__claim">
            No initiative carries {unowned.length} of the {capabilities.length}. Each of them is still in the investment
            list, still counted, and still has nobody to ask about it.
          </p>

          <ul className="own__list">
            {unowned.map((capability) => (
              <li key={capability.id}>
                <Reach capabilityId={capability.id} onOpen={open} />
                <span className="table__sub">
                  needed in {touchpointCount(capability.id)}{' '}
                  {touchpointCount(capability.id) === 1 ? 'place' : 'places'}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* ------------------------------------------------------- THE CROSSINGS */}
        <section className="own" data-testid="crossings">
          <h2 className="own__title">
            Where the initiatives cross
            <span className="own__count">{place.length + sequence.length} found</span>
          </h2>

          {/*
            The sentence that makes the section worth reading. One of these was
            agreed with the owners in August — the availability agent, asked at
            intake and answered in sourcing; the rest came out of the same rules
            applied to the whole model, which is the difference between a screen
            that repeats what a room already knows and one that tells it
            something. There were two until the selection took the other one
            away: a crossing needs two owners, and the lineage work the sourcing
            impact agent leaned on is nobody's now, so it is an unbuilt
            dependency rather than a crossing. Both halves of the sentence below
            are counted, so neither moves by hand.
          */}
          <p className="own__claim">
            Found by rule rather than listed: a capability whose places land outside its initiative’s home block, and a
            capability resting on work its initiative does not own.{' '}
            <strong>
              {place.length + sequence.length - newlyFound} of these came out of the owner conversations; {newlyFound}{' '}
              are recorded nowhere
            </strong>{' '}
            and are here because the rule found them.
          </p>

          <ul className="own__list">
            {place.map((crossing) => {
              const initiative = initiativeById(crossing.initiativeId)

              return (
                <li key={`place-${crossing.capabilityId}-${crossing.initiativeId}`} data-testid="crossing">
                  <Reach capabilityId={crossing.capabilityId} onOpen={open} />
                  <Recorded recorded={crossing.recorded} />
                  <span className="own__where">
                    {initiative.name} · {initiative.owner}
                  </span>
                  {/*
                    The closing sentence used to be one canned line for all of
                    them — "the answer lives a block away" — which was the
                    reasoning recorded for the one crossing anybody had written
                    down, and wrong about the others the rules found: one lands
                    in two blocks rather than one, and one lands in the block no
                    initiative covers, which is a different problem with a
                    different answer. A derived finding cannot carry an authored
                    conclusion.
                  */}
                  <span className="own__line">
                    Its places land in {blockLabels(crossing.landsIn)}, and this initiative’s home block is{' '}
                    {blockById(crossing.homeBlock).label}.{' '}
                    {crossing.landsIn.some((blockId) => uncovered.includes(blockId))
                      ? `${blockLabels(crossing.landsIn.filter((blockId) => uncovered.includes(blockId)))} is nobody’s home block, so there is no second owner to hand any of it to.`
                      : crossing.landsIn.length === 1
                        ? 'The owner is still the owner; the answer lives in somebody else’s block.'
                        : `The owner is still the owner; the answers live in ${crossing.landsIn.length} other people’s blocks.`}
                  </span>
                </li>
              )
            })}

            {sequence.map((crossing) => (
              <li key={`sequence-${crossing.dependencyId}`} data-testid="crossing">
                <Reach capabilityId={crossing.dependencyId} onOpen={open} />
                <Recorded recorded={crossing.recorded} />
                <span className="own__where">
                  {crossing.ownedBy.length === 0
                    ? 'Nobody owns it'
                    : crossing.ownedBy
                        .map((id) => `${initiativeById(id).name} · ${initiativeById(id).owner}`)
                        .join(' · ')}
                </span>
                <span className="own__line">
                  {crossing.waiting.length}{' '}
                  {crossing.waiting.length === 1 ? 'capability cannot be finished' : 'capabilities cannot be finished'}{' '}
                  without it, under{' '}
                  {new Set(crossing.waiting.map((entry) => entry.initiativeId)).size === 1
                    ? 'another initiative'
                    : `${new Set(crossing.waiting.map((entry) => entry.initiativeId)).size} different initiatives`}
                  :{' '}
                  {/*
                    SEPARATE THINGS RATHER THAN ONE JOINED STRING, WHICH IS THE
                    SAME MOVE THE INVESTMENT LIST'S BLOCKERS ALREADY MAKE.

                    This was `${name} (${owner})` joined on a middle dot, and it
                    was defended as prose: a clause at the end of a sentence
                    about what waits on what. The colon is what settles it — a
                    colon introduces an enumeration, and after it each entry is
                    a capability being named with the desk it sits on beside it,
                    not a phrase in a running line. A reader picks along this
                    list; they do not read it.

                    And a capability named as a thing carries its mark, which is
                    the whole rule — see `ui/icons.tsx`. Joined, the mark could
                    not be drawn at all without putting a robot inside a
                    sentence, so the defence of the join was also the reason the
                    kind of each of these went unsaid.
                  */}
                  {crossing.waiting.map((entry, index) => (
                    <span key={entry.capabilityId}>
                      {index > 0 && <span aria-hidden="true"> · </span>}
                      <AgentName capabilityId={entry.capabilityId} />
                      {' ('}
                      {initiativeById(entry.initiativeId).owner}
                      {')'}
                    </span>
                  ))}
                  .
                </span>
              </li>
            ))}
          </ul>

          <p className="own__note">
            Every one of these is only visible if the ecosystem is the structure and the initiative is a label. Draw the
            programme the other way round — an initiative per lane, its work inside it — and none of them can be seen at
            all.
          </p>
        </section>
      </div>
    </section>
  )
}
