import { useState } from 'react'
import { AGENT_ROW_ACTIONS, ROW_ATTENTION_LABEL, activityAttentions, activityNumber, activityTabs, platformsForStep, roleById } from '../content'
import type { AgentRowAction, RaciSlot, RowAttention, WorkflowActivity } from '../content'
import type { ActivityState } from '../session/types'
import type { DisplayRow } from '../session/workflowSession'
import { displayRows, filterRows, summarySegments, toCsv } from '../session/workflowSession'
import { ContextInputs } from './ContextInputs'
import { PersonaAvatar } from './PersonaAvatar'
import { Spark } from './Spark'

const ACTION_LABEL: Record<AgentRowAction, string> = {
  accept: 'Accept',
  adjust: 'Adjust',
  reject: 'Reject',
}

const CHECK_RESULT_LABEL: Record<string, string> = {
  pass: 'Pass',
  deviation: 'Deviation',
  anomaly: 'Anomaly flagged',
  'not-applicable': 'Not applicable',
}

export interface ActivityHandlers {
  onToggleOption: (inputId: string, optionId: string, multiple: boolean) => void
  onText: (inputId: string, value: string) => void
  onImport: (inputId: string, fileName: string) => void
  onRun: () => void
  onMarkRow: (rowId: string, action: AgentRowAction) => void
  onEditRow: (rowId: string, proposal: string) => void
  onAnswerRow: (rowId: string, answer: string) => void
  onAddRow: (label: string, proposal: string) => void
  onRequestReview: () => void
  onApprove: () => void
}

interface Props {
  activity: WorkflowActivity
  state: ActivityState
  /** Where this goes once approved. Null at the end of the chain. */
  next: WorkflowActivity | null
  isRunning: boolean
  handlers: ActivityHandlers
}

function RaciEntry({ label, slot }: { label: string; slot: RaciSlot }) {
  const role = slot.roleId === undefined ? null : roleById(slot.roleId)
  return (
    <div className="abn-raci__entry">
      <span className="abn-kicker">{label}</span>
      <span className="abn-raci__role">{slot.name}</span>
      {role !== null && (
        <span className="abn-raci__person">
          <PersonaAvatar persona={role.persona} size={22} />
          {role.persona.name}
        </span>
      )}
    </div>
  )
}

