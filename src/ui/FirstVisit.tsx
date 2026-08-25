import { CURRENT_PERIOD, periodLabel } from '../model/periods'
import { isHome } from '../model/destinations'
import { useState } from 'react'
import type { ViewState } from '../routes'

/**
 * WHAT SOMEBODY IS LOOKING AT, SAID ONCE.
 *
 * A link gets forwarded. The person who opens it was not in the room, has no
 * one to ask, and has about five seconds of patience before they decide this is
 * either a system or a slide deck. Three things have to arrive in those five
 * seconds: what this is, that every figure in it is invented, and somewhere to
 * put the first click.
 *
 * **It is a note, not a dialog, and that is the whole design of it.** A modal
 * over the estate says, before anything else, that the environment rates its
 * own explanation above its contents — and it makes the first act of every
 * visitor the dismissal of something. This sits above the table, takes no
 * focus, traps nothing, and covers nothing: a reader who ignores it entirely
 * loses nothing at all, which is the correct outcome for a reader who already
 * knows what they are looking at.
 *
 * **And then never again.** The dismissal is written down rather than held in a
 * component, because "after that, never again" has to survive a reload, and a
 * second visit that opened with the same explanation would be the environment
 * failing to remember the one thing the visitor told it.
 *
 * **THE WHOLE OF IT ON THE FRONT DOOR, ONE LINE EVERYWHERE ELSE.**
 *
 * All of the above is worth 290 pixels on the screen a visitor lands on. It is
 * not worth 290 pixels on top of a screen they came to read: 314 of note and
 * its margin over 741 of agent list, in the 854 pixels an untouched 1440x900
 * browser leaves for the estate, put five of the twelve agents below the fold
 * — on a first visit, which is the state every shared link produces for its
 * first reader. The
 * screen that is supposed to say what a person can do here said it about seven
 * twelfths of the work.
 *
 * The tempting fix is to show the note on the front door alone, and it is the
 * wrong one. **A deep link is a normal way to share this.** Somebody sends the
 * agent list, or a chain, or a single drawer; the reader who opens it never
 * passes the front door, and a screen full of percentages with nothing saying
 * they were invented is precisely the failure this note exists to prevent. So
 * it never disappears — it gets out of the way. Away from the front door it is
 * one line and the way to put it away: the load-bearing half of the note, in a
 * sentence written for that job rather than cut off the front of the paragraph
 * above, because a truncation reads as a fragment and this is the first thing
 * a stranger reads. One line and one control, and nothing else — a link back
 * to the full explanation would be how a one-line note becomes a three-line
 * one, and the rule on every screen here is to cut elements, not words.
 */

export const WELCOME_KEY = 'fr-data-ecosystem:welcomed'

/**
 * Local storage throws rather than returning null in more places than people
 * expect — private browsing on some engines, a blocked third-party context —
 * and every one of those would otherwise take the environment down on load. A
 * store that cannot be read is a first visit: the cost is one dismissal per
 * visit, which is a great deal cheaper than a blank screen.
 */
export function hasBeenWelcomed(): boolean {
  try {
    return window.localStorage.getItem(WELCOME_KEY) === 'yes'
  } catch {
    return false
  }
}

function rememberWelcome(): void {
  try {
    window.localStorage.setItem(WELCOME_KEY, 'yes')
  } catch {
    /* Same reasoning: the next visit simply says it again. */
  }
}

/** For a test, and for anyone who wants to see the environment arrive cold again. */
export function forgetFirstVisit(): void {
  try {
    window.localStorage.removeItem(WELCOME_KEY)
  } catch {
    /* Already effectively forgotten — there is no store to forget it from. */
  }
}

/**
 * The three places worth putting a first click, and why these three.
 *
 * Explore is the question this whole estate exists to answer in minutes rather
 * than in weeks — *do we have this, and in what form*. Change is the other half
 * of it: something new arrives and the environment says what it would take.
 * And the provenance page, because the first honest question anybody asks about
 * a screen full of percentages is whether they were made up, and the answer
 * should be one click from the front rather than buried at the foot of a nav.
 *
 * Three, not five. A list of five is a menu, and a menu is what a visitor with
 * no guide is least able to use.
 */
