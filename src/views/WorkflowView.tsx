import { useState } from 'react'
import {
  activityNumber,
  content,
  nextActivity,
  roleById,
  stepForActivity,
  workflowActivities,
} from '../content'
import type { AgentRowAction, WorkflowActivity } from '../content'
import { ActivityPanel, type ActivityHandlers } from '../components/ActivityPanel'
import { PersonaAvatar } from '../components/PersonaAvatar'
import { Spark } from '../components/Spark'
import type { SessionState } from '../session/types'
import {
  activityState,
  addRow,
  answerRow,
  approveReview,
  editRow,
  markRow,
  requestReview,
  runActivity,
  setImport,
  setSelection,
  setText,
  withActivityState,
} from '../session/workflowSession'

/** How long the scripted "working" state stays up. Kept short so a live audience never waits on it. */
const RUN_DELAY_MS = 350

interface Props {
  session: SessionState
  onSession: (next: SessionState) => void
}

/**
 * The product as it would run inside the bank: the official six change steps,
 * each holding the activities people actually do inside it, each activity
 * carrying its full anatomy.
 *
 * The one thing this screen exists to show is the handover. A request does
 * not get faster because one analyst gets faster — it crosses four desks, and
 * every crossing costs days. So approval here is not a state flag: the
 * request visibly leaves, it lands in somebody else's queue, and the person
 * you are changes with it.
 */
