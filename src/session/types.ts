import type { InitiativeId, TimeSplit } from '../content/types'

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

export interface SessionState {
  version: 1
  /** Keyed by step number. */
  stepInputs: Record<number, StepInput>
  responses: OpportunityResponse[]
  additions: OwnAddition[]
  /** What each owner takes on, keyed by initiative id. */
  commitments: Record<string, string>
}
