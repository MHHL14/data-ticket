import { PROPOSAL_ACTIONS, type Decision, type ProposalAction, type ProposalEffect } from './proposals'
import { isPeriod, type Period } from './periods'

/**
 * WHAT THIS VISITOR DID — AND NOTHING ELSE.
 *
 * The estate is not in here. Everything on every screen is counted from the
 * model at the moment it is shown, and a session that carried a copy of any
 * of it would be a second source of truth for exactly the figures this
 * environment stakes its credibility on. What a session holds is the one
 * thing that cannot be derived: the decisions a person took, and the requests
 * they raised. The estate re-derived over those lives in
 * `derive/withSession.ts`.
 *
 * It is held in local storage, so a visitor who reloads has not lost their
 * afternoon, and it can be carried out to a file and back in — which is what
 * makes a decision something to show a colleague rather than something that
 * happened once on a laptop.
 *
 * **Reset is a precondition, not a convenience.** On a shared link, two weeks
 * in, the environment is full of other people's decisions; a visitor who
 * cannot clear them is being shown somebody else's estate. Resetting is
 * `EMPTY_SESSION` — the whole reason a decision is an overlay rather than a
 * mutation.
 *
 * **A stored session outlives the code that wrote it.** Everything read back
 * is checked, and anything unreadable is dropped rather than trusted: a blank
 * screen with a stack trace is the one failure this environment cannot afford
 * in front of the people it is being shown to.
 */

/** One request the visitor raised, carrying everything the environment already knew. */
export interface RaisedRequest {
  id: string
  /** What they typed, in their own words. */
  wording: string
  /** The period they raised it in. */
  period: Period
  /** What was carried in with it, so none of it is typed twice. */
  carried: { what: string; detail: string }[]
  /** Who it now waits on — a named role, because that is where the lead time is. */
  waitingOn: string
}

export interface Session {
  /** Bumped when the shape changes; a session from another version is discarded. */
  version: 1
  decisions: Decision[]
  requests: RaisedRequest[]
}

export const SESSION_VERSION = 1

export const EMPTY_SESSION: Session = { version: SESSION_VERSION, decisions: [], requests: [] }

export const SESSION_KEY = 'fr-ecosystem-session'

/**
 * The decision on one proposal, replacing any earlier one on the same
 * proposal. Deciding twice is one decision and not two: a trail holding both
 * would count one act twice on the closing screen, and the overlay would have
 * to pick between them without saying which it picked.
 */
export function withDecision(session: Session, decision: Decision): Session {
  return {
    ...session,
    decisions: [...session.decisions.filter((existing) => existing.proposalId !== decision.proposalId), decision],
  }
}

export function decisionFor(session: Session, proposalId: string): Decision | null {
  return session.decisions.find((decision) => decision.proposalId === proposalId) ?? null
}

export function raiseRequest(session: Session, request: RaisedRequest): Session {
  return { ...session, requests: [...session.requests, request] }
}

/** Whether the visitor has done anything at all, for the screens that say so. */
export function isEmptySession(session: Session): boolean {
  return session.decisions.length === 0 && session.requests.length === 0
}

export function serialiseSession(session: Session): string {
  return JSON.stringify(session, null, 2)
}

/* -------------------------------------------------------- reading it back */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * An effect the overlay knows how to apply. An unknown kind is not a small
 * anomaly to pass through — it is an instruction to change the estate in a way
 * this code cannot carry out, and keeping it would put a decision on the
 * closing screen that moved no figure anywhere.
 */
function readEffect(value: unknown): ProposalEffect | null {
  if (!isRecord(value)) return null
  if (value.kind !== 'approve-term') return null
  if (typeof value.termId !== 'string' || value.termId === '') return null
  return { kind: 'approve-term', termId: value.termId }
}

/**
 * One decision, checked against exactly the rules `decide` enforces when the
 * decision is taken. A file somebody hand-edited is the same input as a
 * browser two versions old, and both have to meet the same bar: an adjustment
 * with nothing changed and a rejection with no reason are decisions the
 * environment cannot account for, whichever door they came in by.
 */
