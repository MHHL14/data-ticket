import { useEffect, useRef } from 'react'
import type { ViewState } from '../routes'
import { SessionBar } from './SessionBar'

/**
 * The product name, a search box, and the session.
 *
 * WHERE THE PERIOD SWITCH WENT, AND WHY IT IS NOT COMING BACK.
 *
 * A select sat here offering fifty-four months, and everything it did was
 * true: every figure in this environment is counted at the moment it is shown,
 * from a model that knows when each entity onboarded, when each term was
 * approved and what each delivery contained, so moving it recomputed the
 * estate rather than filtering a table. It was the fastest way to show that
 * there is a system underneath rather than a set of screens.
 *
 * It was also the frame. Sitting above every screen, it made all of them read
 * as *the state of June 2026* — and the estate is not period-bound. An
 * attribute, a lexicon term, a register and a delivery agreement simply exist.
 * Only some **questions** carry a month: what arrived, what ran, what held at
 * the time. With a month around everything, the screens whose figures really
 * are a month's figures looked exactly like the ones whose are not, and a
 * visitor had no way to tell which of two hundred numbers would move if they
 * touched it.
 *
 * So the month moved into the questions that have one — see `AskedPeriod`,
 * which is labelled with the screen's own question rather than with the words
 * "reporting period" — and every screen that shows a period-scoped figure now
 * names that month in its own sentence instead of assuming it from up here.
 *
 * The session stays. It is the other thing that changes what every figure
 * says, it genuinely does apply to every screen at once, and it belongs where
 * it cannot end up below a fold.
 */

export function TopBar({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const search = useRef<HTMLInputElement>(null)

  /**
   * THE ONE SHORTCUT PEOPLE TRY WITHOUT BEING TOLD.
   *
   * Both modifiers, not one. `⌘K` is what a Mac reaches for and `ctrl+K` is
   * what everything else does, and the audience for this is on both — a
   * shortcut that works on the presenter's laptop and not on the reviewer's is
   * worse than none, because the second person now knows something did not
   * work and does not know what else did not.
   *
   * It selects what is already in the box as well as focusing it, so a second
   * press starts a new search instead of appending to the last one. A search
   * field that has to be cleared by hand is a search field people stop using.
   *
   * Listened for on the window rather than on the field, which is the whole
   * point: it has to work from two hundred rows down a table.
   */
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'k' && event.key !== 'K') return
      if (!event.metaKey && !event.ctrlKey) return
      if (event.altKey) return

      const box = search.current
      if (box === null) return

      event.preventDefault()
      box.focus()
      box.select()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <header className="shell__top">
      <span className="shell__product">Finance &amp; Risk Data Ecosystem</span>

      <div className="shell__field shell__field--grow">
        {/*
          The label says what is searched, not what one day will be. It read
          "search the ecosystem" while matching attribute names alone, so
          typing the name of an entity the drawer prints in its own coverage
          table produced "nothing in the estate carries this name". The claim
          and the behaviour have to agree, and the cheaper half of making them
          agree is the claim.
        */}
        <label className="shell__sr-only" htmlFor="shell-search">
          Search attributes, terms and consumers
        </label>
        <input
          className="shell__search"
          id="shell-search"
          ref={search}
          type="search"
          placeholder="Search attributes, terms and consumers"
          value={view.query}
          onChange={(event) => onChange({ ...view, query: event.target.value })}
        />
      </div>

      <SessionBar />
    </header>
  )
}
