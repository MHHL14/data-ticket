import { useEffect, useRef } from 'react'
import { periods, periodLabel, type Period } from '../model/periods'
import type { ViewState } from '../routes'
import { SessionBar } from './SessionBar'

/**
 * The product name, a search box, and the period switch.
 *
 * The period switch is the control that proves there is a system underneath
 * rather than a set of screens. Every figure in this environment is counted at
 * the moment it is shown, from a model that knows when each entity onboarded,
 * when each term was requested and approved, when each consumer departed from
 * a definition, and what each delivery contained — so setting this to an
 * earlier month does not filter a table, it recomputes the estate with the
 * definitions that held at the time. A term approved in 2023 is pending in
 * 2022 and the availability answer that rests on it changes accordingly; a
 * term first requested in 2025 has no definition at all in 2022 and says so;
 * a deviation dated March 2023 is not yet a conflict in June 2022, so the
 * conflict count in the nav and in the caption climbs across the history
 * instead of standing at nine from the first month.
 *
 * All of that was claimed here before any of it was true: approval was tested
 * against null rather than against the period, conflicts took no period at
 * all, and the availability distribution was identical from mid-2022 onward
 * while only the percentages moved. A comment describing behaviour the code
 * does not have is worse than no comment, so this one is kept honest: what it
 * says, the code does.
 *
 * It is worth demonstrating in the first minute: pick a month, watch every
 * number move together, and the question stops being "did you make these up?"
 *
 * Newest first, because the month anyone actually wants is almost always the
 * latest one, and it should not require a scroll.
 *
 * The session sits beside it, because those are the two controls that change
 * what every figure on every screen says: the period moves the estate through
 * time, and the session moves it through what this visitor decided. Both
 * belong where neither can end up below a fold.
 */

const NEWEST_FIRST: readonly Period[] = [...periods].reverse()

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

      <div className="shell__field">
        <label className="shell__period-label" htmlFor="shell-period">
          Reporting period
        </label>
        <select
          className="shell__period"
          id="shell-period"
          value={view.period}
          onChange={(event) => onChange({ ...view, period: event.target.value })}
        >
          {NEWEST_FIRST.map((period) => (
            <option key={period} value={period}>
              {periodLabel(period)}
            </option>
          ))}
        </select>
      </div>

      <SessionBar />
    </header>
  )
}