function readDecision(value: unknown): Decision | null {
  if (!isRecord(value)) return null
  if (typeof value.proposalId !== 'string' || value.proposalId === '') return null
  if (typeof value.action !== 'string' || !PROPOSAL_ACTIONS.includes(value.action as ProposalAction)) return null
  if (typeof value.period !== 'string' || !isPeriod(value.period)) return null

  const effect = readEffect(value.effect)
  if (effect === null) return null

  const action = value.action as ProposalAction
  const base: Decision = { proposalId: value.proposalId, action, period: value.period, effect }

  if (action === 'adjust') {
    if (typeof value.adjustment !== 'string' || value.adjustment.trim() === '') return null
    return { ...base, adjustment: value.adjustment }
  }

  if (action === 'reject') {
    if (typeof value.reason !== 'string' || value.reason.trim() === '') return null
    return { ...base, reason: value.reason }
  }

  return base
}

function readRequest(value: unknown): RaisedRequest | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || value.id === '') return null
  if (typeof value.wording !== 'string') return null
  if (typeof value.period !== 'string' || !isPeriod(value.period)) return null
  if (typeof value.waitingOn !== 'string') return null
  if (!Array.isArray(value.carried)) return null

  const carried = value.carried.filter(
    (line): line is { what: string; detail: string } =>
      isRecord(line) && typeof line.what === 'string' && typeof line.detail === 'string',
  )

  return { id: value.id, wording: value.wording, period: value.period, carried, waitingOn: value.waitingOn }
}

/**
 * A stored or imported session, with everything unreadable dropped.
 *
 * Two different failures, treated differently on purpose. A thing that is not
 * a session at all — a truncated file, an array, a session written by a
 * version this one cannot read — is discarded whole, because there is nothing
 * in it this code can claim to understand. One unreadable decision inside an
 * otherwise good session is dropped on its own: the other nine are what the
 * visitor did, and throwing them away to punish the tenth would lose the only
 * thing in here that cannot be recomputed.
 */
export function parseSession(raw: string | null): Session {
  if (raw === null || raw.trim() === '') return EMPTY_SESSION

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return EMPTY_SESSION
  }

  if (!isRecord(parsed)) return EMPTY_SESSION
  if (parsed.version !== SESSION_VERSION) return EMPTY_SESSION
  if (!Array.isArray(parsed.decisions) || !Array.isArray(parsed.requests)) return EMPTY_SESSION

  return {
    version: SESSION_VERSION,
    decisions: parsed.decisions.map(readDecision).filter((decision): decision is Decision => decision !== null),
    requests: parsed.requests.map(readRequest).filter((request): request is RaisedRequest => request !== null),
  }
}

/**
 * The slice of `Storage` this needs, named rather than taken whole.
 *
 * Local storage throws rather than returning null in more situations than
 * people expect — private browsing on some engines, a blocked third-party
 * context, a quota that is already full — and every one of those would take
 * the whole environment down on load. Taking the three methods as an
 * interface also means the tests exercise the same code path the browser
 * does, with no global to stub.
 */
export interface SessionStorage {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

export function loadSession(storage: SessionStorage): Session {
  try {
    return parseSession(storage.getItem(SESSION_KEY))
  } catch {
    return EMPTY_SESSION
  }
}

export function saveSession(storage: SessionStorage, session: Session): void {
  try {
    storage.setItem(SESSION_KEY, serialiseSession(session))
  } catch {
    /*
      A session that cannot be written is a session that will not survive a
      reload, and that is a real loss — but it is a smaller one than taking
      the screen down over it. The environment carries on with what is in
      memory.
    */
  }
}

export function clearSession(storage: SessionStorage): void {
  try {
    storage.removeItem(SESSION_KEY)
  } catch {
    /* Same reasoning as above. */
  }
}
