import type { ViewState } from '../routes'
import type { ClosingId, Landing, UnderneathId } from '../model/destinations'
import type { BlockId } from '../model/types'
import { blocks } from '../model/blocks'
import { closing, home, underneath } from '../model/destinations'
import { useEstate } from './SessionContext'
import { CURRENT_PERIOD } from '../model/periods'

/**
 * The four blocks of the estate, each carrying its own count — and below them
 * the three destinations that sit underneath the whole environment.
 *
 * The counts are not decoration and they are not stored: they are counted from
 * the model on every render, so a block's number and the screen behind it can
 * never disagree.
 *
 * THEY ARE COUNTED AT THE LATEST CLOSE, AND THAT IS THE POINT OF THEM. They
 * used to follow a switch in the top bar, which made the nav a reading of a
 * month rather than of the estate — and left the one figure a visitor can move
 * themselves, the approval queue, moving for two different reasons at once.
 * The nav says how the estate stands. Where a screen behind an entry asks a
 * month of its own, it asks it there, and its own figures say so.
 *
 * Where there is nothing to count the entry shows a dash rather than a figure
 * someone wrote down — see blockCount and underneathCount.
 *
 * The second group is set apart and named, rather than being three more
 * buttons on the same list. The blocks are parts of the estate: pick one and
 * you are looking at a different part of the same thing. The three below are
 * views *of* the estate — what would have to be built for it to answer
 * anything, how that lays over the architecture the bank already has, and who
 * has been made responsible for which piece. Run the seven together and a
 * visitor reads "Architecture" as a fifth part of the estate, which it is not.
 *
 * Changing destination clears the selection. A detail open in one place means
 * nothing in the next — carrying it across would either show an attribute
 * inside a screen that has no idea what to do with it, or silently drop it and
 * leave the URL claiming otherwise. That holds doubly across this boundary,
 * where a selection is an attribute on one side and a capability on the other.
 */
export function SideNav({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const estate = useEstate()
  function entry(destination: Landing, label: string, count: number | null) {
    /*
      WHAT THE FIGURE COUNTS, FOR ANYBODY WHO CANNOT SEE THE SCREEN BEHIND IT.

      Six bare numbers stood here, each over a different population, and the
      only way to learn which was to open the screen and count the rows. That is
      fine for a reader who does; it is not fine for one who hears "Sourcing, 6"
      and has no way to reach the noun. The name comes from `countsWhat`, beside
      the arithmetic that produced the figure, so the two cannot drift apart —
      and it is read through the session layer like every other figure here,
      because a screen reaching into `derive/` is how one number on one screen
      comes to stop moving when a decision lands.
    */
    const counts = count === null ? null : estate.countsWhat(destination as BlockId | UnderneathId | ClosingId)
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
    <nav className="shell__side" aria-label="The blocks, what sits underneath them, and where you came out">
      {/*
        Both groups in one element on purpose. The column spaces its children
        apart so the note sits at the bottom, and adding the second group as a
        sibling spread the seven destinations down the whole height with the
        group heading marooned in the middle of the gap.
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
          WHERE THE WAYS IN WENT.

          Four more entries stood here — Explore, Change, Run, Prove — as a
          group of their own, and they were a second axis of navigation: a
          visitor picked a way in and *then* a block, which is one choice too
          many, and it made "do we already have this" read as a fifth part of
          the ecosystem rather than as something you do inside one of the four.

          The block is where you are; the trigger is what you do there. So each
          block screen carries its own actions now — see `ui/BlockActions.tsx`
          — and the figures that sat beside these four entries sit beside the
          actions they are counts of, which is where a visitor can watch the
          Run one fall as they decide. The four old addresses redirect into the
          block that owns the work rather than dying; see `routes.ts`.
        */}
        <p className="shell__group">The estate</p>
        <ul className="shell__blocks">
          {blocks.map((block) => entry(block.id, block.label, estate.blockCount(block.id, CURRENT_PERIOD)))}
        </ul>

        <p className="shell__group">Underneath</p>
        <ul className="shell__blocks">
          {underneath.map((place) => entry(place.id, place.label, estate.underneathCount(place.id)))}
        </ul>

        {/*
          And where the visitor comes out. A group of one, set apart from the
          other three for the reason they are set apart from each other: it is
          not a way into the estate and not a part or a view of it — it is a
          view of the person. Run it in with the blocks and it reads as a fifth
          place in the ecosystem, which is exactly what it is not.

          Its figure is the visitor's own decisions, which is the only count in
          this nav that starts at nought for everybody and is theirs alone.
        */}
        <p className="shell__group">Where you came out</p>
        <ul className="shell__blocks">
          {entry(closing.id, closing.label, estate.session.decisions.length)}
        </ul>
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
