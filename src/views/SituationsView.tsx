import { agents } from '../model/agents'
import { capabilityById } from '../model/capabilities'
import { entranceById } from '../model/destinations'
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
          Both figures counted, and both counted from the same model the nav
          counts them from. The sentence exists to state the difference between
          the two ways in, and a sentence that stated it with two numbers
          somebody typed would be the first place the two doors disagreed.
        */}
        <p className="list__caption">
          <strong>{situations.length} situations</strong>, each one a chain of agents working in turn with a person
          deciding between them — as against the {agents().length} agents on the other way in, each of which you run on
          its own. Grouped as the bank groups the work.
        </p>
        <p className="list__caption" data-testid="not-yet">
          None of them runs yet. Each asks for things only this bank can supply before its first agent can start, and
          that is the next piece of work — so what is below is the eight as they are declared: the group each belongs
          to, and the agents each would put to work, in order.
        </p>
      </header>

      {situationGroups.map((group) => (
        <section className="situations__group" key={group.id} data-testid={`group-${group.id}`}>
          <h2 className="situations__group-title">{group.label}</h2>
          <p className="situations__group-question">{group.question}</p>

          <ul className="situations__list">
            {situationsIn(group.id).map((situation) => (
              <li className="situations__row" key={situation.id} data-testid="situation">
                <p className="situations__title">{situation.title}</p>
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
                      <span data-testid="chain-step">{capabilityById(capabilityId).name}</span>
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
