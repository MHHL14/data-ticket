import type { ViewState } from '../../routes'
import { CURRENT_PERIOD, periodLabel } from '../../model/periods'
import { Queue } from '../../ui/Queue'
import { useSession } from '../../ui/SessionContext'
import { capabilityAt, ToBuild} from '../../ui/ObjectDrawer'
import { AgentName } from '../../ui/icons'
import { touchpoints } from './changeTouchpoints'

/**
 * THE CHAIN BACKWARDS.
 *
 * A supplier gives notice, or an entity falls away, and the estate is asked a
 * question it is not shaped to answer: what does this reach? Every other screen
 * here runs from demand towards data. This one runs the other way, and it is
 * the path that proves the estate is not a straight line — one register turns
 * out to sit under four products, two consumer data sets and nine reports, and
 * nobody could have said so from any single screen.
 *
 * **Impact first, and the order is not a preference.** A repair proposed before
 * the blast radius is drawn is a fix for something nobody has established: it
 * gets agreed with whoever is in the room, and the report that was not in the
 * room finds out in production. So this screen will not offer a repair until it
 * has said what is affected and how much of it is regulatory — which is the
 * field that decides whether this is a conversation or an incident.
 *
 * **The walk is the lineage graph's.** Direction as an argument, from
 * `derive/lineage.ts`, not a second traversal written here. Two traversals of
 * one graph would eventually disagree, and a chain that says two different
 * things on two screens is worth less than no chain at all.
 */

export function SourceChangeFlow({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const { estate } = useSession()

  const origins = estate.impactOrigins(CURRENT_PERIOD)
  const openId = view.demand ?? null
  const open = openId === null ? null : (origins.find((origin) => origin.nodeId === openId) ?? null)

  if (open === null) {
    return (
      <section className="change" data-testid="source-change-flow">
        <header className="change__head">
          <h1 className="list__title">A change at the source</h1>
          <hr className="list__rule" />
          <p className="list__caption">
            Start at the end. Pick the register that is changing or the entity that is falling away, and the environment
            walks forwards from it to everything that depends on it — the attributes, the products, the consumer data
            sets and the reports, with the regulatory ones named. Repair comes after, and not before.
          </p>
        </header>

        <div className="change__body">
          <div className="change__panel">
            <h2 className="change__panel-title">A register of record is changing</h2>
            <div className="change__chips" data-testid="impact-sources">
              {origins
                .filter((origin) => origin.kind === 'source')
                .map((origin) => (
                  <button
                    className="button button--quiet"
                    type="button"
                    key={origin.nodeId}
                    onClick={() => onChange({ ...view, demand: origin.nodeId })}
                  >
                    {origin.name}
                  </button>
                ))}
            </div>
          </div>

          <div className="change__panel">
            <h2 className="change__panel-title">Or an entity is falling away</h2>
            <p className="change__lead">
              The other half of this path, and the one that actually happens: a legal entity is sold, merged or wound
              down, and everything it was sending stops. The question is identical and so is the answer's shape, which
              is the point of the walk taking its direction as an argument.
            </p>
            <div className="change__chips" data-testid="impact-entities">
              {origins
                .filter((origin) => origin.kind === 'entity')
                .map((origin) => (
                  <button
                    className="button button--quiet"
                    type="button"
                    key={origin.nodeId}
                    onClick={() => onChange({ ...view, demand: origin.nodeId })}
                  >
                    {origin.name}
                  </button>
                ))}
            </div>
          </div>
        </div>
      </section>
    )
  }

  const impact = estate.changeImpact(open.nodeId, CURRENT_PERIOD)

  return (
    <section className="change" data-testid="source-change-flow">
      <header className="change__head">
        <h1 className="list__title">{impact.originLabel} is changing</h1>
        <hr className="list__rule" />
        <p className="list__caption">
          Walked forwards through {impact.walked} nodes of the chain as at {periodLabel(CURRENT_PERIOD)}.{' '}
          <strong>{impact.says}</strong>
        </p>
        <div className="change__chips">
          <button className="button button--quiet" type="button" onClick={() => onChange({ ...view, demand: undefined })}>
            Trace something else
          </button>
          <button
            className="button button--quiet"
            type="button"
            onClick={() =>
              onChange({ ...view, destination: 'quality', do: undefined, tab: 'lineage', node: open.nodeId, direction: 'downstream', selected: null })
            }
          >
            See it drawn
          </button>
        </div>
      </header>

      <div className="change__body">
        {/* ------------------------------------------------ impact, first */}
        <section className="change__panel" data-testid="impact">
          <h2 className="change__panel-title">What this reaches</h2>

          {impact.walked === 0 ? (
            <p className="change__note" data-testid="impact-nothing">
              {impact.says}
            </p>
          ) : (
            <>
              <p className="change__headline">
                {impact.regulatoryCount} of the {impact.reports.length} reports affected are a regulatory obligation.
              </p>
              <p className="change__lead">
                That is the field that decides what this is. A change reaching internal steering reports is a
                conversation about a timetable; a change reaching a filing with a date somebody outside the bank set is
                an incident with a deadline attached.
              </p>

              <Layer
                title={`${impact.attributes.length} attributes`}
                lead={`Everything this register or entity is the origin of, as at ${periodLabel(CURRENT_PERIOD)}.`}
                rows={impact.attributes}
              />
              <Layer
                title={`${impact.products.length} data products`}
                lead="Rebuilt every month out of what changes."
                rows={impact.products}
              />
              <Layer
                title={`${impact.dataSets.length} consumer data sets`}
                lead="What actually leaves the building, drawn from those products."
                rows={impact.dataSets}
              />
              <Layer
                title={`${impact.reports.length} reports`}
                lead="Counted through the built path and through the extracts nothing models. The second group is the dangerous one: nothing anywhere records that they read this, so nobody thinks to tell them."
                rows={impact.reports}
                showAll
              />

              <p className="callout__requires">
                Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'change-view:source-change').id} />
                <ToBuild />
              </p>
            </>
          )}
        </section>

        {/* --------------------------------------------- and only then, repair */}
        {impact.repairs.length > 0 && (
          <section className="change__panel" data-testid="impact-repairs">
            <h2 className="change__panel-title">And only then, the repair</h2>
            <p className="change__lead">
              Forwards, in the order it has to happen: somewhere else for the datum to come from, the agreement that
              says who sends it, the derivations computed on top of it, and a window agreed with whoever files on it.
              None of it is signed here.
            </p>
            <Queue
              period={CURRENT_PERIOD}
              entries={impact.repairs.map((repair, index) => ({
                id: `repair-${index}`,
                what: repair.what,
                waitingOn: repair.waitingOn,
                status: 'requested' as const,
                says: repair.because,
                /*
                  Raised at the close the impact was read at, which is what these
                  are: a repair that follows from a change assessed at this
                  month. They have waited no time yet, and the queue says so
                  rather than dating them from nowhere.
                */
                raisedAt: CURRENT_PERIOD,
                /*
                  In order, forwards. Each step of a repair holds up every step
                  after it, and that is the whole reason the list is ordered
                  rather than grouped.
                */
                blocking:
                  index === impact.repairs.length - 1
                    ? 'The last step. Everything above it has to have happened first, and nothing waits behind it.'
                    : `The ${impact.repairs.length - index - 1} ${impact.repairs.length - index - 1 === 1 ? 'step' : 'steps'} after it: ${impact.repairs
                        .slice(index + 1)
                        .map((later) => later.what)
                        .join(' · ')}.`,
              }))}
              empty="Nothing to repair."
            />
          </section>
        )}
      </div>
    </section>
  )
}

