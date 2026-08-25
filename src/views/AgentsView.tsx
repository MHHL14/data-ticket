import { agents, agentsUnder, whatYouDoWith } from '../model/agents'
import { actionsRunning, soloActionsFor } from '../model/actions'
import { blocks } from '../model/blocks'
import { entranceById } from '../model/destinations'
import type { ViewState } from '../routes'
import { AgentName } from '../ui/icons'

/**
 * THE SECOND OF THE TWO WAYS IN: THE TWELVE, ONE AT A TIME.
 *
 * The other door offers eight chains. This one offers the agents themselves,
 * for somebody who already knows which piece of the work they want doing and
 * does not need a situation wrapped around it.
 *
 * **THE FOUR BLOCKS OF THE ESTATE ARE THESE HEADINGS, AND THAT IS WHERE THEY
 * WENT.**
 *
 * Requirements & Definitions · Sourcing · Integration & Products · Quality,
 * Controls & Lineage were the navigation until now — a visitor picked a part
 * of the estate and then worked out what they were meant to do in it. They are
 * headings here instead, which keeps the structure of the estate visible
 * without making it a second route to the same twelve agents. The block screens
 * themselves are untouched and keep every address they had.
 *
 * The heading a given agent sits under is declared rather than derived, and
 * `model/agents.ts` sets out at length why: where a capability is *needed* is
 * counted from the touchpoints, and it is a different question from where a
 * person goes looking for it.
 *
 * **A ROW IS THREE THINGS, AND THE SECOND OF THEM IS THE SCREEN.**
 *
 * The robot, the name, and one imperative line saying what a person does with
 * it. The line is not the catalogue's `purpose`: that says what a capability
 * *is*, at length, for a room deciding whether to fund it, and a reader
 * scanning twelve rows is not asking what each thing is — they are asking
 * which one does the thing they came to do. So the second column is in the
 * owners' own words and starts with a verb, and a row is one line high because
 * twelve rows of two lines is a screen you scroll rather than a list you scan.
 *
 * **WHAT A ROW OPENS, AND THE THREE HONEST ANSWERS TO THAT.**
 *
 * A row should open an action in which this agent is the whole of the work.
 * Offering an action that runs four agents from a row naming one would set
 * three of them going that nobody asked for, so the destination is a *solo*
 * action or it is nothing — see `soloActionsFor` for the argument in full.
 *
 * Asked of the fifteen declared actions, that question has three answers, and
 * this screen draws all three rather than flattening them into two:
 *
 * - **One solo action.** Three agents have exactly one, and the row carries it,
 *   under the name of the work rather than under the word *open*.
 * - **More than one.** The lineage agent has two, and the row offers both. A
 *   destination chosen by whichever action was declared first would be a
 *   destination chosen by nobody, which is the tie-break `model/agents.ts`
 *   already refuses to make about a heading.
 * - **None.** Seven agents are only ever run with others beside them, and one —
 *   the sourcing impact agent, whose blast radius waits on lineage work nobody
 *   selected — is in no declared action at all. Those rows say so in their own
 *   third column. A row that looked pressable and did nothing would break the
 *   one rule this environment cannot break, and drawing an action to fill the
 *   gap would be worse: it would be the environment claiming a capability it
 *   has not been given.
 */
export function AgentsView({
  view,
  onChange,
}: {
  view: ViewState
  onChange: (next: ViewState) => void
}) {
  const entrance = entranceById('agents')
  const openable = agents().filter((agent) => soloActionsFor(agent.id).length > 0)

  return (
    <section className="list">
      <header className="list__head">
        <h1 className="list__title">{entrance.label}</h1>
        <hr className="list__rule" />
        {/*
          ONE LINE, THE SAME DISCIPLINE AS THE OTHER ENTRANCE.

          Two paragraphs stood here too: one contrasting this door with the
          situations and naming what the list is grouped by, one explaining
          over three clauses why a row is not a button yet. The four block
          headings below say what the grouping is by being there, and a reader
          who never read either sentence used this screen exactly as well.

          It used to end "each one run on its own", which was the contrast with
          the other door and has stopped being true of the estate: most of the
          twelve are only ever run with others beside them, and a caption
          claiming otherwise would be contradicted by eight rows underneath it.
          The contrast survives in what the door offers rather than in what it
          promises.

          The figure stays counted rather than typed, for the reason the nav
          counts it: the day a thirteenth agent is filed, a literal here goes
          on saying twelve.
        */}
        <p className="list__caption">{agents().length} agents. One at a time, rather than a chain of them.</p>
        {/*
          And the one thing that cannot be cut, now that some of them open. The
          figure is counted off the declarations, so it cannot come to disagree
          with the rows below it; every row says for itself what it does, which
          is why this is a count and not a list of exceptions.
        */}
        <p className="list__note" data-testid="how-many-open">
          {openable.length} of the {agents().length} open an action of their own.
        </p>
      </header>

      {blocks.map((block) => (
        <section className="agents__group" key={block.id} data-testid={`block-${block.id}`}>
          {/*
            The heading and nothing under it. The block's own subtitle stood
            here — *what we need, and what it means* — and it was the screen
            explaining its heading rather than being the screen: these four
            names are the bank's own vocabulary and land without help, and four
            subtitles cost four lines on a list whose whole argument is that it
            fits in one view. The subtitle stays on the home tiles, where a
            block is being introduced rather than used as a shelf label.
          */}
          <h2 className="agents__group-title">{block.label}</h2>

          <ul className="agents__list">
            {agentsUnder(block.id).map((agent) => {
              const solo = soloActionsFor(agent.id)

              return (
                <li className="agents__row" key={agent.id} data-testid="agent">
                  <AgentName capabilityId={agent.id} className="agents__name" />
                  <p className="agents__does">{whatYouDoWith(agent.id)}</p>

                  <p className="agents__opens">
                    {solo.length > 0 ? (
                      solo.map((action) => (
                        <button
                          className="agents__open"
                          type="button"
                          key={action.id}
                          /*
                            The same move the block screens make onto an action,
                            and the same clearing-out: a selection, a path or a
                            flow carried across from wherever the visitor was
                            would leave the address claiming something the
                            action has never heard of.
                          */
                          onClick={() =>
                            onChange({
                              ...view,
                              destination: action.block,
                              do: action.trigger,
                              selected: null,
                              path: undefined,
                              demand: undefined,
                              flow: undefined,
                              step: undefined,
                              askedPeriod: undefined,
                            })
                          }
                        >
                          {action.button}
                        </button>
                      ))
                    ) : (
                      /*
                        The two ways a row can go nowhere, and they are said
                        differently because they are different facts. One agent
                        is in no declared action at all; the other seven are in
                        actions that always run somebody else beside them.
                      */
                      <span className="agents__nowhere" data-testid={`nowhere-${agent.id}`}>
                        {actionsRunning(agent.id).length > 0 ? 'only alongside other agents' : 'no action runs it'}
                      </span>
                    )}
                  </p>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </section>
  )
}
