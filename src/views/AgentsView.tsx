import { agents, agentsUnder, onlyInAChain, whatYouDoWith } from '../model/agents'
import { soloActionsFor } from '../model/actions'
import { opensARunOfItsOwn, soloRunFor } from '../solo'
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
 * **WHAT A ROW OPENS, AND THE TWO DOORS THAT ARE THE SAME DOOR.**
 *
 * A row opens work in which this agent is the whole of the work. Offering an
 * action that runs four agents from a row naming one would set three of them
 * going that nobody asked for, so what a row opens runs exactly one agent or it
 * opens nothing.
 *
 * That work is declared in one of two places and a visitor cannot tell which,
 * which is the point. Four of the twelve are already the whole of one of the
 * fifteen actions — the lineage agent twice over — and those rows offer the
 * action, at the address the block that owns it answers on. The rest have a run
 * declared for them in `solo/`, and those rows open it here, at this entrance,
 * under the agent's own id. Both are drawn by the same shell and neither knows
 * about the other; `opensARunOfItsOwn` is the one place the two are counted as
 * one thing, so the figure in the note and the doors on the rows cannot come to
 * disagree.
 *
 * **And one row opens nothing, which is the finding this screen exists to
 * make.** The sourcing impact agent asks which downstream products depend on a
 * source, and the forward walk that would answer it was put in front of the
 * owners and not selected. It says so in its own words rather than being drawn
 * as a control that does nothing — and rather than being pointed at a run
 * written to fill the gap, which would be the environment claiming a capability
 * it has not been given. `onlyInAChain` in `model/agents.ts` carries the
 * argument in full.
 */
export function AgentsView({
  view,
  onChange,
}: {
  view: ViewState
  onChange: (next: ViewState) => void
}) {
  const entrance = entranceById('agents')
  const openable = agents().filter((agent) => opensARunOfItsOwn(agent.id))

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

          It used to end "each one run on its own". That was written when eight
          of the twelve had no run of their own and would have been contradicted
          by eight rows underneath it; eleven of them open one now, and the
          sentence still does not come back — the contrast with the other door
          belongs in what this one offers rather than in what it promises, and
          the note below counts it instead.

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
          {openable.length} of the {agents().length} open a run of their own.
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
              /*
                THE TWO KINDS OF DOOR, AND THE ONE ROW THAT HAS NEITHER.

                An action of the fifteen in which this agent is the whole of the
                work, a run declared for this agent alone, or the reason there
                is none. They are read separately because they are three
                different facts about the estate, and joined only in the count
                above, where what a reader wants is one figure.
              */
              const solo = soloActionsFor(agent.id)
              const own = soloRunFor(agent.id)
              const why = onlyInAChain(agent.id)

              return (
                <li className="agents__row" key={agent.id} data-testid="agent">
                  <AgentName capabilityId={agent.id} className="agents__name" />
                  <p className="agents__does">{whatYouDoWith(agent.id)}</p>

                  <p className="agents__opens">
                    {solo.map((action) => (
                      <button
                        className="agents__open"
                        type="button"
                        key={action.id}
                        /*
                          The same move the block screens make onto an action,
                          and the same clearing-out: a selection, a path or a
                          flow carried across from wherever the visitor was
                          would leave the address claiming something the action
                          has never heard of.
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
                    ))}

                    {own !== null && (
                      <button
                        className="agents__open"
                        type="button"
                        /*
                          It stays at this entrance and names the agent, which is
                          the address a run of its own has: `#/agents?sel=` and
                          the capability's own id. The same clearing-out as
                          above, and `do` with it — a trigger carried across from
                          a block would leave the address naming an action
                          inside an entrance that has none.
                        */
                        onClick={() =>
                          onChange({
                            ...view,
                            selected: own.id,
                            do: undefined,
                            tab: undefined,
                            path: undefined,
                            demand: undefined,
                            flow: undefined,
                            step: undefined,
                            askedPeriod: undefined,
                          })
                        }
                      >
                        {own.button}
                      </button>
                    )}

                    {why !== null && (
                      /*
                        And the one row that opens nothing. It said *only
                        alongside other agents*, which was a shrug: true of most
                        of the list at the time, actionable for nobody, and
                        identical on seven rows. What stands here now is this
                        agent's own reason, and the ⓘ beside its name carries the
                        whole of it under *what it cannot do*.
                      */
                      <span className="agents__nowhere" data-testid={`nowhere-${agent.id}`}>
                        {why}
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
