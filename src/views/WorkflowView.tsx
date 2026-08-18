import { useState } from 'react'
import { content, AGENT_ROW_ACTIONS } from '../content'
import type { AgentRowAction, WorkflowRow as WorkflowRowData, WorkflowStep } from '../content'

/** How long the scripted "working" state stays up before Run reveals its output. Facilitator-paced everywhere else — this is the one timer in the screen, kept short so a live audience never waits on it. */
const RUN_DELAY_MS = 350

const ACTION_LABEL: Record<AgentRowAction, string> = {
  accept: 'Accept',
  adjust: 'Adjust',
  reject: 'Reject',
}

/**
 * The mockup's robot mark, inlined as SVG rather than a shared <symbol> def —
 * this is the only screen that needs it, and several copies at different
 * sizes are cheaper than wiring up a symbol sprite for one glyph.
 */
function RobotMark({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="abn-workflow__bot">
      <rect x="4.5" y="8" width="15" height="11" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="9.3" cy="13" r="1.5" fill="currentColor" />
      <circle cx="14.7" cy="13" r="1.5" fill="currentColor" />
      <path d="M9.6 16.4h4.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M12 4.4v3.6M2.6 11.4v4.2M21.4 11.4v4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="3.3" r="1.5" fill="currentColor" />
    </svg>
  )
}

interface RowProps {
  row: WorkflowRowData
  agentName: string
  action: AgentRowAction | null
  onAction: (action: AgentRowAction) => void
  displayedProposal: string
  isEditing: boolean
  draftEdit: string
  onDraftChange: (value: string) => void
  onSaveEdit: () => void
  onCancelEdit: () => void
  answer: string
  onAnswerChange: (value: string) => void
}

const CHECK_RESULT_LABEL: Record<string, string> = {
  pass: 'Pass',
  deviation: 'Deviation',
  anomaly: 'Anomaly flagged',
  'not-applicable': 'Not applicable',
}

