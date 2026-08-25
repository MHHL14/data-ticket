import type { ViewState } from '../routes'
import type { ClosingId, EntranceId, Landing, UnderneathId } from '../model/destinations'
import type { BlockId } from '../model/types'
import { entrances, home } from '../model/destinations'
import { useEstate } from './SessionContext'

/**
 * TWO WAYS IN, AND FOR NOW NOTHING ELSE.
 *
 * THE FOUR BLOCKS USED TO BE THE TOP OF THIS LIST, AND THAT WAS THE WRONG
 * FIRST QUESTION.
 *
 * A visitor had to pick a part of the estate — requirements, sourcing,
 * integration, quality — and only then work out what they were meant to do in
 * it. Nobody arrives holding a part of an estate. They arrive holding a
 * problem, and a problem comes in one of two shapes: *several agents will have
 * to work through this in turn*, or *I know exactly which agent I want*. So
 * the nav opens on those two, and the four blocks are the headings the twelve
 * agents are listed under — the structure of the estate stays visible without
 * being a second route to it. Nothing became unreachable: every block keeps
 * the address it had, and the dashboard opens each of the four.
 *
 * The counts are not decoration and they are not stored: they are counted from
 * the model on every render, so an entry's number and the screen behind it can
 * never disagree. The two at the top are the pair this rebuild is described by
 * — eight situations, twelve agents — and a literal in either place would go on
 * saying eight for as long as it took somebody to declare a ninth.
 *
 * NOT ONE OF THEM IS A READING OF A MONTH, AND THAT IS THE POINT OF THEM. They
 * used to follow a switch in the top bar, which made the whole nav a reading of
 * June rather than of the estate — and left the one figure a visitor could move
 * themselves moving for two different reasons at once. Since the four blocks
 * left, nothing here is period-bound at all: what a department could do, which
 * agents would do it, what has still to be built and who owns it are not
 * questions with a month in them. Where a screen behind an entry asks a month
 * of its own, it asks it there, and its own figures say so.
 *
 * Where there is nothing to count the entry shows a dash rather than a figure
 * someone wrote down — see `entranceCount`.
 *
 * TWO GROUPS ARE HIDDEN HERE, TEMPORARILY, AND THIS IS THE WHOLE OF THE
 * CHANGE.
 *
 * *Underneath* — To be built · Architecture · Initiatives — and *Where you
 * came out* — What you decided — used to be drawn below the two entrances,
 * each set apart under its own heading so that a visitor did not read
 * "Architecture" as a third way to begin. The owner has asked for them to be
 * hidden **for now**, so that the nav reads as the plan's own wording and
 * nothing else: Home, and the two ways in.
 *
 * **Hidden is not removed, and the difference is load-bearing.** Nothing in
 * `routes.ts`, `destinations.ts` or `App.tsx` changed. `#/to-be-built`,
 * `#/architecture`, `#/initiatives` and `#/decided` all still resolve to their
 * own screens, every one of those screens is untouched, and the counts behind
 * them are still derived — `underneathCount` has not gone anywhere. Links to
 * those four have been shared and a shared finding that dies is a finding
 * wasted, which is why this is four lines of JSX not drawn rather than a model
 * pulled out. Putting the groups back is putting the two `<p>`/`<ul>` pairs
 * back, and the `closing` and `underneath` lists they read are still exported.
 *
 * **What it costs, said plainly rather than discovered.** Those four screens
 * now have no click path that starts in the nav. To be built keeps one — the
 * capability drawer and the closing screen both send a visitor there with a
 * capability selected, and `App.tsx` wires that from seven places — so it is
 * reachable from inside a drawer. Architecture, Initiatives and What you
 * decided are reachable only by typing or following an address. That is the
 * owner's call and it is deliberate; it is recorded here so that nobody later
 * reads their absence as an accident.
 *
 * Changing destination clears the selection. A detail open in one place means
 * nothing in the next — carrying it across would either show an attribute
 * inside a screen that has no idea what to do with it, or silently drop it and
 * leave the URL claiming otherwise. That holds doubly across these boundaries,
 * where a selection is an attribute on one side and a capability on the other.
 */
