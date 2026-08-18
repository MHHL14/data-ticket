import {
  changeSteps,
  content,
  governanceLane,
  platformsForStep,
  queueForRole,
  requestLabel,
  requestsInFlight,
  roleById,
  roles,
  stepFor,
  stepsForPlatform,
} from '../content'
import type { Role, UseCase } from '../content'
import { PersonaBar } from '../components/PersonaBar'

interface Props {
  role: Role
  onSwitchRole: () => void
  /** Opens the step-by-step walkthrough on the request it actually follows. */
  onOpenWalkthrough: () => void
}

function days(count: number): string {
  return count === 1 ? '1 day' : `${count} days`
}

const walkthrough = content.useCases.find((useCase) => useCase.isWalkthrough)!

/** The use cases actually moving through the chain, in the order they are stuck. */
function useCasesInFlight(): { useCase: UseCase; waitingDays: number; roleIds: Role['id'][] }[] {
  return requestsInFlight().map((request) => ({
    useCase: content.useCases.find((u) => u.id === request.useCaseId)!,
    waitingDays: request.waitingDays,
    roleIds: request.roleIds,
  }))
}

/**
 * The oversight archetype — a portfolio, deliberately without a task list.
 * Both people who land here are accountable for something that spans the
 * chain rather than sitting on one step of it, and giving either of them a
 * queue would misrepresent the job: neither of them clears work, they both
 * watch whether other people's work is holding up.
 *
 * The two are not the same screen with a different name on it. One set the
 * standard the chain has to meet and watches whether it is being met and
 * whether the trail behind it survives; the other owns the chain itself and
 * watches whether it is moving. So the figures differ, and the panels differ.
 */
