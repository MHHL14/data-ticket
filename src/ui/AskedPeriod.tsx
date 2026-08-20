import { periods, periodLabel, type Period } from '../model/periods'
import { periodAsked, type ViewState } from '../routes'

/**
 * THE MONTH, INSIDE THE QUESTION IT BELONGS TO.
 *
 * This is what is left of the switch that used to sit in the top right. There
 * it framed everything: an attribute, a lexicon term, a register and a
 * delivery agreement simply exist, and a control above all of them made the
 * whole environment read as *the state of June 2026* — which meant the screens
 * whose figures genuinely are a month's figures were indistinguishable from
 * the ones whose are not.
 *
 * So it survives only where the question has a month in it, and it is labelled
 * with **that screen's own question** rather than with the words "reporting
 * period". The select's accessible name is *Rebuilds in*, *Checks run in*,
 * *Delivering in* — read aloud, the control and its value are the sentence:
 * *rebuilds in ▾ June 2024*. A reader meets the month as part of what is being
 * asked, which is the whole of the change.
 *
 * It writes to `askedPeriod`, which the URL carries only on screens that ask —
 * so leaving the question leaves the month behind rather than following the
 * visitor to the next screen under another name. See `routes.asksAPeriod`.
 *
 * Newest first, because the month anyone actually wants is almost always the
 * latest one and it should not require a scroll.
 */

const NEWEST_FIRST: readonly Period[] = [...periods].reverse()

/** One per screen, so a fixed id is safe and the label can point at it by name. */
const CONTROL_ID = 'asked-period'

export function AskedPeriod({
  view,
  onChange,
  label,
}: {
  view: ViewState
  onChange: (next: ViewState) => void
  /**
   * The screen's own question, ending where the month begins — "Rebuilds in",
   * "Checks run in". Never "Reporting period": a label naming the parameter
   * rather than the question is how this control became the frame last time.
   */
  label: string
}) {
  return (
    <p className="asked">
      <label className="asked__label" htmlFor={CONTROL_ID}>
        {label}
      </label>
      <select
        className="asked__select"
        id={CONTROL_ID}
        value={periodAsked(view)}
        onChange={(event) => onChange({ ...view, askedPeriod: event.target.value })}
      >
        {NEWEST_FIRST.map((period) => (
          <option key={period} value={period}>
            {periodLabel(period)}
          </option>
        ))}
      </select>
    </p>
  )
}
