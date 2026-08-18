import type { AgentRowAction, InitiativeId, ReviewState, TimeSplit } from '../content/types'

/** Reduction percentages the owner sets during the session. Waiting time is not reducible. */
export interface Reductions {
  reexplaining: number
  checking: number
}

export interface StepInput {
  /** FTE in this step today. Null when the number is not known. */
  fte: number | null
  timeSplit: TimeSplit
  reductions: Reductions
}

export interface StepResult {
  hasBaseline: boolean
  freedFte: number
  /** Effort that stays because a human keeps reviewing. */
  residualReviewFte: number
}

export type Verdict = 'believe' | 'blocked' | 'conditional'

export interface OpportunityResponse {
  opportunityId: string
  verdict: Verdict
  /** Reason for 'blocked', condition for 'conditional'. Empty for 'believe'. */
  note: string
  /** Owner's own estimate, overriding mine. Null when not adjusted. */
  buildSize: string | null
  materialitySize: string | null
}

export interface OwnAddition {
  id: string
  initiativeId: InitiativeId
  stepNumber: number
  title: string
  note: string
}

/**
 * What a person did with one proposed row. `editedProposal` is what makes the
 * demo honest: once somebody rewrites a proposal, the screen must stop
 * presenting it as something an agent produced, and the summary line has to
 * count it separately.
 */
export interface RowMark {
  action: AgentRowAction | null
  /** Present once the proposal has been overwritten by hand. */
  editedProposal?: string
  /** The person's answer to the row's open question. */
  answer?: string
}

/** A row somebody typed in themselves, because the agent missed it. Never counted as agent output. */
export interface HandAddedRow {
  id: string
  label: string
  proposal: string
}

export interface ActivityState {
  /** Free-text context inputs, keyed by input id. */
  text: Record<string, string>
  /** Selection context inputs, keyed by input id. */
  selections: Record<string, string[]>
  /** The name of the file dropped on an import input, keyed by input id. Simulated — nothing is parsed. */
  imports: Record<string, string>
  /** Whether the named action has been pressed and the output revealed. */
  hasRun: boolean
  review: ReviewState
  /** Keyed by row id. */
  marks: Record<string, RowMark>
  added: HandAddedRow[]
}

export interface SessionState {
  version: 1
  /** Keyed by step number. */
  stepInputs: Record<number, StepInput>
  responses: OpportunityResponse[]
  additions: OwnAddition[]
  /** What each owner takes on, keyed by initiative id. */
  commitments: Record<string, string>
  /** The walkthrough's own state, keyed by activity id. */
  activities: Record<string, ActivityState>
}
