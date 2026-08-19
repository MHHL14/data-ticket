import { periods, periodLabel, type Period } from '../model/periods'
import type { ViewState } from '../routes'

/**
 * The product name, a search box, and the period switch.
 *
 * The period switch is the control that proves there is a system underneath
 * rather than a set of screens. Every figure in this environment is counted at
 * the moment it is shown, from a model that knows when each entity onboarded,
 * when each term was approved and what each delivery contained — so setting
 * this to an earlier month does not filter a table, it recomputes the whole
 * estate with the definitions that held at the time. A term approved in 2024
 * is unapproved in 2023, and the availability answer that depends on it
 * changes accordingly. That is the difference between an environment and a
 * mockup, and it is worth demonstrating in the first minute: pick a month,
 * watch every number move together, and the question stops being "did you
 * make these up?"
 *
 * Newest first, because the month anyone actually wants is almost always the
 * latest one, and it should not require a scroll.
 */

const NEWEST_FIRST: readonly Period[] = [...periods].reverse()

export function TopBar({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  return (
    <header className="shell__top">
      <span className="shell__product">Finance &amp; Risk Data Ecosystem</span>

      <div className="shell__field shell__field--grow">
        <label className="shell__sr-only" htmlFor="shell-search">
          Search the ecosystem
        </label>
        <input
          className="shell__search"
          id="shell-search"
          type="search"
          placeholder="Search the ecosystem"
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
    </header>
  )
}
