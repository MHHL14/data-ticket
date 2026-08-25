import { useState } from 'react'
import type { ViewState } from '../../routes'
import { attributes } from '../../model/attributes'
import { CURRENT_PERIOD, periodLabel } from '../../model/periods'
import { useSession } from '../../ui/SessionContext'
import { capabilityAt, ToBuild} from '../../ui/ObjectDrawer'
import { AgentName } from '../../ui/icons'
import { touchpoints } from './changeTouchpoints'

/**
 * A CHANGE TO A REPORT THAT ALREADY EXISTS.
 *
 * The same chain as the intake, entered most of the way along it — and the
 * screen is built round the one thing that makes it a different path rather
 * than a shorter one: **what does not have to be redone.**
 *
 * That set is normally large, and this is the only screen in the environment
 * whose headline figure is a large number meaning good news. Everywhere else
 * the argument is in the small numbers — the terms nobody agreed, the chains
 * nobody can read — and here it is the opposite: forty-odd requirements
 * untouched is the reason a change should cost a fortnight and not a quarter,
 * and the reason it does not today is simply that nobody can produce this list
 * without redoing the whole intake to find out.
 *
 * So the three sets are shown in the order they cost: untouched first, then
 * what has to be looked at again and why, then what is downstream. A screen
 * that led with the affected rows would have made this look like the expensive
 * path, which is exactly the impression it exists to correct.
 */

