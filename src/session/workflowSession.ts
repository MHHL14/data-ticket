import type {
  AgentRowAction,
  QualityCheckResult,
  RowAttention,
  RowOrigin,
  WorkflowActivity,
  WorkflowRow,
} from '../content/types'
import { ROW_ATTENTION_LABEL } from '../content/types'
import type { ActivityState, HandAddedRow, RowMark, SessionState } from './types'

/**
 * The walkthrough's editable state, kept out of the components so it can be
 * tested as behaviour rather than through a rendered screen.
 *
 * The rule the whole file exists to enforce: a screen must never claim an
 * agent produced something a person wrote. Every row therefore carries where
 * it came from — proposed by an agent, adjusted by hand, or typed in from
 * nothing — and the summary line counts the three separately.
 */

/** A row as it is actually shown: the scripted row, plus whatever the person has since done to it. */
export interface DisplayRow {
  id: string
  /** Empty on a hand-added row: nobody's agent proposed it. */
  agentId: string
  label: string
  /** The edited text where there is one, the agent's proposal where there is not. */
  proposal: string
  reasoning: string
  attention: RowAttention
  origin: RowOrigin
  action: AgentRowAction | null
  answer: string
  group?: string
  uncertainty?: string
  entity?: string
  checks?: QualityCheckResult[]
  deliveryAgreementChange?: string
  contradictingCandidate?: string
}

export interface SummarySegment {
  label: string
  value: string
}

const REASONING_BY_HAND = 'Added by hand. No agent proposed this row.'

/** What an activity looks like before anybody has touched it — its context inputs already carrying their defaults. */
export function initialActivityState(activity: WorkflowActivity): ActivityState {
  const text: Record<string, string> = {}
  const selections: Record<string, string[]> = {}

  for (const input of activity.contextInputs) {
    if (input.kind === 'free-text') text[input.id] = input.defaultValue
    if (input.kind === 'selection') selections[input.id] = [...input.defaultSelected]
  }

  return { text, selections, imports: {}, hasRun: false, review: 'not-submitted', marks: {}, added: [] }
}

export function activityState(session: SessionState, activity: WorkflowActivity): ActivityState {
  return session.activities[activity.id] ?? initialActivityState(activity)
}

/** Every write to an activity goes through here, so a session is never mutated in place. */
export function withActivityState(
  session: SessionState,
  activity: WorkflowActivity,
  change: (state: ActivityState) => ActivityState,
): SessionState {
  const next = change(activityState(session, activity))
  return { ...session, activities: { ...session.activities, [activity.id]: next } }
}

export function setSelection(state: ActivityState, inputId: string, optionId: string, multiple: boolean): ActivityState {
  const current = state.selections[inputId] ?? []
  const selected = multiple
    ? current.includes(optionId)
      ? current.filter((id) => id !== optionId)
      : [...current, optionId]
    : [optionId]
  return { ...state, selections: { ...state.selections, [inputId]: selected } }
}

export function setText(state: ActivityState, inputId: string, value: string): ActivityState {
  return { ...state, text: { ...state.text, [inputId]: value } }
}

export function setImport(state: ActivityState, inputId: string, fileName: string): ActivityState {
  return { ...state, imports: { ...state.imports, [inputId]: fileName } }
}

/**
 * Pressing the same action twice clears it. A decision you can take back is
 * the difference between a screen you can explore during a demo and one you
 * have to reload.
 */
export function markRow(state: ActivityState, rowId: string, action: AgentRowAction): ActivityState {
  const existing: RowMark = state.marks[rowId] ?? { action: null }
  const next: RowMark = { ...existing, action: existing.action === action ? null : action }
  return { ...state, marks: { ...state.marks, [rowId]: next } }
}

export function editRow(state: ActivityState, rowId: string, proposal: string): ActivityState {
  const existing: RowMark = state.marks[rowId] ?? { action: null }
  return { ...state, marks: { ...state.marks, [rowId]: { ...existing, action: 'adjust', editedProposal: proposal } } }
}

export function answerRow(state: ActivityState, rowId: string, answer: string): ActivityState {
  const existing: RowMark = state.marks[rowId] ?? { action: null }
  return { ...state, marks: { ...state.marks, [rowId]: { ...existing, answer } } }
}