export function SideNav({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const estate = useEstate()
  function entry(destination: Landing, label: string, count: number | null) {
    /*
      WHAT THE FIGURE COUNTS, FOR ANYBODY WHO CANNOT SEE THE SCREEN BEHIND IT.

      Bare numbers stand here, each over a different population, and the only
      way to learn which is to open the screen and count the rows. That is fine
      for a reader who does; it is not fine for one who hears "All agents, 12"
      directly under "Start from a situation, 8" and has no way to reach either
      noun — and those two are the pair that matter most, because both are about
      agents and the difference between them is the whole design.

      The name comes from `countsWhat`, beside the arithmetic that produced the
      figure, so the two cannot drift apart — and it is read through the session
      layer like every other figure here,
      because a screen reaching into `derive/` is how one number on one screen
      comes to stop moving when a decision lands.
    */
    const counts =
      count === null ? null : estate.countsWhat(destination as BlockId | UnderneathId | ClosingId | EntranceId)
    const named = counts === null ? undefined : `${label} — ${count} ${counts}`

    return (
      <li key={destination}>
        <button
          className="shell__block"
          type="button"
          aria-label={named}
          title={named}
          aria-current={view.destination === destination ? 'page' : undefined}
          /*
            A destination change drops the selection, the open action and
            everything the action was carrying.

            The selection was always dropped — a detail open in one place means
            nothing in the next. The rest is new and is the same rule: an
            action is a thing you do *inside* a block, so clicking a block in
            this nav means "take me to that block", never "take me to the same
            action in that block". Carrying it across sent a visitor who was in
            the requirements block's Explore action and clicked Requirements
            straight back into the action they were trying to leave — the nav
            visibly doing nothing, which is worse than the nav being wrong.
          */
          onClick={() =>
            onChange({
              ...view,
              destination,
              selected: null,
              do: undefined,
              path: undefined,
              askedPeriod: undefined,
            })
          }
        >
          <span className="shell__block-label">{label}</span>
          <span className="shell__block-count" aria-hidden={count === null ? true : undefined}>
            {count === null ? '—' : count}
          </span>
        </button>
      </li>
    )
  }

  return (
    <nav className="shell__side" aria-label="The two ways in">
      {/*
        Every group in one element on purpose. The column spaces its children
        apart so the note sits at the bottom, and adding a group as a sibling
        of it spread the destinations down the whole height with the group
        heading marooned in the middle of the gap. That mattered when there
        were three groups and it will matter again when the hidden two come
        back, so the wrapper stays.
      */}
      <div className="shell__nav">
        {/*
          THE FRONT DOOR, ABOVE EVERY GROUP AND IN NONE OF THEM.

          It is not a way in, not a part of the estate, not a view of the
          estate and not a view of the visitor — it is where all four blocks
          are seen at once, so a group heading over it would put it in a
          category with nothing else in it.

          It carries a dash rather than a figure, under the rule every other
          entry here follows: a number only where the screen behind it lists
          the population it counts. The dashboard lists four tiles over four
          blocks whose own counts are already in this nav, so any figure here
          would be a second expression of numbers three lines below it.
        */}
        <ul className="shell__blocks">{entry(home.id, home.label, null)}</ul>

        {/*
          THE TWO WAYS IN, WHICH ARE STRUCTURALLY DIFFERENT AND NOT TWO LISTS
          OF THE SAME TWELVE.

          Four blocks stood here, and before them four triggers stood above
          those — Explore, Change, Run, Prove — so a visitor picked a way in,
          then a block, then hunted for the work. Both groups were axes of an
          estate rather than answers to *what am I trying to get done*.

          A situation is a chain: agents taking a turn each, handing on what
          they found, with a person deciding in between. An agent is one agent.
          Offering the twelve twice, once grouped into eight chains and once
          flat, would be two doors into one room; offering the estate as the
          first choice was a door into a room with no work in it. The blocks
          are headings above the agent list now — see `model/agents.ts` — and
          the four old block addresses are untouched, because links to all four
          have been shared.
        */}
        <p className="shell__group" id="nav-start-here">
          Start here
        </p>
        <ul className="shell__blocks" aria-labelledby="nav-start-here">
          {entrances.map((entrance) => entry(entrance.id, entrance.label, estate.entranceCount(entrance.id)))}
        </ul>

        {/*
          UNDERNEATH AND WHERE YOU CAME OUT STOOD HERE, AND ARE HIDDEN FOR NOW.

          Two more groups followed: the three views *of* the environment, and
          the one view of the visitor. The file comment above records why they
          are not drawn, that it is temporary, and what it costs. Their
          screens, their addresses and the counts behind them are all still
          there — putting them back is putting two `<p>`/`<ul>` pairs back and
          re-importing `underneath` and `closing`.
        */}
      </div>

      {/*
        This used to read "every figure here is invented". That is the
        opposite of the design's argument rather than a short form of it: it
        flattens the one publicly verifiable anchor into the same bucket as
        the eight assumptions, and spends the anchor for nothing. The note now
        points at the tiers, which are printed next to every consumer, and at
        the page that spells them out.
      */}
      <div className="shell__note">
        <p>
          Synthetic environment. Nothing is stored: every figure is counted at the moment it is shown.
        </p>
        <p>
          Each consumer's figures carry a tier — established, derived or assumed — printed wherever that consumer is
          named.
        </p>
        <button className="shell__note-link" type="button" onClick={() => onChange({ ...view, about: true })}>
          Where these numbers come from
        </button>
      </div>
    </nav>
  )
}
