import { CURRENT_PERIOD } from '../model/periods'
import type { CapabilityKind, Lever } from '../model/types'
import type { ViewState } from '../routes'
import { capabilitiesOnUnbuiltGround, capabilityById } from '../model/capabilities'
import { AgentName } from '../ui/icons'
import { initiativeById } from '../model/initiatives'
import { touchpoints } from '../model/touchpoints'
import { blocks, builtBlocks } from '../model/blocks'
import { ObjectList } from '../ui/ObjectList'
import type { RungGroup, Wave } from '../derive/investment'
import { useEstate } from '../ui/SessionContext'

/**
 * The investment agenda: everything that would have to be built, in the order
 * the counting puts it.
 *
 * **Two kinds of number share this table and the screen must never let them
 * look alike.** The count of places is a fact about this model — the sum of
 * sentences each screen wrote about what it cannot answer on its own — and it
 * is the one part of an investment case nobody in the room can argue away,
 * because they clicked those places themselves on the way in. Build and
 * materiality are one person's t-shirt sizes. Presenting both in the same
 * visual register would destroy the distinction, and with it the reason the
 * ranking is worth trusting: so the count is set as a figure with a bar's
 * weight behind it, and the two sizes sit together in a tinted column marked
 * as sized by eye. An owner who disagrees with a size is giving you exactly
 * what the session came for. An owner who disagrees with the count is
 * disagreeing with a screen they used.
 *
 * **The order is the count alone, not the wave.** They answer different
 * questions and a management team asks them in sequence — *what matters most*
 * first, *what can be started* second — so the ranking is the sort and the
 * wave is a column. Sorting by wave would put the two cheapest foundations at
 * the top of a list that is supposed to say what the largest need is, and the
 * screen would be answering the second question before the first had been
 * asked. The line under the caption answers the second question in one
 * sentence, counted, and the wave column carries it row by row.
 *
 * **The count accounts for itself in its own caption.** It used to have to
 * apologise: most of the catalogue counted zero places, because most of the
 * blocks had no screen. Both halves have since moved twice over — every block
 * has a screen, and the catalogue went from thirty entries to twenty and then
 * to the thirteen use cases and six preconditions the owners actually selected
 * — and the caption moved with them each time without anybody editing a
 * number, because every figure in it is counted. Nothing here rounds
 * anything up, and a capability needed nowhere still gets its row and still
 * says zero, because hiding it would make the list look fuller and mean less.
 */

const KIND_LABELS: Record<CapabilityKind, string> = {
  agent: 'Agent',
  register: 'Register',
  coupling: 'Coupling',
}

/**
 * The lever, spelled the way a person says it. It runs alongside the kind and
 * mostly agrees with it; where the two diverge, that divergence is the
 * information — an "agent" on automation needs no model at all.
 */
const LEVER_LABELS: Record<Lever, string> = {
  ai: 'AI',
  automation: 'Automation',
  both: 'Both',
}

function waveName(waves: readonly Wave[], number: number): string {
  return waves.find((wave) => wave.number === number)!.name
}

/**
 * THE SAME ROWS, READ ALONG RISK INSTEAD OF ALONG NEED.
 *
 * The table above answers *what matters most*, counted. A management team asks
 * that first and then asks how deep any of it reaches, which is what it means
 * when it asks about risk — and asking it here rather than on a slide beside
 * this screen is the point: the two answers have to be readable against each
 * other, by the same person, without changing what they are looking at.
 *
 * **Under the table, not above it.** This screen's header has already been
 * paid for once: two four-line paragraphs put the first row below the fold of
 * a 1440×860 laptop, an essay about a ranking instead of the ranking. A second
 * reading of the same rows belongs under the rows it is a second reading of.
 *
 * **Every figure here is counted, and the claim is left to them.** The
 * argument the ladder exists to make — that more of what this environment
 * needs sits on the rung that changes nothing than on any other, and that rung
 * is the cheapest and the safest — is not written anywhere on this screen. It
 * is the places column, added up per rung. A sentence saying it would be one
 * person's claim; the figures are the model's, and a reader who disagrees can
 * disagree with something. It is also a claim that has already moved once
 * without anybody editing it, when two capabilities that only compared were
 * folded into two that draft.
 *
 * **The empty rung is the whole reason this is here.** *Does any of it change
 * anything by itself?* is the first question a sceptical room asks. Rung 6
 * renders like the other five, with its risk sentence, and says in words that
 * nothing reaches it — because an empty row that had been dropped for
 * tidiness would leave the question unanswered and look like an oversight.
 */