export function addRow(state: ActivityState, row: HandAddedRow): ActivityState {
  return { ...state, added: [...state.added, row] }
}

export function runActivity(state: ActivityState): ActivityState {
  return { ...state, hasRun: true }
}

export function requestReview(state: ActivityState): ActivityState {
  return { ...state, review: 'pending' }
}

export function approveReview(state: ActivityState): ActivityState {
  return { ...state, review: 'approved' }
}

function toDisplayRow(row: WorkflowRow, mark: RowMark | undefined): DisplayRow {
  const edited = mark?.editedProposal
  return {
    ...row,
    proposal: edited ?? row.proposal,
    origin: edited === undefined ? 'agent' : 'adjusted',
    action: mark?.action ?? null,
    answer: mark?.answer ?? '',
  }
}

/** The scripted rows with the person's edits folded in, then the rows they added themselves. */
export function displayRows(activity: WorkflowActivity, state: ActivityState): DisplayRow[] {
  const proposed = activity.rows.map((row) => toDisplayRow(row, state.marks[row.id]))

  const byHand: DisplayRow[] = state.added.map((row) => {
    const mark = state.marks[row.id]
    return {
      id: row.id,
      agentId: '',
      label: row.label,
      proposal: mark?.editedProposal ?? row.proposal,
      reasoning: REASONING_BY_HAND,
      attention: 'new',
      origin: 'by-hand',
      action: mark?.action ?? null,
      answer: mark?.answer ?? '',
    }
  })

  return [...proposed, ...byHand]
}

/** The rows left after the attention filter and the tab, in that order. `null` means no filter. */
export function filterRows(rows: DisplayRow[], attention: RowAttention | null, group: string | null): DisplayRow[] {
  return rows
    .filter((row) => attention === null || row.attention === attention)
    .filter((row) => group === null || row.group === group)
}

function percent(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100)
}

/**
 * The summary line, computed from the rows on screen. Never hard-coded: a row
 * added by hand or a proposal rewritten has to move these numbers, otherwise
 * the line is decoration rather than a statement about the work.
 */
export function summarySegments(activity: WorkflowActivity, rows: DisplayRow[]): SummarySegment[] {
  const segments: SummarySegment[] = []

  if (activity.groupLabel !== undefined) {
    const groups = new Set(rows.flatMap((row) => (row.group === undefined ? [] : [row.group])))
    segments.push({ label: activity.groupLabel, value: String(groups.size) })
  }

  segments.push({ label: 'Rows', value: String(rows.length) })

  const attentions = [...new Set(rows.map((row) => row.attention))]
  for (const attention of attentions) {
    const count = rows.filter((row) => row.attention === attention).length
    segments.push({
      label: ROW_ATTENTION_LABEL[attention],
      value: `${count} (${percent(count, rows.length)}%)`,
    })
  }

  const adjusted = rows.filter((row) => row.origin === 'adjusted').length
  if (adjusted > 0) segments.push({ label: 'Adjusted by you', value: String(adjusted) })

  const byHand = rows.filter((row) => row.origin === 'by-hand').length
  if (byHand > 0) segments.push({ label: 'Added by hand', value: String(byHand) })

  return segments
}

const ORIGIN_LABEL: Record<RowOrigin, string> = {
  agent: 'Proposed by an agent',
  adjusted: 'Adjusted by hand',
  'by-hand': 'Added by hand',
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`
}

/**
 * These people live in spreadsheets, so every activity exports. Built as a
 * string here rather than in the component, because what ends up in the file
 * is the part worth testing — the download itself is three lines of browser
 * plumbing around it.
 */
export function toCsv(rows: DisplayRow[]): string {
  const header = ['Row', 'Group', 'What it is', 'Origin', 'Proposal', 'Based on', 'Open question', 'Your decision', 'Your answer']
  const lines = rows.map((row) =>
    [
      row.label,
      row.group ?? '',
      ROW_ATTENTION_LABEL[row.attention],
      ORIGIN_LABEL[row.origin],
      row.proposal,
      row.reasoning,
      row.uncertainty ?? '',
      row.action ?? '',
      row.answer,
    ]
      .map(csvCell)
      .join(','),
  )
  return [header.map(csvCell).join(','), ...lines].join('\n')
}
