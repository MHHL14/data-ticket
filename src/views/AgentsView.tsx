import { agents, agentsUnder } from '../model/agents'
import { blocks } from '../model/blocks'
import { entranceById } from '../model/destinations'
import { situations } from '../model/situations'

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
          Both figures counted, from the same two models the nav counts them
          from. The sentence is about the difference between the two ways in,
          and stating that difference with numbers somebody typed would be the
          first place the two doors could disagree.
        */}
        <p className="list__caption">
          <strong>{agents().length} agents</strong>, each one run on its own — as against the {situations.length}{' '}
          situations on the other way in, where several of them work through something in turn. Listed under the four
          blocks of the estate, which is where those four now live.
        </p>
        <p className="list__caption" data-testid="not-yet">
          A name here is a name, not yet a button. What each agent needs from you, what it hands to the next one, and
          what it cannot do have to be said before one of them is worth opening, and that is the next piece of work.
        </p>
      </header>

      {blocks.map((block) => (
        <section className="agents__group" key={block.id} data-testid={`block-${block.id}`}>
          <h2 className="agents__group-title">{block.label}</h2>
          <p className="agents__group-question">{block.question}</p>

          <ul className="agents__list">
            {agentsUnder(block.id).map((agent) => (
              <li className="agents__row" key={agent.id} data-testid="agent">
                <span className="agents__name">{agent.name}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  )
}