const STARTS: { label: string; says: string; go: (view: ViewState) => ViewState }[] = [
  {
    label: 'Ask whether we have a datum',
    says: 'The seven-degree answer, over the whole estate, with the near miss stated as one.',
    /* The Explore action, inside the block that owns it — see `model/actions.ts`. */
    go: (view) => ({ ...view, destination: 'requirements', do: 'explore', selected: null, about: false }),
  },
  {
    label: 'Raise a report of your own',
    says: 'Eleven steps from a request in your own words to what it would cost to answer it.',
    go: (view) => ({ ...view, destination: 'requirements', do: 'change', selected: null, about: false }),
  },
  {
    label: 'How much of this is invented',
    says: 'Which figures are publicly verifiable, which are derived, and which are assumed.',
    go: (view) => ({ ...view, about: true }),
  },
]

/**
 * The front door, and nothing reached from it.
 *
 * The provenance page is not the front door either, and that is deliberate
 * rather than an oversight of the flag: it is a screen a visitor chose to open
 * and is already reading, so it is in exactly the position of every other
 * screen here — something they came for, with the note above it.
 */
function isFrontDoor(view: ViewState): boolean {
  return isHome(view.destination) && !view.about
}

export function FirstVisit({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const [welcomed, setWelcomed] = useState(hasBeenWelcomed)
  if (welcomed) return null

  function dismiss() {
    rememberWelcome()
    setWelcomed(true)
  }

  if (!isFrontDoor(view))
    return (
      /*
        The same note, and it says so: the same green, the same accent bar, the
        same control, so that a reader who met the whole of it on the front door
        recognises what has shrunk rather than meeting a second thing. No
        heading, because a heading over a single sentence is a label on a label.
      */
      <section className="firstvisit firstvisit--brief" data-testid="first-visit" role="note">
        <p className="firstvisit__brief" data-testid="first-visit-brief">
          <strong>Every figure in here is invented</strong> — the structure is real, the numbers are not.
        </p>
        <button className="button button--quiet firstvisit__dismiss" type="button" onClick={dismiss}>
          Start looking — don’t show this again
        </button>
      </section>
    )

  return (
    /*
      A note rather than a region or a dialog. `role="note"` is what this is:
      an aside about the thing beside it, announced as such, and reachable in
      the reading order at the point it appears rather than by a jump anybody
      has to know about.
    */
    <section className="firstvisit" data-testid="first-visit" role="note" aria-labelledby="first-visit-title">
      <h2 className="firstvisit__title" id="first-visit-title">
        A working view of what we know about our reporting data
      </h2>
      <p className="firstvisit__lead">
        {/*
          This said "for whichever month you pick in the bar above". There is
          no month in the bar above: the estate is not period-bound, so the
          month moved into the five questions that have one. A sentence
          describing behaviour the product does not have is worse than no
          sentence, and this is the first one anybody reads.
        */}
        What we need, where it comes from, how it is built, and whether we can prove it — counted at the moment it is
        shown, from the record as it stands at {periodLabel(CURRENT_PERIOD)}.
      </p>
      <p className="firstvisit__synthetic">
        <strong>Every figure in here is invented.</strong> The structure is real — the questions, the chain, the way the
        answers are counted — and no counterparty, system or identifier named anywhere in it belongs to any bank.
      </p>

      <ul className="firstvisit__starts">
        {STARTS.map((start) => (
          <li key={start.label}>
            <button
              className="firstvisit__start"
              data-testid="first-visit-start"
              type="button"
              onClick={() => {
                /*
                  Going somewhere is not the same act as being done with this,
                  and it is deliberately not treated as one. A visitor who
                  follows a starting place should still find the note when they
                  come back, because they have not yet read the other two.
                */
                onChange(start.go(view))
              }}
            >
              <span className="firstvisit__start-label">{start.label}</span>
              <span className="firstvisit__start-says">{start.says}</span>
            </button>
          </li>
        ))}
      </ul>

      <button className="button button--quiet firstvisit__dismiss" type="button" onClick={dismiss}>
        Start looking — don’t show this again
      </button>
    </section>
  )
}
