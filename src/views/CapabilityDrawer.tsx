import type { CapabilityKind, Lever, Size, TriggerId } from '../model/types'
import {
  capabilities,
  capabilitiesToBuild,
  ownedCapabilities,
  submissionByInitiative,
  unsubmittedCapabilities,
} from '../model/capabilities'
import { WRITE_BACK, ladder, rungByNumber } from '../model/agentLadder'
import { blockById, blocks, builtBlocks } from '../model/blocks'
import { registerById } from '../model/registers'
import { AgentName } from '../ui/icons'
import { initiativeById } from '../model/initiatives'
import { touchpointsFor } from '../model/touchpoints'
import { useEstate } from '../ui/SessionContext'
import { ToBuild } from '../ui/ObjectDrawer'

/**
 * One capability up close, and the one place in the environment where the
 * whole investment argument has to survive being read slowly.
 *
 * **Three things are drawn rather than written, and they are the three a
 * letter cannot carry.** An M against an XL says nothing about where either
 * sits among the other eighteen; a bar against the same scale says it
 * without a sentence. The same for materiality, and the same for the count of
 * places — whose split across blocks and triggers is the difference between
 * "needed twice" and "needed in two different blocks by two different kinds of
 * question", which is a different argument entirely. Everything else is a
 * labelled line, because everything else is a fact rather than a comparison.
 *
 * **The bars carry their own scale.** A bar with no accessible value is a
 * decorative rectangle and worse than the letter it replaced: the reader who
 * cannot see it is left with nothing at all, on the screen making the largest
 * claim. So each one is a meter with a value, a minimum and a maximum, and a
 * name that says what it is being compared against.
 *
 * **The counted bar and the estimated bars are drawn differently on purpose.**
 * The count is solid and filled; the two sizes are dashed and lighter, the same
 * language the "to build" marker uses for something not settled. A reader who
 * takes in nothing but the shapes still knows which number to argue with.
 */

const SIZE_SCALE: Size[] = ['S', 'M', 'L', 'XL']

const KIND_LABELS: Record<CapabilityKind, string> = {
  agent: 'Agent',
  register: 'Register',
  coupling: 'Coupling',
}

const KIND_NOTES: Record<CapabilityKind, string> = {
  agent: 'It reasons over content — the part that needs a model.',
  register: 'It holds structured data. No intelligence at all, and the precondition for intelligence.',
  coupling: 'It connects what already exists. No model gets smarter; nothing gets retyped.',
}

const LEVER_LABELS: Record<Lever, string> = {
  ai: 'AI',
  automation: 'Automation',
  both: 'Both',
}

/** The four ways somebody arrives at a question. Named here because a split by trigger is unreadable as four ids. */
const TRIGGER_LABELS: Record<TriggerId, string> = {
  explore: 'Exploring',
  change: 'Changing something',
  run: 'Running the month',
  prove: 'Proving it',
}

/**
 * A bar with its scale attached.
 *
 * `meter` rather than a div, because that is exactly what this is: a value
 * inside a known range, read out as "3 of a possible 3" rather than as an
 * image somebody has to be told about. The fill is a fraction of the maximum
 * rather than of the range — an S is a quarter of an XL, not nothing at all,
 * and a bar that renders the cheapest thing in the catalogue as an empty
 * track says something the estimate does not.
 */
function Bar({
  testId,
  label,
  value,
  min,
  max,
  variant,
}: {
  testId: string
  label: string
  value: number
  min: number
  max: number
  /** `counted` is solid; `sized` is dashed, like everything else here that is one person's judgement. */
  variant: 'counted' | 'sized' | 'split'
}) {
  const fraction = max === 0 ? 0 : Math.max(0, Math.min(1, value / max))

  return (
    <div
      className={`bar bar--${variant}`}
      data-testid={testId}
      role="meter"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
    >
      <span className="bar__fill" style={{ width: `${Math.round(fraction * 100)}%` }} />
    </div>
  )
}

/*
  A capability's name and the way through to it used to be a `Reach` of this
  file's own. It is `AgentName` now, in `ui/icons.tsx`, because a name that
  reaches the screen carries a robot where the capability is an agent, and that
  mark is not something each screen may draw its own version of.
*/