/** Reads from / writes back to — taken straight from the platform map, with what does not exist yet said so. */
function PlatformList({ stepNumber, relation }: { stepNumber: number; relation: 'reads' | 'writes' }) {
  const platforms = platformsForStep(stepNumber, relation)
  return (
    <div className="abn-platforms__side">
      <span className="abn-kicker">{relation === 'reads' ? 'Reads from' : 'Writes back to'}</span>
      <ul className="abn-platforms__list">
        {platforms.map((platform) => (
          <li key={platform.id} className="abn-platforms__item" data-status={platform.status}>
            <span className="abn-platforms__name">{platform.name}</span>
            <span className="abn-pill abn-platforms__status" data-status={platform.status}>
              {platform.status === 'existing' ? 'Exists' : 'To build'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function RowView({
  row,
  agentName,
  handlers,
}: {
  row: DisplayRow
  agentName: string
  handlers: ActivityHandlers
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(row.proposal)

  return (
    <article
      data-testid={`abn-activity-row-${row.id}`}
      className="abn-activity__row"
      data-origin={row.origin}
      data-attention={row.attention}
    >
      <div className="abn-activity__row-head">
        <span className="abn-pill abn-activity__attention" data-attention={row.attention}>
          {ROW_ATTENTION_LABEL[row.attention]}
        </span>
        {row.group !== undefined && <span className="abn-activity__group">{row.group}</span>}
        <h4 className="abn-activity__row-label">{row.label}</h4>
        {row.origin !== 'agent' && (
          <span className="abn-pill abn-activity__origin" data-origin={row.origin}>
            {row.origin === 'adjusted' ? 'Adjusted by you' : 'Added by hand'}
          </span>
        )}
      </div>

      {editing ? (
        <div className="abn-activity__edit">
          <label htmlFor={`abn-activity-edit-${row.id}`} className="abn-kicker">
            Overwrite the proposal
          </label>
          <textarea
            id={`abn-activity-edit-${row.id}`}
            aria-label={`Overwrite the proposal for ${row.label}`}
            className="abn-activity__edit-field"
            rows={3}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="abn-activity__edit-actions">
            <button
              type="button"
              className="abn-btn abn-btn--primary"
              onClick={() => {
                handlers.onEditRow(row.id, draft)
                setEditing(false)
              }}
            >
              Save
            </button>
            <button type="button" className="abn-btn" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p className="abn-activity__proposal">{row.proposal}</p>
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

      {row.origin !== 'by-hand' && (
        <p className="abn-activity__byline">
          <Spark size={13} />
          {agentName}
        </p>
      )}

      {row.uncertainty !== undefined && (
        <div className="abn-agent-screen__uncertainty">
          <span className="abn-kicker abn-agent-screen__uncertainty-kicker">Open question</span>
          <p className="abn-agent-screen__uncertainty-text">{row.uncertainty}</p>
          <label htmlFor={`abn-activity-answer-${row.id}`} className="abn-kicker">
            Your answer
          </label>
          <input
            id={`abn-activity-answer-${row.id}`}
            aria-label={`Your answer for ${row.label}`}
            className="abn-activity__answer"
            value={row.answer}
            onChange={(event) => handlers.onAnswerRow(row.id, event.target.value)}
            placeholder="Answer this before the row can be approved"
          />
        </div>
      )}

      <div className="abn-activity__row-actions" role="group" aria-label={`Your decision on ${row.label}`}>
        {AGENT_ROW_ACTIONS.map((action) => (
          <button
            key={action}
            type="button"
            data-action={action}
            aria-pressed={row.action === action}
            className="abn-btn abn-btn--sm"
            onClick={() => {
              handlers.onMarkRow(row.id, action)
              if (action === 'adjust') {
                setDraft(row.proposal)
                setEditing((was) => !was)
              }
            }}
          >
            {ACTION_LABEL[action]}
          </button>
        ))}
      </div>
    </article>
  )
}

/**
 * One activity, in full anatomy: what it is, who is responsible for it, what
 * the human supplies before anything runs, the named action, the filtered
 * output with a computed summary line, a way to add a row by hand and export
 * the lot, review as a workflow rather than a button, and what this activity
 * reads from and writes back to.
 *
 * Where no agent works, the panel says so plainly and says why, rather than
 * quietly showing an empty output — making it unmistakable where agents act
 * and where they do not is the point, not a caveat.
 */
export function ActivityPanel({ activity, state, next, isRunning, handlers }: Props) {
  const [attention, setAttention] = useState<RowAttention | null>(null)
  const [tab, setTab] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [newLabel, setNewLabel] = useState('')
  const [newProposal, setNewProposal] = useState('')

  const all = displayRows(activity, state)
  const shown = filterRows(all, attention, tab)
  const summary = summarySegments(activity, shown)
  const tabs = activityTabs(activity)
  const attentions = activityAttentions(activity)
  const agentNameById = new Map(activity.agents.map((agent) => [agent.id, agent.name]))
  const hasAgents = activity.agents.length > 0
  const reviewer = activity.raci.reviewer
  const reviewerRole = reviewer.roleId === undefined ? null : roleById(reviewer.roleId)
  const reviewerName = reviewerRole === null ? reviewer.name : `${reviewerRole.persona.name} · ${reviewer.name}`

  function exportCsv() {
    const csv = toCsv(shown)
    // Guarded: jsdom has no object-URL support, and a demo must not fall over
    // in a test run or in a browser that blocks the download.
    if (typeof URL.createObjectURL !== 'function') return
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${activity.id}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="abn-activity" aria-label={`Activity ${activityNumber(activity)} — ${activity.title}`}>
      <header className="abn-activity__head">
        <span className="abn-activity__number">{activityNumber(activity)}</span>
        <div>
          <h3 className="abn-activity__title">{activity.title}</h3>
          <p className="abn-activity__one-line">{activity.oneLine}</p>
        </div>
      </header>

      <div className="abn-raci" aria-label="Who is responsible for this activity">
        <RaciEntry label="Responsible" slot={activity.raci.responsible} />
        <RaciEntry label="Accountable" slot={activity.raci.accountable} />
        <RaciEntry label="Reviewer" slot={activity.raci.reviewer} />
      </div>

      <ContextInputs
        inputs={activity.contextInputs}
        state={state}
        onToggleOption={handlers.onToggleOption}
        onText={handlers.onText}
        onImport={handlers.onImport}
        disabled={state.hasRun}
      />

      {activity.stats && activity.stats.length > 0 && (
        <div className="abn-agent-screen__portfolio" aria-label="Figures for this activity">
          <dl className="abn-agent-screen__portfolio-grid">
            {activity.stats.map((stat) => (
              <div key={stat.label}>
                <dt>{stat.label}</dt>
                <dd>{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {hasAgents ? (
        <>
          <div className="abn-activity__crew">
            <span className="abn-kicker">Agents on this activity</span>
            {activity.agents.map((agent) => (
              <span key={agent.id} className="abn-activity__agent-chip">
                <Spark size={15} />
                <span className="abn-activity__agent-name">{agent.name}</span>
                <span className="abn-pill abn-activity__agent-status" data-status={agent.status}>
                  {agent.status === 'to-build' ? 'To build' : 'Live'}
                </span>
              </span>
            ))}
          </div>

          {!state.hasRun && !isRunning && (
            <div className="abn-activity__action">
              <button type="button" className="abn-btn abn-btn--primary abn-btn--lg" onClick={handlers.onRun}>
                <Spark size={17} /> {activity.actionLabel}
              </button>
              <p className="abn-activity__action-hint">{activity.runningLabel}</p>
            </div>
          )}

          {isRunning && (
            <div className="abn-activity__working" role="status">
              <Spark size={17} />
              <p>{activity.runningLabel}</p>
            </div>
          )}
        </>
      ) : (
        <div className="abn-activity__no-agent">
          <span className="abn-kicker abn-activity__no-agent-kicker">No agent works on this activity</span>
          <p className="abn-activity__no-agent-text">{activity.noAgentReason}</p>
        </div>
      )}

      {hasAgents && state.hasRun && (
        <div className="abn-output" data-testid={`abn-activity-output-${activity.id}`}>
          <div className="abn-output__bar">
            <div className="abn-output__filters" role="group" aria-label="Filter the output">
              <button
                type="button"
                className="abn-btn abn-btn--sm"
                aria-pressed={attention === null}
                onClick={() => setAttention(null)}
              >
                All
              </button>
              {attentions.map((value) => (
                <button
                  key={value}
                  type="button"
                  className="abn-btn abn-btn--sm"
                  aria-pressed={attention === value}
                  onClick={() => setAttention(value)}
                >
                  {ROW_ATTENTION_LABEL[value]} only
                </button>
              ))}
            </div>

            <div className="abn-output__tools">
              <button type="button" className="abn-btn abn-btn--sm" onClick={() => setAddOpen((was) => !was)}>
                Add a row by hand
              </button>
              <button type="button" className="abn-btn abn-btn--sm" onClick={exportCsv}>
                Export
              </button>
            </div>
          </div>

          {tabs.length > 0 && (
            <div className="abn-output__tabs" role="group" aria-label={activity.groupLabel ?? 'Groups'}>
              <button type="button" className="abn-tab" aria-pressed={tab === null} onClick={() => setTab(null)}>
                All {(activity.groupLabel ?? 'groups').toLowerCase()}
              </button>
              {tabs.map((value) => (
                <button
                  key={value}
                  type="button"
                  className="abn-tab"
                  aria-pressed={tab === value}
                  onClick={() => setTab(value)}
                >
                  {value}
                </button>
              ))}
            </div>
          )}

          {addOpen && (
            <form
              className="abn-output__add"
              onSubmit={(event) => {
                event.preventDefault()
                if (newLabel.trim() === '') return
                handlers.onAddRow(newLabel.trim(), newProposal.trim())
                setNewLabel('')
                setNewProposal('')
                setAddOpen(false)
              }}
            >
              <label htmlFor="abn-add-label" className="abn-kicker">
                What is it
              </label>
              <input
                id="abn-add-label"
                className="abn-activity__answer"
                value={newLabel}
                onChange={(event) => setNewLabel(event.target.value)}
                placeholder="The row the agent missed"
              />
              <label htmlFor="abn-add-proposal" className="abn-kicker">
                What should it say
              </label>
              <input
                id="abn-add-proposal"
                className="abn-activity__answer"
                value={newProposal}
                onChange={(event) => setNewProposal(event.target.value)}
                placeholder="In your own words"
              />
              <button type="submit" className="abn-btn abn-btn--primary abn-btn--sm">
                Add row
              </button>
            </form>
          )}

          <div className="abn-activity__rows">
            {shown.map((row) => (
              <RowView key={row.id} row={row} agentName={agentNameById.get(row.agentId) ?? row.agentId} handlers={handlers} />
            ))}
          </div>

          <p className="abn-output__summary" data-testid={`abn-activity-summary-${activity.id}`}>
            {summary.map((segment) => `${segment.label}: ${segment.value}`).join(' · ')}
          </p>
        </div>
      )}

      <div className="abn-review" data-state={state.review} data-testid="abn-review">
        <span className="abn-kicker abn-review__kicker">Review</span>
        {state.review === 'not-submitted' && (
          <>
            <p className="abn-review__line">
              Not yet submitted · Reviewer: <b>{reviewerName}</b>
            </p>
            <p className="abn-review__decision">{activity.humanDecision}</p>
            <button type="button" className="abn-btn abn-btn--primary" onClick={handlers.onRequestReview}>
              Request review
            </button>
          </>
        )}

        {state.review === 'pending' && (
          <>
            <p className="abn-review__line">
              Requested · sitting with <b>{reviewerName}</b> · waiting
            </p>
            <p className="abn-review__decision">
              Nothing moves until they look at it. This wait is the part of the lead time no agent shortens.
            </p>
            <button type="button" className="abn-btn abn-btn--primary" onClick={handlers.onApprove}>
              Approve as {reviewer.name}
            </button>
          </>
        )}

        {state.review === 'approved' && (
          <p className="abn-review__line">
            Approved by <b>{reviewerName}</b>
            {next === null
              ? ' · end of the chain'
              : next.performedBy === activity.performedBy
                ? ' · stays on this desk'
                : ` · handed on to ${roleById(next.performedBy).persona.name}`}
          </p>
        )}
      </div>

      <div className="abn-platforms" aria-label="What this step reads from and writes back to">
        <PlatformList stepNumber={activity.stepNumber} relation="reads" />
        <PlatformList stepNumber={activity.stepNumber} relation="writes" />
      </div>
    </section>
  )
}