export function DeltaFlow({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const { estate } = useSession()

  const consumers = estate.consumers(CURRENT_PERIOD)
  const openId = view.demand ?? null
  const open = openId === null ? null : (consumers.find((useCase) => useCase.id === openId) ?? null)

  /**
   * What is being added and taken away, held in the component. It is a
   * proposal being composed rather than a finding, and a half-drafted change is
   * not something anybody sends to a colleague — the report being changed is in
   * the address, which is the part that is.
   */
  const [added, setAdded] = useState<string[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [picking, setPicking] = useState('')

  if (open === null) {
    return (
      <section className="change" data-testid="delta-flow">
        <header className="change__head">
          <h1 className="list__title">Change a report that exists</h1>
          <hr className="list__rule" />
          <p className="list__caption">
            The path that carries the volume. Pick the report, say what is being added or dropped, and the environment
            says what stays exactly as it was — which is the answer that makes this cheap, and the one nobody can give
            today without redoing the intake to find out.
          </p>
        </header>

        <div className="change__body">
          <div className="change__panel">
            <h2 className="change__panel-title">Which report</h2>
            <div className="change__chips" data-testid="delta-reports">
              {consumers.map((useCase) => (
                <button
                  className="button button--quiet"
                  type="button"
                  key={useCase.id}
                  onClick={() => onChange({ ...view, demand: useCase.id })}
                >
                  {useCase.name}
                  {useCase.userCreated === true && <span className="tag tag--build">you raised this</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    )
  }

  const delta = estate.deltaFor(open.id, added, removed, CURRENT_PERIOD)
  const existing = estate.requirementsForUseCase(open.id, CURRENT_PERIOD).map((requirement) => requirement.attributeId)
  const candidates = attributes.filter((attribute) => !existing.includes(attribute.id))

  return (
    <section className="change" data-testid="delta-flow">
      <header className="change__head">
        <h1 className="list__title">{open.name}</h1>
        <hr className="list__rule" />
        <p className="list__caption">
          {existing.length} requirements as at {periodLabel(CURRENT_PERIOD)}. {delta?.says}
        </p>
        <div className="change__chips">
          <button className="button button--quiet" type="button" onClick={() => onChange({ ...view, demand: undefined })}>
            Change a different report
          </button>
        </div>
      </header>

      <div className="change__body">
        <section className="change__panel">
          <h2 className="change__panel-title">What is changing</h2>
          <p className="change__lead">
            Add a datum this report does not ask for yet, or drop one it does. Everything below recomputes as you do.
          </p>

          <div className="change__add">
            <select className="arch__select" value={picking} onChange={(event) => setPicking(event.target.value)}>
              <option value="">Add a requirement…</option>
              {candidates.slice(0, 400).map((attribute) => (
                <option value={attribute.id} key={attribute.id}>
                  {attribute.name}
                </option>
              ))}
            </select>
            <button
              className="button"
              type="button"
              disabled={picking === '' || added.includes(picking)}
              onClick={() => {
                setAdded([...added, picking])
                setPicking('')
              }}
            >
              Add it
            </button>
          </div>

          {added.length > 0 && (
            <ul className="change__breaks" data-testid="delta-added">
              {added.map((attributeId) => (
                <li key={attributeId}>
                  <strong>Adding {attributes.find((attribute) => attribute.id === attributeId)?.name}</strong>
                  <button
                    className="button button--quiet"
                    type="button"
                    onClick={() => setAdded(added.filter((id) => id !== attributeId))}
                  >
                    Undo
                  </button>
                </li>
              ))}
            </ul>
          )}

          <h3 className="change__subheading">Drop one it already asks for</h3>
          <div className="change__chips" data-testid="delta-droppable">
            {existing.slice(0, 12).map((attributeId) => (
              <button
                className={removed.includes(attributeId) ? 'button' : 'button button--quiet'}
                type="button"
                key={attributeId}
                aria-pressed={removed.includes(attributeId)}
                onClick={() =>
                  setRemoved(
                    removed.includes(attributeId) ? removed.filter((id) => id !== attributeId) : [...removed, attributeId],
                  )
                }
              >
                {attributes.find((attribute) => attribute.id === attributeId)?.name ?? attributeId}
              </button>
            ))}
          </div>
        </section>

        {/*
          THE LARGE SET, FIRST.

          Leading with what has to be re-examined would make the common case
          look like the expensive one, which is precisely the impression this
          path exists to correct.
        */}
        <section className="change__panel" data-testid="delta-unaffected">
          <h2 className="change__panel-title">What does not have to be redone</h2>
          <p className="change__headline">
            {delta?.unaffected.length ?? 0} of {existing.length} requirements are untouched.
          </p>
          <p className="change__lead">
            Their definitions do not move, their availability answers stand, their sources are unchanged and their
            control regime is what it was. This is the whole reason a change to a report should cost a fraction of
            raising one — and today it costs nearly the same, because producing this list means redoing the intake.
          </p>
          <p className="callout__requires">
            Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'change-view:delta').id} />
            <ToBuild />
          </p>
        </section>

        <section className="change__panel" data-testid="delta-reexamine">
          <h2 className="change__panel-title">What has to be looked at again</h2>
          {delta === null || delta.reexamine.length === 0 ? (
            <p className="change__note">
              Nothing. Either you have not changed anything yet, or what you changed shares no term and no data product
              with anything else this report asks for — which is the cheapest shape a change can have.
            </p>
          ) : (
            <ul className="change__breaks">
              {delta.reexamine.map((row) => (
                <li key={row.attributeId}>
                  <strong>{row.attributeName}</strong>
                  <span className="change__basis-where">{row.why}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {delta !== null && delta.removed.length > 0 && (
          <section className="change__panel" data-testid="delta-removed">
            <h2 className="change__panel-title">What dropping it would actually do</h2>
            <ul className="change__breaks">
              {delta.removed.map((row) => (
                <li key={row.attributeId}>
                  <strong>{row.attributeName}</strong>
                  {row.stillAskedForBy.length === 0 && <span className="tag tag--warn">nobody else asks for it</span>}
                  <span className="change__basis-where">{row.says}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="change__panel" data-testid="delta-downstream">
          <h2 className="change__panel-title">What downstream is affected</h2>
          {delta === null || delta.downstream.length === 0 ? (
            <p className="change__note">
              Nothing downstream moves. Add a requirement above and this fills with the products that would carry it and
              the reports that already read it.
            </p>
          ) : (
            <ul className="change__breaks">
              {delta.downstream.map((row) => (
                <li key={`${row.kind}-${row.id}`}>
                  <strong>{row.name}</strong>
                  {row.regulatory && <span className="tag tag--warn">regulatory</span>}
                  <span className="change__basis-where">{row.why}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  )
}
