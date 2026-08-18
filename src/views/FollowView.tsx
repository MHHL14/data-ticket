import { useState } from 'react'
import {
  changeSteps,
  content,
  followedRequests,
  requestLabel,
  requestTriggers,
  roleById,
  stepCount,
  stepFor,
  triggerScopeNote,
} from '../content'
import type { RequestTriggerId, Role } from '../content'
import { PersonaBar } from '../components/PersonaBar'
import { PersonaAvatar } from '../components/PersonaAvatar'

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
const firstStep = changeSteps[0]!
const lastStep = changeSteps[changeSteps.length - 1]!

/**
 * The requester's screen. She raises a request, and then it disappears into
 * a chain she cannot see into — so this screen is not a work queue but a
 * departures board: what did I ask for, where is it now, and who is holding
 * it.
 *
 * Raising a new request is the one action on the screen and is therefore the
 * loudest thing on it. Three ways in, and only three: a change in regulation
 * does not start here, and rather than hide that the screen says so under
 * the buttons, because a facilitator will be asked about it within a minute
 * of showing this.
 */
export function FollowView({ role, onSwitchRole, onOpenWalkthrough }: Props) {
  const [chosenTrigger, setChosenTrigger] = useState<RequestTriggerId | null>(null)

  return (
    <div className="abn-follow">
      <PersonaBar role={role} onSwitchRole={onSwitchRole} />

      <main className="abn-follow__main">
        <span className="abn-kicker">{role.name}</span>
        <h1 className="abn-follow__title">Your requests</h1>
        <p className="abn-follow__lead">{role.accountableFor}</p>

        <section className="abn-follow__new" aria-labelledby="abn-follow-new-heading">
          <h2 className="abn-follow__new-title" id="abn-follow-new-heading">
            New request
          </h2>
          <p className="abn-follow__new-lead">What kind of change is this?</p>

          <ul className="abn-follow__triggers" aria-label="How a new request starts">
            {requestTriggers.map((trigger) => (
              <li key={trigger.id}>
                <button
                  type="button"
                  className="abn-follow__trigger"
                  aria-pressed={chosenTrigger === trigger.id}
                  onClick={() => setChosenTrigger(trigger.id)}
                >
                  <span className="abn-follow__trigger-label">{trigger.label}</span>
                  <span className="abn-follow__trigger-text">{trigger.description}</span>
                </button>
              </li>
            ))}
          </ul>

          {chosenTrigger !== null && (
            <p className="abn-follow__chosen" role="status">
              {requestTriggers.find((t) => t.id === chosenTrigger)!.label} — it starts at step {firstStep.number},{' '}
              {firstStep.title.toLowerCase()}, where you describe the need in your own words and the first agents go
              and find the definition.
            </p>
          )}

          <p className="abn-follow__scope">{triggerScopeNote}</p>
        </section>

        <h2 className="abn-follow__section">In flight</h2>

        <ul className="abn-follow__list" aria-label="Your requests in flight">
          {followedRequests.map((request) => {
            const step = stepFor(request.stepNumber)
            const holder = roleById(request.withRoleId)
            const trigger = requestTriggers.find((t) => t.id === request.trigger)!
            return (
              <li key={request.id} className="abn-follow__item">
                <div className="abn-follow__item-head">
                  <span className="abn-follow__request">{requestLabel(request.useCaseId)}</span>
                  <span className="abn-follow__trigger-pill">{trigger.label}</span>
                  <span className="abn-follow__wait">{days(request.waitingDays)} at this step</span>
                </div>

                <div className="abn-follow__step">
                  <span className="abn-follow__step-number">Step {step.number}</span>
                  <span className="abn-follow__step-title">{step.title}</span>
                  <span className="abn-follow__of">of {stepCount}</span>
                </div>

                <p className="abn-follow__stuck">{request.stuckOn}</p>

                <div className="abn-follow__holder">
                  <PersonaAvatar persona={holder.persona} size={32} />
                  <span className="abn-follow__holder-text">
                    With <strong>{holder.persona.name}</strong> · {holder.persona.jobTitle}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>

        <p className="abn-follow__closing">
          Nothing comes back to you until step {lastStep.number}, {lastStep.title.toLowerCase()}. Everything between
          is other people&rsquo;s desks — which is why this list moves in weeks rather than days.
        </p>

        <div className="abn-follow__open">
          <button type="button" className="abn-follow__open-button" onClick={onOpenWalkthrough}>
            Follow {requestLabel(walkthrough.id)} step by step &rarr;
          </button>
        </div>
      </main>
    </div>
  )
}