export function OversightView({ role, onSwitchRole, onOpenWalkthrough }: Props) {
  const inFlight = useCasesInFlight()
  const requirementTotal = inFlight.reduce((total, r) => total + r.useCase.requirementCount, 0)
  const criticalTotal = inFlight.reduce((total, r) => total + r.useCase.criticalDataElements, 0)
  const withoutRule = inFlight.reduce((total, r) => total + (r.useCase.requirementCount - r.useCase.dqRuleInPlace), 0)
  const longestWait = inFlight.reduce((max, r) => Math.max(max, r.waitingDays), 0)
  const entityCount = walkthrough.entityCoverage.length

  const isGovernance = role.id === 'dcgs'

  return (
    <div className="abn-oversight">
      <PersonaBar role={role} onSwitchRole={onSwitchRole} />

      <main className="abn-oversight__main">
        <span className="abn-kicker">{role.name}</span>
        <h1 className="abn-oversight__title">{isGovernance ? 'Standard and trail' : 'The chain'}</h1>
        <p className="abn-oversight__lead">{role.watches}</p>

        <ul className="abn-stats" aria-label="The portfolio at a glance">
          <li className="abn-stat">
            <span className="abn-stat__label">Requests in the chain</span>
            <span className="abn-stat__value">{inFlight.length}</span>
            <span className="abn-stat__sub">moving at the same time</span>
          </li>
          <li className="abn-stat">
            <span className="abn-stat__label">Data requirements</span>
            <span className="abn-stat__value">{requirementTotal}</span>
            <span className="abn-stat__sub">across those requests</span>
          </li>
          {isGovernance ? (
            <>
              <li className="abn-stat">
                <span className="abn-stat__label">Critical data elements</span>
                <span className="abn-stat__value">{criticalTotal}</span>
                <span className="abn-stat__sub">each one needs a control</span>
              </li>
              <li className="abn-stat abn-stat--hot">
                <span className="abn-stat__label">No quality rule yet</span>
                <span className="abn-stat__value">{withoutRule}</span>
                <span className="abn-stat__sub">requirements running unchecked</span>
              </li>
            </>
          ) : (
            <>
              <li className="abn-stat">
                <span className="abn-stat__label">Delivering entities</span>
                <span className="abn-stat__value">{entityCount}</span>
                <span className="abn-stat__sub">coverage differs per entity</span>
              </li>
              <li className="abn-stat abn-stat--hot">
                <span className="abn-stat__label">Longest wait</span>
                <span className="abn-stat__value">
                  {longestWait}
                  <span className="abn-stat__unit">days</span>
                </span>
                <span className="abn-stat__sub">on one desk, on one request</span>
              </li>
            </>
          )}
        </ul>

        {isGovernance ? (
          <>
            <section className="abn-oversight__panel" aria-labelledby="abn-oversight-quality">
              <h2 className="abn-oversight__panel-title" id="abn-oversight-quality">
                Are the quality requirements being met?
              </h2>
              <table className="abn-oversight__table">
                <thead>
                  <tr>
                    <th scope="col">Request</th>
                    <th scope="col">Requirements</th>
                    <th scope="col">Critical</th>
                    <th scope="col">Rule in place</th>
                    <th scope="col">No rule yet</th>
                  </tr>
                </thead>
                <tbody>
                  {inFlight.map(({ useCase }) => (
                    <tr key={useCase.id}>
                      <th scope="row">{requestLabel(useCase.id)}</th>
                      <td>{useCase.requirementCount}</td>
                      <td>{useCase.criticalDataElements}</td>
                      <td>{useCase.dqRuleInPlace}</td>
                      <td data-gap="true">{useCase.requirementCount - useCase.dqRuleInPlace}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="abn-oversight__panel-note">
                You set these requirements inside step {stepFor(1).number}, {stepFor(1).title.toLowerCase()}. They are
                run inside step {stepFor(4).number}, by {roleById('common-data-integration').persona.name} — this
                screen tells you whether the standard held, not whether the checks were executed.
              </p>
            </section>

            <section className="abn-oversight__panel" aria-labelledby="abn-oversight-lineage">
              <h2 className="abn-oversight__panel-title" id="abn-oversight-lineage">
                Where the trail is written, and where it breaks
              </h2>
              <ul className="abn-oversight__trail">
                {changeSteps.map((step) => {
                  const writes = platformsForStep(step.number, 'writes')
                  const writesProvenance = writes.some((p) => p.id === 'provenance-log')
                  const writesLineage = writes.some((p) => p.id === 'lineage-graph')
                  return (
                    <li
                      key={step.id}
                      className="abn-oversight__trail-step"
                      data-recorded={writesProvenance || writesLineage}
                    >
                      <span className="abn-oversight__trail-number">{String(step.number).padStart(2, '0')}</span>
                      <span className="abn-oversight__trail-title">{step.title}</span>
                      <span className="abn-oversight__trail-writes">{writes.map((p) => p.name).join(' · ')}</span>
                    </li>
                  )
                })}
              </ul>
              <p className="abn-oversight__panel-note">
                Every step that records what was decided writes to the provenance log, which does not exist yet — so
                each of them is a place where the trail is reconstructed by hand today. The chain lands as lineage at
                steps {stepsForPlatform('lineage-graph', 'writes').join(' and ')}, and is read back at step{' '}
                {stepsForPlatform('lineage-graph', 'reads').join(', ')}. The {governanceLane.title.toLowerCase()} runs
                underneath all {changeSteps.length}; it is not a step of its own.
              </p>
            </section>
          </>
        ) : (
          <>
            <section className="abn-oversight__panel" aria-labelledby="abn-oversight-flight">
              <h2 className="abn-oversight__panel-title" id="abn-oversight-flight">
                Where each request is sitting
              </h2>
              <ul className="abn-oversight__flight">
                {inFlight.map(({ useCase, waitingDays, roleIds }) => (
                  <li key={useCase.id} className="abn-oversight__flight-item">
                    <span className="abn-oversight__flight-request">{requestLabel(useCase.id)}</span>
                    <span className="abn-oversight__flight-wait">{days(waitingDays)}</span>
                    <span className="abn-oversight__flight-desks">
                      {roleIds.map((id) => roleById(id).persona.name).join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="abn-oversight__panel-note">
                Nothing here is yours to do. It is yours to unblock — every line is somebody else&rsquo;s decision that
                has not been taken yet.
              </p>
            </section>

            <section className="abn-oversight__panel" aria-labelledby="abn-oversight-desks">
              <h2 className="abn-oversight__panel-title" id="abn-oversight-desks">
                Where the queue is building
              </h2>
              <ul className="abn-oversight__desks">
                {roles
                  .filter((r) => r.screen === 'queue')
                  .map((queueRole) => {
                    const items = queueForRole(queueRole.id)
                    const oldest = items[0]!
                    const unstarted = items.filter((item) => item.agentPrepared === null).length
                    return (
                      <li key={queueRole.id} className="abn-oversight__desk">
                        <span className="abn-oversight__desk-name">{queueRole.persona.name}</span>
                        <span className="abn-oversight__desk-role">{queueRole.name}</span>
                        <span className="abn-oversight__desk-count">{items.length} waiting</span>
                        <span className="abn-oversight__desk-oldest">oldest {days(oldest.waitingDays)}</span>
                        <span className="abn-oversight__desk-unstarted">{unstarted} not started</span>
                      </li>
                    )
                  })}
              </ul>
              <p className="abn-oversight__panel-note">
                The items nobody has started on are the ones that have been waiting longest. That is not a capacity
                problem — it is a preparation problem.
              </p>
            </section>
          </>
        )}

        <div className="abn-oversight__open">
          <button type="button" className="abn-oversight__open-button" onClick={onOpenWalkthrough}>
            Open {requestLabel(walkthrough.id)} &rarr;
          </button>
        </div>
      </main>
    </div>
  )
}
