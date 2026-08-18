import { content } from '../content'

/**
 * Steps down the rows, landscape bands across the columns — one row per
 * process step (including step 7, the governance flow, which touches every
 * band but produces none of its own), one column per band, plus the row
 * header. A cell is filled only where `step.bands` names that band, and
 * carries the relation — produces or consults — both as visible text and as
 * the cell's accessible name, so a screen-reader user gets "Step 2 produces
 * in F&R platform" rather than a bare coloured square.
 *
 * This mapping is derived, not observed — see the note OverviewView shows
 * next to this grid. That caveat belongs to the screen around the grid, not
 * to the grid itself, so it is not repeated here.
 */
export function LandscapeGrid() {
  return (
    <table className="abn-landscape-grid">
      <thead>
        <tr>
          <th scope="col" className="abn-landscape-grid__corner">
            Step
          </th>
          {content.bands.map((band) => (
            <th key={band.id} scope="col" className="abn-landscape-grid__band-header">
              {band.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {content.steps.map((step) => (
          <tr key={step.number}>
            <th scope="row" className="abn-landscape-grid__step-header">
              <span className="abn-kicker">Step {step.number}</span>
              <span className="abn-landscape-grid__step-title">{step.title}</span>
            </th>
            {content.bands.map((band) => {
              const touch = step.bands.find((b) => b.band === band.id)
              return (
                <td key={band.id} className="abn-landscape-grid__cell">
                  {touch && (
                    <span
                      className="abn-pill abn-landscape-grid__pill"
                      data-relation={touch.relation}
                      aria-label={`Step ${step.number} ${touch.relation} in ${band.label}`}
                    >
                      {touch.relation === 'produces' ? 'Produces' : 'Consults'}
                    </span>
                  )}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