function findCapability(capabilityId: string) {
  return capabilities.find((candidate) => candidate.id === capabilityId) ?? null
}

/** How many of the nineteen are sized above this one. The comparison the bar draws, in words. */
function biggerThan(size: Size, field: 'build' | 'materiality'): number {
  const rank = SIZE_SCALE.indexOf(size)
  return capabilitiesToBuild().filter((candidate) => SIZE_SCALE.indexOf(candidate[field]) > rank).length
}

export function CapabilityDrawer({
  capabilityId,
  onClose,
  onOpen,
}: {
  capabilityId: string
  onClose: () => void
  onOpen: (capabilityId: string) => void
}) {
  const estate = useEstate()
  /**
   * The same guard the attribute drawer carries, for the same reason: the id
   * originates in a URL, and a URL is typed, truncated, forwarded and edited
   * by hand. `capabilityById` throws, and a stack trace in front of a
   * management team costs more than an honest sentence.
   */
  const capability = findCapability(capabilityId)
  if (capability === null) {
    return (
      <aside className="drawer" aria-label="Unknown capability">
        <header className="drawer__head">
          <div className="drawer__ident">
            <h2 className="drawer__title">Not in the catalogue</h2>
            <p className="drawer__sub">{capabilityId}</p>
          </div>
          <button className="button button--quiet" type="button" onClick={onClose}>
            Close
          </button>
        </header>
        <section className="drawer__section">
          <p className="drawer__answer">
            Nothing to be built carries this id. The list beside this panel holds every capability there is.
          </p>
        </section>
      </aside>
    )
  }

  const summary = estate.investmentFor(capabilityId)
  const wave = estate.waves.find((candidate) => candidate.number === summary.wave)!
  const rung = rungByNumber(capability.rung)
  const topRung = rungByNumber(WRITE_BACK)
  const maxPlaces = Math.max(...capabilitiesToBuild().map((candidate) => estate.investmentFor(candidate.id).places))
  const dependents = capabilities.filter((candidate) => candidate.dependsOn.includes(capabilityId))
  const partOf = capabilities.filter((candidate) => candidate.composedOf.includes(capabilityId))
  const places = touchpointsFor(capabilityId)

  return (
    <aside className="drawer" aria-label={capability.name}>
      <header className="drawer__head">
        <div className="drawer__ident">
          {/*
            The mark on the title, so that a visitor who arrived here from a
            shared link learns what kind of thing they have opened before they
            read its name. Six of the nineteen panels this component draws are
            registers and open with no mark at all, which is the same statement
            made the other way round.
          */}
          <h2 className="drawer__title">
            <AgentName capabilityId={capability.id} />
          </h2>
          <p className="drawer__sub">
            {KIND_LABELS[capability.kind]} · {LEVER_LABELS[capability.lever]}
          </p>
        </div>
        <button className="button button--quiet" type="button" onClick={onClose}>
          Close
        </button>
      </header>

      {/* ------------------------------------------------------- WHAT IT DOES */}
      <section className="drawer__section">
        <h3 className="drawer__question">What it does</h3>

        <p className="drawer__definition" data-testid="purpose">
          {capability.purpose}
        </p>

        {/*
          The kind is not decoration. A room that hears "thirteen AI use
          cases" checks out; a room that hears "five of these are databases
          and two are plumbing" starts asking the right questions.
        */}
        <p className="drawer__meta">
          {KIND_NOTES[capability.kind]}
          {capability.status === 'to-build' && (
            <>
              {' '}
              None of it exists today
              <ToBuild />
            </>
          )}
        </p>

        {capability.humanDecision.length > 0 && (
          <p className="drawer__meta" data-testid="human-decision">
            <span className="prov__label">Where the person decides · </span>
            {capability.humanDecision}
          </p>
        )}
      </section>

      {/* ------------------------------------------------ HOW DEEP IT REACHES */}
      {/*
        The risk axis, and it sits directly under what the capability does
        because it is a statement about that and nothing else — not about what
        it costs, not about when it would be built. A rung number on its own
        reads as a rank, so the verb and the risk sentence travel with it
        every time; there is no version of this section that is just a 3.

        The last line is on every capability rather than only on the ones near
        the top. *Does it change anything by itself?* is asked of whichever one
        happens to be open, and an answer that only appeared on the investment
        list would be missing from every screen somebody actually arrives on.
      */}
      <section className="drawer__section" data-testid="rung">
        <h3 className="drawer__question">How deep into the process it reaches</h3>

        <p className="drawer__answer">
          <strong>
            Rung {rung.rung} of {ladder.length} · {rung.name}
          </strong>{' '}
          — it {rung.what}.
        </p>
        <p className="drawer__meta">{rung.risk}</p>
        <p className="drawer__meta">
          The rung is the deepest thing it does, never the shallowest. The top of the ladder — {topRung.rung} ·{' '}
          {topRung.name} — is empty: <strong>nothing in this design changes a register on its own authority.</strong>{' '}
          This ordering is one person's and is meant to be argued with, in the way the sizes below are.
        </p>
      </section>

      {/* -------------------------------------------------- WHERE IT IS NEEDED */}
      <section className="drawer__section" data-testid="places">
        <h3 className="drawer__question">Where it is needed</h3>

        <p className="drawer__answer">
          {summary.places === 0 ? (
            <>
              Needed in <strong>{summary.places} places</strong>, counted rather than assumed.{' '}
              {builtBlocks().length} of the {blocks.length} blocks have a screen, and nothing on them has said it
              cannot answer without this.{' '}
              {builtBlocks().length < blocks.length
                ? 'So the zero is how far the environment has got, not a verdict on the capability.'
                : 'Every block has a screen now, so the zero is no longer a missing screen — it is that no question this environment asks has turned out to need this one, which is still not a verdict on the capability: the four triggers as journeys are not built, and that is where several of these would earn their place.'}
            </>
          ) : (
            <>
              Needed in{' '}
              <strong>
                {summary.places} {summary.places === 1 ? 'place' : 'places'}
              </strong>
              , counted from what the screens declare they cannot answer on their own.
            </>
          )}
        </p>

        <Bar
          testId="places-bar"
          label={`Needed in ${summary.places} of a possible ${maxPlaces} places, the most any capability is needed in today`}
          value={summary.places}
          min={0}
          max={maxPlaces}
          variant="counted"
        />

        {summary.places > 0 && (
          <>
            <p className="drawer__meta">
              <span className="prov__label">By block</span>
            </p>
            <ul className="split">
              {summary.blocks.map((blockId) => {
                const count = places.filter((touchpoint) => touchpoint.blockId === blockId).length

                return (
                  <li key={blockId}>
                    {/*
                      Name and figure on one line, bar spanning underneath —
                      so the order in the markup is name, figure, bar. Put the
                      bar second and it takes the row to itself, which drops
                      the figure to a third line and leaves a number floating
                      under a bar it no longer looks attached to.
                    */}
                    <span className="split__name">{blockById(blockId).label}</span>
                    <span className="split__count">{count}</span>
                    <Bar
                      testId="block-bar"
                      label={`${blockById(blockId).label}: ${count} of its ${summary.places} places`}
                      value={count}
                      min={0}
                      max={summary.places}
                      variant="split"
                    />
                  </li>
                )
              })}
            </ul>

            <p className="drawer__meta">
              <span className="prov__label">By trigger</span>
            </p>
            <ul className="split">
              {summary.triggers.map((triggerId) => {
                const count = places.filter((touchpoint) => touchpoint.triggerId === triggerId).length

                return (
                  <li key={triggerId}>
                    <span className="split__name">{TRIGGER_LABELS[triggerId]}</span>
                    <span className="split__count">{count}</span>
                    <Bar
                      testId="trigger-bar"
                      label={`${TRIGGER_LABELS[triggerId]}: ${count} of its ${summary.places} places`}
                      value={count}
                      min={0}
                      max={summary.places}
                      variant="split"
                    />
                  </li>
                )
              })}
            </ul>

            <ul className="prov__registers">
              {places.map((touchpoint) => (
                <li key={touchpoint.place}>{touchpoint.need}</li>
              ))}
            </ul>
          </>
        )}

        {/*
          A composition's places are its parts', and they are reported apart
          rather than added. Adding them would make the glue outrank the four
          things it glues, which is exactly how a programme talks itself into
          starting with the most impressive screen.
        */}
        {summary.inheritedPlaces > 0 && (
          <p className="drawer__meta">
            Its parts are needed in {summary.inheritedPlaces} places between them. That is their count, not this one’s —
            adding it here would have the glue outrank what it glues.
          </p>
        )}
      </section>

      {/* ------------------------------------------ WHAT IT COSTS AND RETURNS */}
      <section className="drawer__section" data-testid="estimates">
        <h3 className="drawer__question">What it would cost, and what it would return</h3>

        <p className="drawer__answer">
          {/* The other ones, so eighteen rather than nineteen — this capability is in that list too. */}
          One person’s estimate, sized by eye against the other {capabilitiesToBuild().length - 1}. Nothing above this line
          rests on it, and somebody who disagrees is giving this session exactly what it came for.
        </p>

        <dl className="sized">
          <dt>
            Build <span className="size">{capability.build}</span>
          </dt>
          <dd>
            <Bar
              testId="build-bar"
              label={`Build effort ${capability.build}, on a scale from S to XL; ${biggerThan(
                capability.build,
                'build',
              )} of the ${capabilitiesToBuild().length} are estimated larger`}
              value={SIZE_SCALE.indexOf(capability.build) + 1}
              min={1}
              max={SIZE_SCALE.length}
              variant="sized"
            />
            <span className="sized__note">
              {biggerThan(capability.build, 'build')} of the {capabilitiesToBuild().length} are sized larger
            </span>
          </dd>

          <dt>
            Materiality <span className="size">{capability.materiality}</span>
          </dt>
          <dd>
            <Bar
              testId="materiality-bar"
              label={`Materiality ${capability.materiality}, on a scale from S to XL; ${biggerThan(
                capability.materiality,
                'materiality',
              )} of the ${capabilitiesToBuild().length} are estimated higher`}
              value={SIZE_SCALE.indexOf(capability.materiality) + 1}
              min={1}
              max={SIZE_SCALE.length}
              variant="sized"
            />
            <span className="sized__note">
              {biggerThan(capability.materiality, 'materiality')} of the {capabilitiesToBuild().length} are sized higher
            </span>
          </dd>
        </dl>
      </section>

      {/* --------------------------------------------- WHAT IT READS AND WRITES */}
      <section className="drawer__section">
        <h3 className="drawer__question">What it reads, and what it writes back</h3>

        {/*
          The empty case used to be read as "then it must be a composition",
          which was true of the only entry it ever ran for and is not a fact
          about emptiness. A leaf agent that happens to touch no register would
          have been told it was N agents orchestrated, with N printed as zero.
          The composition is now what the branch asks about, and a leaf with no
          registers gets a sentence that is true of it.
        */}
        {capability.reads.length === 0 && capability.writes.length === 0 ? (
          <p className="drawer__answer">
            {capability.composedOf.length > 0
              ? `It reads and writes nothing of its own. It is ${capability.composedOf.length} agents orchestrated, and each of them reads and writes its own registers — which is why it cannot be cheaper than they are.`
              : 'It reads and writes no register. Nothing it produces is written back anywhere, which is worth knowing before anybody relies on it twice.'}
          </p>
        ) : (
          <>
            <p className="drawer__meta">
              <span className="prov__label">Reads from</span>
            </p>
            <ul className="prov__registers">
              {capability.reads.map((registerId) => {
                const register = registerById(registerId)

                return (
                  <li key={registerId}>
                    {register.name}
                    {register.status === 'to-build' && <ToBuild />}
                  </li>
                )
              })}
            </ul>

            <p className="drawer__meta">
              <span className="prov__label">Writes back to</span>
            </p>
            <ul className="prov__registers">
              {capability.writes.map((registerId) => {
                const register = registerById(registerId)

                return (
                  <li key={registerId}>
                    {register.name}
                    {register.status === 'to-build' && <ToBuild />}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </section>

      {/* ---------------------------------------------------------- WHO OWNS IT */}
      <section className="drawer__section">
        <h3 className="drawer__question">Who owns it</h3>

        <p className="drawer__answer" data-testid="owner">
          {capability.initiativeIds.length === 0 ? (
            <>
              <strong>Nobody has been made responsible for it.</strong> That is a project organisation question rather
              than a technical one, and it is left standing as one.
            </>
          ) : (
            capability.initiativeIds.map((initiativeId) => {
              const initiative = initiativeById(initiativeId)

              return (
                <span key={initiativeId}>
                  <strong>{initiative.owner}</strong> — {initiative.name}
                </span>
              )
            })
          )}
        </p>

        {/*
          WHO FILED IT IS A DIFFERENT QUESTION FROM WHO OWNS IT, AND KEEPING
          THEM APART IS THE WHOLE OF WHY THIS LINE IS HERE.

          Every one of these was selected and approved in August. Seven of the
          thirteen have since been put into the bank's own register of use
          cases and six have not, so a programme reading its register sees
          half of what a programme reading the minutes sees.

          THE UNFILED CASE SAYS WHERE THE SIX FALL, NOT WHOSE DESK IT IS ON.

          It used to name a person, on the argument that an absence drawn as a
          blank asks nothing of anybody. That was true while nine were unfiled
          and some of the nine named somebody the owner line above did not. On
          the corrected figures all six name the initiative's own owner, which
          is printed directly above this line — so the name would be the same
          sentence twice, and a reader who notices the repetition stops reading
          the second one.

          What is not a repetition is the shape. The six are not scattered:
          they are the whole of two owners' work and none at all of a third's,
          and that is the only thing about an unfiled use case a reader cannot
          already see on this panel. Counted per initiative rather than
          written, so the day one of the six is filed the sentence moves by
          itself.
        */}
        {capability.initiativeIds.length > 0 && (
          <p className="drawer__meta" data-testid="submitted-by">
            {capability.submittedBy === '' ? (
              <>
                <span className="prov__label">Not submitted · </span>
                Approved in August and put into the bank’s register of use cases by nobody since.{' '}
                {unsubmittedCapabilities().length} of the {ownedCapabilities().length} are in that position, and they
                do not fall evenly:{' '}
                {submissionByInitiative()
                  .filter((entry) => entry.unfiled > 0)
                  .map((entry) => `${entry.unfiled} of ${entry.carried} under ${initiativeById(entry.initiativeId).owner}`)
                  .join(' · ')}
                {submissionByInitiative().some((entry) => entry.unfiled === 0) && (
                  <>
                    {' '}
                    — while every one of the{' '}
                    {submissionByInitiative()
                      .filter((entry) => entry.unfiled === 0)
                      .map((entry) => `${entry.carried} under ${initiativeById(entry.initiativeId).owner}`)
                      .join(' · ')}{' '}
                    has been filed
                  </>
                )}
                .
              </>
            ) : (
              <>
                <span className="prov__label">Submitted by · </span>
                <strong>{capability.submittedBy}</strong>. One of the{' '}
                {ownedCapabilities().length - unsubmittedCapabilities().length} that has actually been put into the
                bank’s register of use cases.
              </>
            )}
          </p>
        )}
      </section>

      {/* -------------------------------------------------- WHAT IT RESTS ON */}
      <section className="drawer__section">
        <h3 className="drawer__question">What has to come first</h3>

        {capability.composedOf.length > 0 && (
          <div className="callout" data-testid="composed-of">
            <p className="callout__lead">
              It is {capability.composedOf.length} agents orchestrated, and it cannot exist before they do.
            </p>
            <ul className="callout__list">
              {capability.composedOf.map((partId) => {
                const part = findCapability(partId)!

                return (
                  <li key={partId}>
                    <AgentName capabilityId={partId} onOpenCapability={onOpen} />
                    {part.status === 'to-build' && <ToBuild />}
                    <span className="table__sub">wave {estate.investmentFor(partId).wave}</span>
                  </li>
                )
              })}
            </ul>
            <p className="callout__note">
              A composition is nothing but its parts, so starting this one means starting those{' '}
              {capability.composedOf.length} — which is the four-things-half-built trap rather than a plan. A dependency
              you can begin alongside; a part you cannot.
            </p>
          </div>
        )}

        {capability.dependsOn.length === 0 ? (
          <p className="drawer__answer">
            {capability.composedOf.length > 0
              ? 'Nothing beyond its own parts.'
              : 'Nothing. It rests on no other capability, which is why it can be started before the ones that do.'}
          </p>
        ) : (
          <ul className="prov__registers">
            {capability.dependsOn.map((dependencyId) => {
              const dependency = findCapability(dependencyId)!
              const inTheWay = summary.blockedBy.includes(dependencyId)

              return (
                <li key={dependencyId}>
                  <AgentName capabilityId={dependencyId} onOpenCapability={onOpen} />
                  {dependency.status === 'to-build' && <ToBuild />}
                  <span className="table__sub">
                    {inTheWay
                      ? `still in the way — wave ${estate.investmentFor(dependencyId).wave}, not ahead of this one`
                      : `wave ${estate.investmentFor(dependencyId).wave}, scheduled ahead of it`}
                  </span>
                </li>
              )
            })}
          </ul>
        )}

        {/*
          WHAT THE SELECTION LEFT OUT FROM UNDER IT.

          Two of the thirteen depend on something the owners did not select,
          and neither absence may be smoothed over into a risk on a slide. It
          is drawn here, in the section a reader comes to asking what has to
          come first, rather than in a warnings strip somewhere else: the
          question is the same question, and the answer is that one of the
          things that has to come first is not going to.

          It cannot use `Reach` and that is the point. Every other entry in
          this section is a button through to a panel; this one is a name and a
          consequence, because there is no panel to go to. A dead link here
          would be the environment offering a way through to something nobody
          is building.
        */}
        {capability.unbuiltDependencies.length > 0 && (
          <div className="callout" data-testid="unbuilt-dependencies">
            <p className="callout__lead">
              {capability.unbuiltDependencies.length === 1
                ? 'One thing it rests on is not being built.'
                : `${capability.unbuiltDependencies.length} things it rests on are not being built.`}{' '}
              Not late, and not somebody else’s to hurry — off the list the owners selected, so nothing above is
              waiting for it.
            </p>
            <ul className="callout__list">
              {capability.unbuiltDependencies.map((missing) => (
                <li key={missing.name}>
                  <strong>{missing.name}</strong>
                  <span className="table__sub">not selected</span>
                  <span className="callout__cost">{missing.costs}</span>
                </li>
              ))}
            </ul>
            <p className="callout__note">
              This is what the selection cost, stated where the capability that pays it is read. It is not an argument
              for putting the missing thing back — that is the room’s decision — and it is not a reason to take this
              one off the list either. It is the difference between what the sentence at the top of this panel promises
              and what would actually arrive.
            </p>
          </div>
        )}

        {partOf.length > 0 && (
          <p className="drawer__meta">
            It is one of the parts of{' '}
            {partOf.map((parent) => (
              <AgentName key={parent.id} capabilityId={parent.id} onOpenCapability={onOpen} />
            ))}
            , whose own count of places is none: this one’s places belong here.
          </p>
        )}

        {dependents.length > 0 && (
          <>
            <p className="drawer__meta">
              <span className="prov__label">
                {dependents.length} {dependents.length === 1 ? 'capability waits' : 'capabilities wait'} on it
              </span>
            </p>
            <ul className="prov__registers">
              {dependents.map((dependent) => (
                <li key={dependent.id}>
                  <AgentName capabilityId={dependent.id} onOpenCapability={onOpen} />
                  <span className="table__sub">wave {estate.investmentFor(dependent.id).wave}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* ----------------------------------------------------------- THE WAVE */}
      <section className="drawer__section">
        <h3 className="drawer__question">When it would be built</h3>

        <p className="drawer__answer">
          <strong>
            Wave {wave.number} · {wave.name}
          </strong>
        </p>
        <p className="drawer__meta">{wave.why}</p>
        <p className="drawer__meta">
          The waves are authored rather than counted — registers before the agents that read them, questions that stop
          work before questions that do work, broad and cheap before deep and expensive, compositions last.
        </p>
      </section>
    </aside>
  )
}
