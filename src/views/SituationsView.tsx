import { entranceById } from '../model/destinations'
import { AgentName, SituationName } from '../ui/icons'
import { situationGroups, situations, situationsIn } from '../model/situations'

/**
 * THE FIRST OF THE TWO WAYS IN: THE EIGHT SITUATIONS.
 *
 * A visitor arrives holding a problem rather than a part of an estate, and
 * this screen is the list of problems this department actually has. Grouped as
 * the bank groups them — something is changing · the cycle came round · somebody
 * outside is asking to be shown — because that is a division a person already
 * holds in their head before they open anything.
 *
 * **The chain is on the screen, and it is not decoration.** It is the single
 * thing that distinguishes this door from the other one. Without it a list of
 * eight titles reads as eight more agents, and a visitor has no way to see why
 * there are two entrances rather than one list with a filter on it. The names
 * are read out of the catalogue rather than written here, so an agent that gets
 * renamed cannot leave a chain quoting the name it used to have.
 *
 * **WHAT THIS SCREEN DOES NOT DO YET, AND WHY IT SAYS SO.**
 *
 * Nothing here runs. A situation asks a person for things before its agents
 * can start — the demand in their own words, the framework and its version,
 * the consolidation basis and the rest of what only this bank knows — and
 * those are a model that does not exist yet. So this draws exactly what the
 * model holds today: the eight, their groups, and the agents each one would
 * put to work in order.
 *
 * It says that out loud rather than offering eight buttons that do nothing.
 * This environment has one rule it cannot break — the screen and the thing
 * that pointed at it must never disagree — and a row that looks clickable and
 * is not breaks it just as thoroughly as a nav entry with no screen behind it.
 */
export function SituationsView() {
  const entrance = entranceById('situations')

  return (
    <section className="list">
      <header className="list__head">
        <h1 className="list__title">{entrance.label}</h1>
        <hr className="list__rule" />
        {/*
          ONE LINE, AND THE FIGURE IN IT IS COUNTED.

          Two paragraphs stood here: one comparing this door to the other and
          saying what the list was grouped by, one explaining at length that
          nothing runs yet and why. Both were the screen explaining itself
          rather than being legible — the group headings say what the grouping
          is by existing, and the other way in is a click away in the nav for
          anybody who wants to compare. A reader who skipped either sentence
          used this screen exactly as well.

          The count stays counted rather than written out, under the rule the
          nav follows: a literal would go on saying eight for as long as it
          took somebody to declare a ninth.
        */}
        <p className="list__caption">
          {situations.length} situations, each a chain of agents working in turn. You decide between them.
        </p>
        {/*
          And the one thing that cannot be cut. Nothing here runs, and a screen
          that let a visitor believe otherwise would be the environment lying
          about itself — which is the one thing it may never do. It is a note
          rather than a paragraph: what is missing, in a clause.
        */}
        <p className="list__note" data-testid="not-yet">
          Not running yet — what follows is the chain each one would put to work.
        </p>
      </header>

      {situationGroups.map((group) => (
        <section className="situations__group" key={group.id} data-testid={`group-${group.id}`}>
          {/*
            The heading and nothing under it. Each of these carried a line —
            *something new is arriving, or something has moved* under Change,
            and the equivalents under Run and Govern — and each was the screen
            explaining its own heading. Change · Run · Govern is the bank's own
            vocabulary and lands without help; a line underneath told a reader
            who had already understood the word what the word meant, and cost
            three lines on a screen whose argument is that all eight are
            visible at once.
          */}
          <h2 className="situations__group-title">{group.label}</h2>

          <ul className="situations__list">
            {situationsIn(group.id).map((situation) => (
              <li className="situations__row" key={situation.id} data-testid="situation">
                {/*
                  THE STAR ON THE TITLE, THE ROBOTS ON THE CHAIN, AND THE TWO
                  TOGETHER SAY WHAT A SITUATION IS WITHOUT A WORD OF EXPLANATION.

                  A row here is one starred thing with several robots under it —
                  which *is* the definition of a situation, drawn rather than
                  written. It is also the only place in the environment where a
                  visitor sees the two marks in one glance, and the reason the
                  intro above no longer has to say that a situation is a chain
                  of agents: the row says it.
                */}
                <p className="situations__title">
                  <SituationName situationId={situation.id} />
                </p>
                {/*
                  The chain reads as a sentence with arrows in it rather than as
                  a numbered list, because the order is the only thing about it
                  a visitor has to take in and an arrow says "then" without
                  needing a legend.
                */}
                <p className="situations__chain" data-testid={`chain-${situation.id}`}>
                  {situation.chain.map((capabilityId, index) => (
                    <span key={capabilityId}>
                      {index > 0 && <span aria-hidden="true"> → </span>}
                      <AgentName capabilityId={capabilityId} />
                    </span>
                  ))}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  )
}