/**
 * One layer of the blast radius.
 *
 * The count is the finding and the list is the evidence for it, which is why
 * the list is folded away past a dozen rows: a hundred and forty-three
 * attributes printed in full is not a stronger answer than the number, it is a
 * wall a reader scrolls past to reach the reports — and the reports are what
 * they came for. The reports themselves are never folded, however many there
 * are, because that list is the answer rather than the working.
 */
const SHOWN = 12

function Layer({
  title,
  lead,
  rows,
  showAll,
}: {
  title: string
  lead: string
  rows: readonly { id: string; name: string; regulatory: boolean; throughAnExtract?: boolean }[]
  showAll?: boolean
}) {
  const first = showAll === true ? rows : rows.slice(0, SHOWN)
  const rest = rows.length - first.length

  return (
    <section className="change__gap">
      <h3 className="change__subheading">{title}</h3>
      <p className="change__note">{lead}</p>
      {rows.length === 0 ? (
        <p className="change__note">
          <span className="table__none">None as at {periodLabel(CURRENT_PERIOD)}.</span>
        </p>
      ) : (
        <>
          <ul className="change__breaks">
            {first.map((row) => (
              <li key={row.id}>
                {row.name}
                {row.regulatory && <span className="tag tag--warn">regulatory</span>}
                {row.throughAnExtract === true && <span className="tag tag--bad">through an extract</span>}
              </li>
            ))}
          </ul>
          {rest > 0 && (
            <details className="findings">
              <summary className="findings__summary">and {rest} more</summary>
              <ul className="change__breaks">
                {rows.slice(SHOWN).map((row) => (
                  <li key={row.id}>{row.name}</li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  )
}
