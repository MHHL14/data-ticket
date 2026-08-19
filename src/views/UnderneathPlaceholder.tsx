import type { ViewState } from '../routes'
import type { UnderneathId } from '../model/destinations'
import { underneathById } from '../model/destinations'
import { BUILT_BLOCK } from '../model/blocks'
import { underneathCount } from '../derive/counts'

/**
 * What one of the three destinations underneath the environment says before it
 * has a screen.
 *
 * The same argument as the block placeholder, for the same reason: a
 * destination the nav offers and the app cannot render is either a crash or a
 * silent substitution, and both cost more than an empty room that says so.
 *
 * It also accounts for the number the nav shows beside it, including where the
 * number is a dash. An unexplained figure is how an invented one looks, and an
 * unexplained absence is how an oversight looks — this environment can afford
 * neither.
 */
export function UnderneathPlaceholder({
  destination,
  view,
  onChange,
}: {
  destination: UnderneathId
  view: ViewState
  onChange: (next: ViewState) => void
}) {
  const place = underneathById(destination)
  const count = underneathCount(destination)

  return (
    <section className="list">
      <header className="list__head">
        <h1 className="list__title">{place.label}</h1>
        <hr className="list__rule" />
        <p className="list__caption">
          This sits underneath the four blocks and answers <strong>{place.question}</strong>.
        </p>
      </header>

      <div className="placeholder">
        <p className="placeholder__line">It will hold {place.holds}.</p>

        <p className="placeholder__line placeholder__line--plain">
          <strong>It is not built yet.</strong> The model underneath this environment already carries the capabilities,
          the registers, the bands and the initiatives, so this screen will count rather than illustrate the moment it
          exists — but today there is nothing here to click, and saying so is cheaper than pretending otherwise.
        </p>

        <p className="placeholder__count" data-testid="placeholder-count">
          {count === null
            ? 'The nav shows no number beside this because there is no single population here to count. What this screen shows is a drawing rather than a list, and a figure invented to fill the space would be the one number in this environment nobody could check.'
            : `The ${count} beside this in the nav is counted from the model, and it does not move with the reporting period: the estate has a history, and what has not been built yet does not.`}
        </p>

        <button
          className="button"
          type="button"
          onClick={() => onChange({ ...view, destination: BUILT_BLOCK.id, selected: null })}
        >
          Open {BUILT_BLOCK.label}
        </button>
      </div>
    </section>
  )
}