export function WorkflowView({ session, onSession }: Props) {
  const { context, steps } = content.workflow
  const [activityId, setActivityId] = useState(workflowActivities[0]!.id)
  const [runningId, setRunningId] = useState<string | null>(null)
  const [justHandedOn, setJustHandedOn] = useState<string | null>(null)

  const activity = workflowActivities.find((a) => a.id === activityId)!
  const step = stepForActivity(activity.id)
  const next = nextActivity(activity.id)
  const state = activityState(session, activity)
  const person = roleById(activity.performedBy)
  const nextPerson = next === null ? null : roleById(next.performedBy)
  const changesHands = next !== null && next.performedBy !== activity.performedBy

  function go(target: WorkflowActivity) {
    setActivityId(target.id)
    setJustHandedOn(null)
  }

  function update(change: Parameters<typeof withActivityState>[2]) {
    onSession(withActivityState(session, activity, change))
  }

  const handlers: ActivityHandlers = {
    onToggleOption: (inputId, optionId, multiple) =>
      update((current) => setSelection(current, inputId, optionId, multiple)),
    onText: (inputId, value) => update((current) => setText(current, inputId, value)),
    onImport: (inputId, fileName) => update((current) => setImport(current, inputId, fileName)),
    onRun: () => {
      setRunningId(activity.id)
      setTimeout(() => {
        onSession(withActivityState(session, activity, runActivity))
        setRunningId(null)
      }, RUN_DELAY_MS)
    },
    onMarkRow: (rowId: string, action: AgentRowAction) => update((current) => markRow(current, rowId, action)),
    onEditRow: (rowId, proposal) => update((current) => editRow(current, rowId, proposal)),
    onAnswerRow: (rowId, answer) => update((current) => answerRow(current, rowId, answer)),
    onAddRow: (label, proposal) =>
      update((current) =>
        addRow(current, { id: `${activity.id}-by-hand-${current.added.length + 1}`, label, proposal }),
      ),
    onRequestReview: () => update(requestReview),
    onApprove: () => {
      update(approveReview)
      setJustHandedOn(activity.id)
    },
  }

  const handedOn = justHandedOn === activity.id

  return (
    <div className="abn-workflow">
      <div className="abn-workflow__header">
        <span className="abn-kicker">{context.contextLabel}</span>
        <h1 className="abn-workflow__title">{context.productName}</h1>
        <hr className="abn-gold-line" />
      </div>

      <div className="abn-workflow__context">
        <div>
          <span className="abn-kicker">Request</span>
          <span className="abn-workflow__context-value">{context.request}</span>
        </div>
        <div>
          <span className="abn-kicker">Scope</span>
          <span className="abn-workflow__context-value abn-workflow__context-value--muted">{context.scope}</span>
        </div>
        <div>
          <span className="abn-kicker">Raised</span>
          <span className="abn-workflow__context-value abn-workflow__context-value--muted">{context.raisedBy}</span>
        </div>
        <div>
          <span className="abn-kicker">Regulatory deadline</span>
          <span className="abn-workflow__context-value abn-workflow__context-value--muted">{context.deadline}</span>
        </div>
      </div>

      {/* The persona chip. It changes at every handover, and that change is the
          argument the demo exists to make. */}
      <div className="abn-whoami" data-testid="abn-whoami">
        <PersonaAvatar persona={person.persona} size={38} />
        <div className="abn-whoami__identity">
          <span className="abn-kicker">On this activity you are</span>
          <span className="abn-whoami__name">{person.persona.name}</span>
          <span className="abn-whoami__job">
            {person.persona.jobTitle} · {person.persona.department}
          </span>
        </div>
      </div>

      <nav aria-label="The six change steps" className="abn-workflow__rail">
        <ol className="abn-workflow__rail-list">
          {steps.map((s) => {
            const status = s.number < step.number ? 'passed' : s.number === step.number ? 'current' : 'ahead'
            return (
              <li key={s.number} className="abn-workflow__rail-item">
                <button
                  type="button"
                  onClick={() => go(s.activities[0]!)}
                  aria-current={s.number === step.number ? 'step' : undefined}
                  data-status={status}
                  className="abn-workflow__rail-step"
                >
                  <span className="abn-workflow__rail-number">
                    Step {s.number}
                    {s.activities.some((a) => a.agents.length > 0) && <Spark size={12} />}
                  </span>{' '}
                  <span className="abn-workflow__rail-title">{s.title}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      <div className="abn-workflow__body">
        <div className="abn-workflow__step-head">
          <span className="abn-kicker">
            Step {step.number} of {steps.length} · Responsible {step.responsible}
          </span>
          <h2 className="abn-workflow__step-title">{step.title}</h2>
        </div>

        <div className="abn-workflow__arrives">
          <span className="abn-kicker">What arrives at this step</span>
          <p>{step.arrives}</p>
        </div>

        <div className="abn-workflow__activities" role="group" aria-label="Activities inside this step">
          {step.activities.map((a) => (
            <button
              key={a.id}
              type="button"
              className="abn-workflow__activity-tab"
              aria-pressed={a.id === activity.id}
              onClick={() => go(a)}
            >
              <span className="abn-workflow__activity-number">{activityNumber(a)}</span>
              <span className="abn-workflow__activity-title">{a.title}</span>
              {a.agents.length === 0 && <span className="abn-pill abn-workflow__activity-noagent">No agent</span>}
            </button>
          ))}
        </div>

        <ActivityPanel
          activity={activity}
          state={state}
          next={next}
          isRunning={runningId === activity.id}
          handlers={handlers}
        />

        {handedOn && (
          <div className="abn-handover" role="status" data-testid="abn-handover">
            {nextPerson === null ? (
              <>
                <span className="abn-kicker abn-handover__kicker">Signed off</span>
                <p className="abn-handover__text">
                  {context.request} is delivered and signed off. Nobody is holding it any more — this is the end of the
                  chain.
                </p>
              </>
            ) : changesHands ? (
              <>
                <span className="abn-kicker abn-handover__kicker">Handed on</span>
                <p className="abn-handover__text">
                  {context.request} leaves {person.persona.name}&apos;s desk and lands in{' '}
                  <b>{nextPerson.persona.name}</b>&apos;s queue — {nextPerson.name}. One more item on a desk that
                  already has its own.
                </p>
                <button type="button" className="abn-btn abn-btn--primary" onClick={() => go(next!)}>
                  Continue as {nextPerson.persona.name} &rarr;
                </button>
              </>
            ) : (
              // Not every approval is a handover, and pretending otherwise
              // would cheapen the ones that are. Here the work stays on the
              // same desk — which is precisely why it costs no days.
              <>
                <span className="abn-kicker abn-handover__kicker">Stays on this desk</span>
                <p className="abn-handover__text">
                  Approved, and {context.request} does not move: <b>{next!.title}</b> is {person.persona.name}&apos;s
                  too. No queue, no wait — the days go on the crossings, not on the work.
                </p>
                <button type="button" className="abn-btn abn-btn--primary" onClick={() => go(next!)}>
                  Continue to {next!.title} &rarr;
                </button>
              </>
            )}
          </div>
        )}

        <div className="abn-workflow__nav">
          <button
            type="button"
            className="abn-workflow__nav-back"
            disabled={workflowActivities[0]!.id === activity.id}
            onClick={() => go(workflowActivities[workflowActivities.indexOf(activity) - 1]!)}
          >
            &larr; Previous activity
          </button>
          <button
            type="button"
            className="abn-workflow__nav-next"
            disabled={next === null}
            onClick={() => go(next!)}
          >
            Continue &rarr;
          </button>
        </div>
      </div>

      <p className="abn-workflow__sim-note">
        Prototype — agent output is prepared in advance; no language model is called, and an imported file is not read.
      </p>
    </div>
  )
}