function WorkflowRowView({
  row,
  agentName,
  action,
  onAction,
  displayedProposal,
  isEditing,
  draftEdit,
  onDraftChange,
  onSaveEdit,
  onCancelEdit,
  answer,
  onAnswerChange,
}: RowProps) {
  return (
    <article data-testid={`abn-workflow-row-${row.id}`} className="abn-agent-screen__row" data-uncertain={row.uncertainty !== undefined}>
      <div className="abn-agent-screen__row-head">
        {row.entity && <span className="abn-pill abn-agent-screen__responsible-pill">{row.entity}</span>}
        <h3 className="abn-agent-screen__row-label">{row.label}</h3>
      </div>

      {isEditing ? (
        <div className="abn-workflow__edit">
          <label htmlFor={`abn-workflow-edit-${row.id}`} className="abn-kicker abn-workflow__edit-label">
            Overwrite the proposal
          </label>
          <textarea
            id={`abn-workflow-edit-${row.id}`}
            aria-label={`Overwrite the proposal for ${row.label}`}
            className="abn-workflow__edit-field"
            value={draftEdit}
            onChange={(e) => onDraftChange(e.target.value)}
            rows={2}
          />
          <div className="abn-workflow__edit-actions">
            <button type="button" className="abn-workflow__edit-save" onClick={onSaveEdit}>
              Save
            </button>
            <button type="button" className="abn-workflow__edit-cancel" onClick={onCancelEdit}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p className="abn-agent-screen__row-proposal">{displayedProposal}</p>
      )}

      {row.checks && row.checks.length > 0 && (
        <ul className="abn-agent-screen__checks">
          {row.checks.map((check) => (
            <li key={check.name} className="abn-agent-screen__check" data-result={check.result}>
              <span className="abn-pill abn-agent-screen__check-pill" data-result={check.result}>
                {CHECK_RESULT_LABEL[check.result] ?? check.result}
              </span>
              <div>
                <p className="abn-agent-screen__check-name">{check.name}</p>
                <p className="abn-agent-screen__check-detail">{check.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {row.contradictingCandidate !== undefined && (
        <div className="abn-agent-screen__contradiction">
          <span className="abn-kicker abn-agent-screen__contradiction-kicker">Contradicting candidate</span>
          <p className="abn-agent-screen__contradiction-text">{row.contradictingCandidate}</p>
        </div>
      )}

      {row.deliveryAgreementChange !== undefined && (
        <div className="abn-agent-screen__delivery-change">
          <span className="abn-kicker">Draft change to the delivery agreement</span>
          <p className="abn-agent-screen__delivery-change-text">{row.deliveryAgreementChange}</p>
        </div>
      )}

      <div className="abn-agent-screen__reasoning">
        <span className="abn-kicker">Based on</span>
        <p className="abn-agent-screen__reasoning-text">{row.reasoning}</p>
      </div>

      <p className="abn-workflow__row-byline">
        <RobotMark size={13} />
        {agentName}
      </p>

      {row.uncertainty !== undefined && (
        <div className="abn-agent-screen__uncertainty">
          <span className="abn-kicker abn-agent-screen__uncertainty-kicker">Open question</span>
          <p className="abn-agent-screen__uncertainty-text">{row.uncertainty}</p>
          <label htmlFor={`abn-workflow-answer-${row.id}`} className="abn-kicker abn-workflow__answer-label">
            Your answer
          </label>
          <input
            id={`abn-workflow-answer-${row.id}`}
            aria-label="Your answer"
            className="abn-workflow__answer-field"
            value={answer}
            onChange={(e) => onAnswerChange(e.target.value)}
            placeholder="Answer this before the row can be approved"
          />
        </div>
      )}

      <div className="abn-agent-screen__actions" role="group" aria-label="Your decision on this row">
        {AGENT_ROW_ACTIONS.map((a) => (
          <button
            key={a}
            type="button"
            data-action={a}
            aria-pressed={action === a}
            onClick={() => onAction(a)}
            className="abn-agent-screen__action-btn"
          >
            {ACTION_LABEL[a]}
          </button>
        ))}
      </div>
    </article>
  )
}

/**
 * The product as it would run inside the bank — ten steps, walked forwards
 * and back, each one showing either the named agents that work on it (with
 * a build status, since none of them exist yet) or the plain statement that
 * no agent works there and why. Nothing here is persisted: this is a demo
 * that starts clean every time, so all state below is local to the
 * component rather than routed through the session store.
 */
export function WorkflowView() {
  const steps = content.workflow.steps
  const [currentStepNumber, setCurrentStepNumber] = useState(1)
  const [ranSteps, setRanSteps] = useState<Set<number>>(new Set())
  const [runningStepNumber, setRunningStepNumber] = useState<number | null>(null)
  const [rowActions, setRowActions] = useState<Record<string, AgentRowAction | null>>({})
  const [rowEdits, setRowEdits] = useState<Record<string, string>>({})
  const [editingRowId, setEditingRowId] = useState<string | null>(null)
  const [draftEdit, setDraftEdit] = useState('')
  const [rowAnswers, setRowAnswers] = useState<Record<string, string>>({})
  const [reviewerNotes, setReviewerNotes] = useState<Record<number, string>>({})
  const [approvedSteps, setApprovedSteps] = useState<Set<number>>(new Set())

  const step = steps.find((s) => s.number === currentStepNumber)!
  const hasRun = ranSteps.has(step.number)
  const isWorking = runningStepNumber === step.number

  function goToStep(number: number) {
    setCurrentStepNumber(number)
  }

  function runStep(target: WorkflowStep) {
    setRunningStepNumber(target.number)
    setTimeout(() => {
      setRanSteps((prev) => new Set(prev).add(target.number))
      setRunningStepNumber(null)
    }, RUN_DELAY_MS)
  }

  function setAction(rowId: string, action: AgentRowAction) {
    setRowActions((prev) => ({ ...prev, [rowId]: prev[rowId] === action ? null : action }))
  }

  function chooseAction(row: WorkflowRowData, action: AgentRowAction) {
    const wasPressed = rowActions[row.id] === action
    setAction(row.id, action)
    if (action === 'adjust') {
      if (wasPressed) {
        setEditingRowId(null)
      } else {
        setEditingRowId(row.id)
        setDraftEdit(rowEdits[row.id] ?? row.proposal)
      }
    } else if (editingRowId === row.id) {
      setEditingRowId(null)
    }
  }

  function saveEdit(rowId: string) {
    setRowEdits((prev) => ({ ...prev, [rowId]: draftEdit }))
    setEditingRowId(null)
  }

  function cancelEdit() {
    setEditingRowId(null)
  }

  const agentNameById = new Map(step.agents.map((a) => [a.id, a.name]))
  const { context } = content.workflow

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

      <nav aria-label="The ten-step workflow" className="abn-workflow__rail">
        <ol className="abn-workflow__rail-list">
          {steps.map((s) => {
            const status = s.number < currentStepNumber ? 'passed' : s.number === currentStepNumber ? 'current' : 'ahead'
            return (
              <li key={s.number} className="abn-workflow__rail-item">
                <button
                  type="button"
                  onClick={() => goToStep(s.number)}
                  aria-current={s.number === currentStepNumber ? 'step' : undefined}
                  data-status={status}
                  className="abn-workflow__rail-step"
                >
                  <span className="abn-workflow__rail-number">
                    Step {s.number}
                    {s.agents.length > 0 && <RobotMark size={12} />}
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
            Step {step.number} of {steps.length}
          </span>
          <h2 className="abn-workflow__step-title">{step.title}</h2>
          <p className="abn-workflow__step-owned">
            Responsible <b>{step.responsible}</b> · Accountable <b>{step.accountable}</b> · Reviewer <b>{step.reviewer}</b>
          </p>
        </div>

        <div className="abn-workflow__arrives">
          <span className="abn-kicker">What arrives here</span>
          <p>{step.arrives}</p>
        </div>

        {step.stats && step.stats.length > 0 && (
          <div className="abn-agent-screen__portfolio" aria-label="Figures for this step">
            <dl className="abn-agent-screen__portfolio-grid">
              {step.stats.map((stat) => (
                <div key={stat.label}>
                  <dt>{stat.label}</dt>
                  <dd>{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {step.agents.length > 0 ? (
          <>
            <div className="abn-workflow__crew">
              <span className="abn-kicker">Agents on this step</span>
              {step.agents.map((agent) => (
                <span key={agent.id} className="abn-workflow__agent-chip">
                  <RobotMark size={16} />
                  <span className="abn-workflow__agent-chip-name">{agent.name}</span>
                  <span className="abn-pill abn-workflow__agent-chip-status" data-status={agent.status}>
                    {agent.status === 'to-build' ? 'To build' : 'Live'}
                  </span>
                </span>
              ))}
            </div>

            {!hasRun && !isWorking && (
              <div className="abn-workflow__run-wrap">
                <button type="button" className="abn-workflow__run-btn" onClick={() => runStep(step)}>
                  <RobotMark size={18} /> Run
                </button>
                {step.runningLabel && <p className="abn-workflow__run-hint">{step.runningLabel}</p>}
              </div>
            )}

            {isWorking && (
              <div className="abn-workflow__working" role="status">
                <RobotMark size={18} />
                <p>{step.runningLabel ?? 'Working…'}</p>
              </div>
            )}

            {hasRun && (
              <div className="abn-agent-screen__rows" data-testid={`abn-workflow-output-${step.number}`}>
                {step.rows.map((row) => (
                  <WorkflowRowView
                    key={row.id}
                    row={row}
                    agentName={agentNameById.get(row.agentId) ?? row.agentId}
                    action={rowActions[row.id] ?? null}
                    onAction={(action) => chooseAction(row, action)}
                    displayedProposal={rowEdits[row.id] ?? row.proposal}
                    isEditing={editingRowId === row.id}
                    draftEdit={draftEdit}
                    onDraftChange={setDraftEdit}
                    onSaveEdit={() => saveEdit(row.id)}
                    onCancelEdit={cancelEdit}
                    answer={rowAnswers[row.id] ?? ''}
                    onAnswerChange={(value) => setRowAnswers((prev) => ({ ...prev, [row.id]: value }))}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="abn-workflow__no-agent">
            <span className="abn-kicker abn-workflow__no-agent-kicker">No agent works on this step</span>
            <p className="abn-workflow__no-agent-text">{step.noAgentReason}</p>
          </div>
        )}

        <div className="abn-workflow__gate">
          <span className="abn-kicker abn-workflow__gate-kicker">
            {step.number === steps.length ? 'Sign-off' : 'Review'}
          </span>
          <p className="abn-workflow__gate-text">{step.humanDecision}</p>
          <div className="abn-workflow__gate-actions">
            <button
              type="button"
              aria-pressed={approvedSteps.has(step.number)}
              onClick={() =>
                setApprovedSteps((prev) => {
                  const next = new Set(prev)
                  if (next.has(step.number)) next.delete(step.number)
                  else next.add(step.number)
                  return next
                })
              }
              className="abn-workflow__gate-approve"
            >
              {step.number === steps.length ? 'Sign off and submit' : 'Approve'}
            </button>
            <input
              className="abn-workflow__gate-note"
              placeholder="Note for the record — optional"
              value={reviewerNotes[step.number] ?? ''}
              onChange={(e) => setReviewerNotes((prev) => ({ ...prev, [step.number]: e.target.value }))}
              aria-label="Note for the record"
            />
          </div>
        </div>

        <div className="abn-workflow__nav">
          <button
            type="button"
            className="abn-workflow__nav-back"
            disabled={step.number === 1}
            onClick={() => goToStep(step.number - 1)}
          >
            ← Previous step
          </button>
          <button
            type="button"
            className="abn-workflow__nav-next"
            disabled={step.number === steps.length}
            onClick={() => goToStep(step.number + 1)}
          >
            Continue →
          </button>
        </div>
      </div>

      <p className="abn-workflow__sim-note">
        Prototype — agent output is prepared in advance; no language model is called.
      </p>
    </div>
  )
}
