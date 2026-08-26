import { entranceById } from '../model/destinations'
import type { ViewState } from '../routes'
import { AgentName, SituationName } from '../ui/icons'
import { WithinASituation } from '../ui/AgentInfo'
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
 * **AND ALL EIGHT OF THEM RUN NOW.** The row is the door: it opens the chain,
 * with what the person supplies, the agents taking their turns, and the
 * outcome as a table. The line that used to stand here saying nothing ran yet
 * has gone with the thing it was being honest about — a note about what is
 * missing is worth a line for exactly as long as it is true, and one kept past
 * that point is the screen disagreeing with itself.
 */
export function SituationsView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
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
                {/*
                  THE TITLE IS THE DOOR, AND IT IS A BUTTON RATHER THAN A ROW
                  THAT HAPPENS TO BE CLICKABLE.

                  The mark is inside it, so what a listener hears is *Situation
                  Set up a new use case* — the kind and the name, in the order
                  somebody scanning the list reads them.
                */}
                <p className="situations__title">
                  <button
                    className="situations__open"
                    type="button"
                    onClick={() =>
                      onChange({
                        ...view,
                        selected: situation.id,
                        /*
                          Cleared for the reason every other move onto a run
                          clears them: a tab, a path or a flow carried across
                          from wherever the visitor was would leave the address
                          claiming something this screen has never heard of.
                        */
                        tab: undefined,
                        path: undefined,
                        demand: undefined,
                        flow: undefined,
                        step: undefined,
                        askedPeriod: undefined,
                      })
                    }
                  >
                    <SituationName situationId={situation.id} />
                  </button>
                </p>
                {/*
                  The chain reads as a sentence with arrows in it rather than as
                  a numbered list, because the order is the only thing about it
                  a visitor has to take in and an arrow says "then" without
                  needing a legend.
                */}
                {/*
                  Each chain is inside its own situation, so an ⓘ opened from a
                  row here answers for the chain the reader is looking at rather
                  than for all eight — what this agent is asked for *here*, and
                  who takes its work on *here*. The panel reads it off the
                  context; nothing about this list is passed down.
                */}
                <WithinASituation situationId={situation.id}>
                  <p className="situations__chain" data-testid={`chain-${situation.id}`}>
                    {situation.chain.map((capabilityId, index) => (
                      <span key={capabilityId}>
                        {index > 0 && <span aria-hidden="true"> → </span>}
                        <AgentName capabilityId={capabilityId} />
                      </span>
                    ))}
                  </p>
                </WithinASituation>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  )
}
