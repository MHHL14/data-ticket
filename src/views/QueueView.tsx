import { content, queueForRole, requestLabel, requestTriggers, stepCount, stepFor, stepsForRole } from '../content'
import type { QueueItem, Role } from '../content'
import { PersonaBar } from '../components/PersonaBar'
import { Spark } from '../components/Spark'

interface Props {
  role: Role
  onSwitchRole: () => void
  /** Opens the step-by-step walkthrough on the request it actually follows. */
  onOpenWalkthrough: () => void
}

function days(count: number): string {
  return count === 1 ? '1 day' : `${count} days`
}

function triggerLabel(id: QueueItem['trigger']): string {
  return requestTriggers.find((t) => t.id === id)!.label
}

const walkthrough = content.useCases.find((useCase) => useCase.isWalkthrough)!

/**
 * The work-queue archetype — four of the seven roles land here. It answers
 * one question on arrival: what is waiting on me, and how long has it been
 * waiting.
 *
 * Two things it deliberately does not do. It does not present the queue as a
 * to-do list to be cleared, because most of what sits here is waiting on
 * somebody else's decision, not on effort. And it does not claim an agent
 * has finished anything: where an agent has run, the row says what was
 * prepared and then says what is still yours. Where nothing has run, it says
 * that too — those are the rows that have been sitting longest, which is the
 * whole argument.
 */
export function QueueView({ role, onSwitchRole, onOpenWalkthrough }: Props) {
  const items = queueForRole(role.id)
  const steps = stepsForRole(role.id)
  const prepared = items.filter((item) => item.agentPrepared !== null)
  const longestWait = items.reduce((max, item) => Math.max(max, item.waitingDays), 0)
  const requestCount = new Set(items.map((item) => item.useCaseId)).size

  return (
    <div className="abn-queue">
      <PersonaBar role={role} onSwitchRole={onSwitchRole} />

      <main className="abn-queue__main">
        <span className="abn-kicker">{role.name}</span>
        <h1 className="abn-queue__title">Your queue</h1>
        <p className="abn-queue__lead">{role.accountableFor}</p>

        <ul className="abn-stats" aria-label="At a glance">
          <li className="abn-stat">
            <span className="abn-stat__label">Waiting on you</span>
            <span className="abn-stat__value">{items.length}</span>
            <span className="abn-stat__sub">across {requestCount} requests</span>
          </li>
          <li className="abn-stat">
            <span className="abn-stat__label">Already prepared</span>
            <span className="abn-stat__value">{prepared.length}</span>
            <span className="abn-stat__sub">an agent has done the groundwork</span>
          </li>
          <li className="abn-stat abn-stat--hot">
            <span className="abn-stat__label">Longest wait</span>
            <span className="abn-stat__value">
              {longestWait}
              <span className="abn-stat__unit">days</span>
            </span>
            <span className="abn-stat__sub">and counting</span>
          </li>
          <li className="abn-stat">
            <span className="abn-stat__label">Your steps</span>
            <span className="abn-stat__value">{steps.length}</span>
            <span className="abn-stat__sub">{steps.map((step) => step.title).join(' · ')}</span>
          </li>
        </ul>

        <h2 className="abn-queue__section">Longest wait first</h2>

        <ul className="abn-queue__list" aria-label="Your queue">
          {items.map((item) => {
            const step = stepFor(item.stepNumber)
            return (
              <li key={item.id} className="abn-queue__item" data-unstarted={item.agentPrepared === null}>
                <div className="abn-queue__item-head">
                  <span className="abn-queue__request">{requestLabel(item.useCaseId)}</span>
                  <span className="abn-queue__trigger">{triggerLabel(item.trigger)}</span>
                  <span className="abn-queue__wait">{days(item.waitingDays)} here</span>
                </div>

                <div className="abn-queue__step">
                  <span className="abn-queue__step-number">
                    Step {step.number} of {stepCount}
                  </span>
                  <span className="abn-queue__step-title">{step.title}</span>
                  <span className="abn-queue__activity">{item.activity}</span>
                </div>

                {item.agentPrepared === null ? (
                  <p className="abn-queue__nothing">Nothing prepared yet.</p>
                ) : (
                  <p className="abn-queue__prepared">
                    <Spark size={13} />
                    <span>{item.agentPrepared}</span>
                  </p>
                )}

                <p className="abn-queue__needs">
                  <span className="abn-kicker abn-queue__needs-label">Needs you</span>
                  {item.needsYou}
                </p>
              </li>
            )
          })}
        </ul>

        <div className="abn-queue__open">
          <p className="abn-queue__open-text">
            Open a request and the step-by-step walkthrough takes over, with a way back to this queue at every point.
          </p>
          <button type="button" className="abn-queue__open-button" onClick={onOpenWalkthrough}>
            Open {requestLabel(walkthrough.id)} &rarr;
          </button>
        </div>
      </main>
    </div>
  )
}