function Ladder({
  groups,
  selected,
  onSelect,
}: {
  groups: RungGroup[]
  selected: string | null
  onSelect: (capabilityId: string) => void
}) {
  return (
    <section className="ladder" data-testid="ladder" aria-labelledby="ladder-title">
      <h2 className="ladder__title" id="ladder-title">
        How deep each one reaches
      </h2>
      <p className="ladder__lead">
        The table ranks on how many places need something. This orders the same {groups.reduce((total, group) => total + group.capabilities.length, 0)}{' '}
        on a different axis — how far into the process the capability goes — because that, rather than cost, is what a
        risk conversation is about. It is one ordering, offered to be argued with: an owner who puts their own
        capability a rung lower is giving this session exactly what the sizes are here to produce.
      </p>

      <ol className="ladder__rungs">
        {groups.map((group) => (
          <li
            className={group.capabilities.length === 0 ? 'ladder__rung ladder__rung--empty' : 'ladder__rung'}
            key={group.ladder.rung}
            data-testid="ladder-rung"
            data-rung={group.ladder.rung}
          >
            <div className="ladder__head" data-testid={`rung-${group.ladder.rung}`}>
              <p className="ladder__name">
                <span className="ladder__number">{group.ladder.rung}</span>
                <strong>{group.ladder.name}</strong>
                <span className="ladder__what"> — {group.ladder.what}</span>
              </p>

              {/*
                The counted half. Capabilities and places both, because they
                are different claims: one rung can hold three capabilities that
                nothing has declared, and another two that fifteen places lean
                on. The places figure is the one the argument rests on.
              */}
              <p className="ladder__count">
                <strong className="count" data-testid="rung-places">
                  {group.places}
                </strong>
                <span className="table__sub">
                  {group.capabilities.length === 0
                    ? 'no capability reaches this far'
                    : `${group.places === 1 ? 'place needs' : 'places need'} one of these ${group.capabilities.length}`}
                </span>
              </p>

              <p className="ladder__risk">{group.ladder.risk}</p>

              {group.capabilities.length === 0 ? (
                <p className="ladder__none">
                  <strong>Nothing in this design reaches this rung.</strong> Every capability in the catalogue stops at
                  a person, and each one names in its own panel who that person is and what they are deciding. There is
                  no row here waiting to be filled in.
                </p>
              ) : (
                <ul className="ladder__list">
                  {group.capabilities.map((summary) => {
                    const capability = capabilityById(summary.capabilityId)

                    return (
                      <li key={summary.capabilityId}>
                        <button
                          className={selected === summary.capabilityId ? 'named--link ladder__on' : 'named--link'}
                          type="button"
                          data-testid="ladder-capability"
                          aria-label={`${capability.name} — rung ${group.ladder.rung}, ${group.ladder.name.toLowerCase()}, needed in ${summary.places} ${
                            summary.places === 1 ? 'place' : 'places'
                          }`}
                          onClick={() => onSelect(summary.capabilityId)}
                        >
                          {/* The whole row is this screen's own control, so the ⓘ has nowhere to go inside it — see `bare`. */}
                          <AgentName capabilityId={summary.capabilityId} bare />
                        </button>
                        <span className="table__sub">{summary.places}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function ToBeBuiltView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const estate = useEstate()
  const rows = estate.rankedToBuild()

  /**
   * Everything the caption says about its own state, counted here rather than
   * written down. A sentence admitting the number is young is only worth
   * anything if it cannot quietly stop being true.
   */
  const declaredPlaces = touchpoints.length
  const built = builtBlocks().length
  const countedNowhere = rows.filter((summary) => summary.places === 0).length
  const startable = estate.unblocked()
  const startableNow = startable.filter((summary) => summary.wave === 1).length
  /* What the August selection left standing on nothing. Counted, never two. */
  const onUnbuiltGround = capabilitiesOnUnbuiltGround()

  return (
    <ObjectList
      title="To be built"
      /*
        TWO SENTENCES, AND THEN THE TABLE — the rule the requirements screen
        learned the hard way, and this one very nearly repeated. Both
        paragraphs below started at four lines each, and on a 1440×860 laptop
        the header alone reached the middle of the viewport before a single
        row was visible: an essay about a ranking rather than the ranking.
        Nothing was dropped, everything was said shorter.
      */
      captions={[
        {
          /*
            The first separates the counted from the estimated, because every
            number below belongs to one of those two categories and a reader
            who has not been told which is which argues with the wrong one —
            or, worse, with none of them.
          */
          id: 'caption-counted',
          body: (
            <>
              <strong data-testid="to-build-total">{rows.length} capabilities</strong> have to be built. The ranking is{' '}
              <strong>counted</strong> — <em>needed in</em> adds up the places where a screen has said, in its own
              words, that it cannot answer something without it — while{' '}
              <strong>build and materiality are one person’s estimate</strong>, sized by eye. Argue with the sizes; the
              count is not up for argument, because the places were clicked on the way in.
            </>
          ),
        },
        {
          /*
            The honest problem, stated by the screen rather than discovered by
            a reader who counts the zeroes. Not every block has a screen yet, so
            much of this catalogue is needed in no place the environment has
            actually built. Both figures are counted rather than written down —
            the sentence says "two of four" or "three of four" because the
            blocks say so, not because anybody edited it when a block landed.
            A caption that admits the number is young is worth more than a
            number that pretends.
          */
          id: 'caption-early',
          body: (
            <>
              <strong>The count is what the screens have said about themselves, and nothing else.</strong>{' '}
              {declaredPlaces} places have declared across the {built} of {blocks.length} blocks with a screen, so{' '}
              {countedNowhere} of the {rows.length} {countedNowhere === 1 ? 'stands' : 'stand'} at zero.{' '}
              {built < blocks.length
                ? 'That is a screen not built yet rather than a capability nobody needs.'
                : 'Every block has a screen now, so a zero is no longer a missing screen — it is a capability no place in this environment has yet turned out to need, which is a fact about the environment rather than a verdict on the capability.'}
            </>
          ),
        },
      ]}
      /*
        The second question, answered in one line so it does not have to
        become a second sort order. What matters most is the table; what can
        be started is the wave column, and this says how much of the list it
        lets through today.
      */
      note={
        <>
          Ranked on the count. What can be <em>started</em> is the other question, and the wave column answers it:{' '}
          {startable.length} of the {rows.length} have nothing in their way once their wave comes, and the{' '}
          {startableNow} in wave 1 rest on nothing at all.{' '}
          {/*
            The other thing the blocked-by column says, said once at the top so
            that a reader who never scrolls to those two rows still meets it.
            Counted from the catalogue rather than written down: the day
            somebody puts one of the missing two back on the list, this
            sentence has to stop saying two.
          */}
          {onUnbuiltGround.length > 0 && (
            <>
              {onUnbuiltGround.length === 1
                ? `One of the ${rows.length} rests`
                : `${onUnbuiltGround.length} of the ${rows.length} rest`}{' '}
              on something the owners did not select —{' '}
              {onUnbuiltGround
                .map(
                  (capability) =>
                    `${capability.name} on ${capability.unbuiltDependencies.map((missing) => missing.name).join(' and ')}`,
                )
                .join(' · ')}
              . That is not a wave away. Nobody is building{' '}
              {onUnbuiltGround.length === 1 ? 'it' : 'either of them'}, and each row says what its absence costs.
            </>
          )}
        </>
      }
      after={
        <Ladder
          groups={estate.byRung()}
          selected={view.selected}
          onSelect={(capabilityId) => onChange({ ...view, selected: capabilityId })}
        />
      }
      tableLabel="Capabilities still to be built"
      /*
        A floor under the table rather than a table that squeezes. Eight
        columns in the 890px the list keeps when a drawer is open compressed
        the owner cell to about ninety pixels, and an initiative name wrapped
        over six lines — rows four inches tall, in a list whose whole job is to
        be scanned. Below the floor the list scrolls sideways inside its own
        column, which is exactly what minmax(0, 1fr) on the workspace grid was
        put there to allow: the body never scrolls, and the pinned top bar
        stays where it is.
      */
      wide
      columns={[
        { key: 'capability', header: 'Capability' },
        /*
          Kind and lever share a column because they are one reading: what
          gets built, and where the value comes from. They were two, and with
          the drawer open the ninth column pushed "blocked by" off the edge of
          a 1440 laptop — the one column a management team is looking for when
          it asks what can start. Where the two disagree the divergence is
          still visible, one under the other.
        */
        { key: 'kind', header: 'Kind' },
        {
          key: 'places',
          className: 'table__num',
          header: (
            <>
              Needed in
              <span className="table__hint">counted from the screens</span>
            </>
          ),
        },
        {
          key: 'build',
          className: 'table__est',
          header: (
            <>
              Build
              <span className="table__hint">sized by eye</span>
            </>
          ),
        },
        {
          key: 'materiality',
          className: 'table__est table__est--last',
          header: (
            <>
              Materiality
              <span className="table__hint">sized by eye</span>
            </>
          ),
        },
        { key: 'owner', header: 'Owner' },
        { key: 'wave', header: 'Wave' },
        { key: 'blocked-by', header: 'Blocked by' },
      ]}
      rows={rows}
      rowKey={(summary) => summary.capabilityId}
      period={CURRENT_PERIOD}
      selected={view.selected}
      onSelect={(summary) => onChange({ ...view, selected: summary.capabilityId })}
      renderRow={(summary) => {
        const capability = capabilityById(summary.capabilityId)

        return (
          <>
            <td>
              {/*
                The count travels in the button's own name. A visitor reading
                this row with their eyes has the figure two cells to the
                right; a visitor hearing it has nothing at all unless the
                control says what it is ranked on, and the ranking is the
                whole argument of the screen.
              */}
              <button
                className="table__name"
                type="button"
                aria-label={
                  summary.places === 0
                    ? `${capability.name} — needed in 0 places so far`
                    : `${capability.name} — needed in ${summary.places} ${
                        summary.places === 1 ? 'place' : 'places'
                      }, across ${summary.blocks.length} ${summary.blocks.length === 1 ? 'block' : 'blocks'}`
                }
                onClick={() => onChange({ ...view, selected: summary.capabilityId })}
              >
                {/* The whole row is this screen's own control, so the ⓘ has nowhere to go inside it — see `bare`. */}
                <AgentName capabilityId={summary.capabilityId} bare />
              </button>
            </td>
            <td>
              <span>{KIND_LABELS[capability.kind]}</span>
              <span className="table__sub">{LEVER_LABELS[capability.lever]}</span>
            </td>
            {/*
              The counted column. A figure with weight, and the block spread
              underneath it — one place in two blocks and one place in one are
              different claims, and the tie-break in the ranking already knows
              that.
            */}
            <td className="table__num">
              {/*
                A zero keeps the figure and loses the weight. Set in the same
                dark bold as a 7 it pulls the eye down the list to the rows
                that matter least, and when most of the catalogue counted zero
                — which it did, for as long as most blocks had no screen —
                those would drown the handful that carry the ranking. Muting it
                away altogether would hide the honest half of the screen.
                Quiet, and still a number.
              */}
              <strong className={summary.places === 0 ? 'count count--none' : 'count'} data-testid="places">
                {summary.places}
              </strong>
              {summary.places === 0 ? (
                <span className="table__sub">no screen declares it yet</span>
              ) : (
                <span className="table__sub">
                  across {summary.blocks.length} {summary.blocks.length === 1 ? 'block' : 'blocks'}
                </span>
              )}
            </td>
            <td className="table__est">
              <span className="size">{capability.build}</span>
            </td>
            <td className="table__est table__est--last">
              <span className="size">{capability.materiality}</span>
            </td>
            <td>
              {/*
                The shared preconditions carry this, and it is a question for
                the room rather than a fault: dressing it as an alarm answers
                it for them. Same quiet treatment as a zero that is an
                answer, never a status tag.
              */}
              {summary.owners.length === 0 ? (
                <>
                  <span className="table__none">No owner</span>
                  <span className="table__sub">no initiative carries it</span>
                </>
              ) : (
                <>
                  {summary.owners.join(' · ')}
                  <span className="table__sub">
                    {capability.initiativeIds.map((id) => initiativeById(id).name).join(' · ')}
                  </span>
                </>
              )}
            </td>
            <td>
              {summary.wave}
              <span className="table__sub">{waveName(estate.waves, summary.wave)}</span>
            </td>
            {/*
              TWO KINDS OF THING STAND IN THE WAY AND THE COLUMN MUST NOT LET
              THEM LOOK ALIKE.

              A capability scheduled in the same wave is in the way for a few
              months; a capability the owners did not select is in the way
              permanently, and there is nobody to ask about it. Printed as one
              list they read as the same sentence, and the second one would be
              taken for a scheduling matter — which is exactly how the two
              things this selection cost would stop being mentioned. So the
              unbuilt one carries its own words and is never a link, because
              there is no panel to link to.
            */}
            <td>
              {summary.blockedBy.length === 0 && capability.unbuiltDependencies.length === 0 ? (
                <span className="table__none">Nothing ahead of it</span>
              ) : (
                <>
                  {/*
                    EACH NAME ON ITS OWN RATHER THAN JOINED INTO ONE STRING.

                    This was `.join(' · ')`, which is a single run of text that
                    happens to contain names — and a run of text carries no
                    mark, by the rule in `ui/icons.tsx`. That was tolerable
                    while a name was only a name; it is not now, because with
                    one blocker the joined string *is* a name and with two it
                    is not, so the same list would have been marked or unmarked
                    depending on how many things were in it. Separated, each is
                    a thing standing on the screen and says what kind of thing
                    it is.
                  */}
                  {summary.blockedBy.length > 0 && (
                    <span className="blocked" data-testid="blocked">
                      {summary.blockedBy.map((id, index) => (
                        <span key={id}>
                          {index > 0 && <span aria-hidden="true"> · </span>}
                          <AgentName capabilityId={id} />
                        </span>
                      ))}
                    </span>
                  )}
                  {capability.unbuiltDependencies.length > 0 && (
                    <>
                      {/*
                        And these stay a joined run, because they are not
                        capabilities at all: an unbuilt dependency is something
                        the owners took *off* the list, so it has no id, no
                        panel and nothing to mark. See `UnbuiltDependency`.
                      */}
                      <span className="blocked blocked--unbuilt" data-testid="unbuilt">
                        {capability.unbuiltDependencies.map((missing) => missing.name).join(' · ')}
                      </span>
                      <span className="table__sub">not selected — nobody is building it</span>
                    </>
                  )}
                </>
              )}
            </td>
          </>
        )
      }}
    />
  )
}
