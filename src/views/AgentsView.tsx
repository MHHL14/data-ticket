import { agents, agentsUnder } from '../model/agents'
import { blocks } from '../model/blocks'
import { entranceById } from '../model/destinations'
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
 * **WHAT THIS SCREEN DOES NOT DO YET.**
 *
 * A row is a name. It is not a button, because there is nothing yet for it to
 * open: what each agent needs from a person, what it hands on, and above all
 * what it cannot do are a model that has still to be built, and an agent that
 * ran without being able to say what it may not claim is the one thing this
 * environment must never demonstrate. So the twelve are listed and the screen
 * says plainly that opening one is the next piece of work.
 */
export function AgentsView() {
  const entrance = entranceById('agents')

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

          The figure stays counted rather than typed, for the reason the nav
          counts it: the day a thirteenth agent is filed, a literal here goes
          on saying twelve.
        */}
        <p className="list__caption">{agents().length} agents, each one run on its own.</p>
        {/*
          The one line that stays. An agent that ran without being able to say
          what it may not claim is the thing this environment must never
          demonstrate, so a row is deliberately not a button — and a screen
          that left a visitor clicking at names without saying so would be
          failing at the same thing more quietly.
        */}
        <p className="list__note" data-testid="not-yet">
          Not openable yet — what each one needs from you has still to be said.
        </p>
      </header>

      {blocks.map((block) => (
        <section className="agents__group" key={block.id} data-testid={`block-${block.id}`}>
          <h2 className="agents__group-title">{block.label}</h2>
          <p className="agents__group-question">{block.question}</p>

          <ul className="agents__list">
            {agentsUnder(block.id).map((agent) => (
              <li className="agents__row" key={agent.id} data-testid="agent">
                <AgentName capabilityId={agent.id} className="agents__name" />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  )
}
