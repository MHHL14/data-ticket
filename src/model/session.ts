import { PROPOSAL_ACTIONS, type Decision, type ProposalAction, type ProposalEffect } from './proposals'
import { readDemand, type RaisedDemand } from './demand'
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
  /**
   * THE REPORTING DEMANDS THIS VISITOR RAISED THEMSELVES.
   *
   * The one thing in this environment a visitor adds rather than decides
   * about, and it is held here for exactly the reason a decision is: it cannot
   * be derived from the estate, because it did not come from the estate. What
   * a demand stores is only what a person supplied — the request in their own
   * words, the basis they selected, the scope they drew. Everything the agent
   * makes of it is counted at the moment it is shown, from this and the record,
   * in `derive/intake.ts`.
   *
   * **The version is not bumped for it.** A session written before this field
   * existed is a session with no demands in it, which is precisely what it
   * means, and discarding somebody's afternoon of decisions to record that
   * they had raised nothing would be a version check doing harm rather than
   * work. A field that could be *misread* by an older reader would be a
   * different argument; this one cannot, because an older reader does not read
   * it at all.
   */
  demands: RaisedDemand[]
}

export const SESSION_VERSION = 1

export const EMPTY_SESSION: Session = { version: SESSION_VERSION, decisions: [], requests: [], demands: [] }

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

/**
 * A demand the visitor raised, replacing any earlier version of the same one.
 *
 * Replacing rather than appending, for the reason a second decision on one
 * proposal replaces the first: a visitor who goes back and changes the scope of
 * a report they are still raising has one report with a new scope, not two
 * reports. Two would put an eleventh and a twelfth consumer in the list for one
 * act, and every count downstream would be double.
 */
export function withDemand(session: Session, demand: RaisedDemand): Session {
  return {
    ...session,
    demands: [...session.demands.filter((existing) => existing.id !== demand.id), demand],
  }
}

/**
 * A demand withdrawn, and every decision taken on its rows with it.
 *
 * Leaving the decisions behind would keep a report's requirements in the
 * session pointing at a report that no longer exists — counted by nothing,
 * shown by nothing, and still sitting in the file the visitor exports.
 */
export function withoutDemand(session: Session, demandId: string): Session {
  return {
    ...session,
    demands: session.demands.filter((demand) => demand.id !== demandId),
    decisions: session.decisions.filter(
      (decision) => decision.effect.kind !== 'take-requirement' || decision.effect.demandId !== demandId,
    ),
  }
}

export function demandById(session: Session, demandId: string): RaisedDemand | null {
  return session.demands.find((demand) => demand.id === demandId) ?? null
}

/** Whether the visitor has done anything at all, for the screens that say so. */
export function isEmptySession(session: Session): boolean {
  return session.decisions.length === 0 && session.requests.length === 0 && session.demands.length === 0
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

  if (value.kind === 'approve-term') {
    if (typeof value.termId !== 'string' || value.termId === '') return null
    return { kind: 'approve-term', termId: value.termId }
  }

  if (value.kind === 'take-requirement') {
    if (typeof value.demandId !== 'string' || value.demandId === '') return null
    if (typeof value.attributeId !== 'string' || value.attributeId === '') return null
    return { kind: 'take-requirement', demandId: value.demandId, attributeId: value.attributeId }
  }

  if (value.kind === 'decide-deviation') {
    if (typeof value.ruleId !== 'string' || value.ruleId === '') return null
    if (typeof value.entityId !== 'string' || value.entityId === '') return null
    /*
      The deviation's own month, checked as a period rather than merely as a
      string. A decision carrying a month the record does not hold would sit in
      the trail settling a break that never happened, and would take a figure
      off a screen for nothing.
    */
    if (typeof value.period !== 'string' || !isPeriod(value.period)) return null
    return { kind: 'decide-deviation', ruleId: value.ruleId, entityId: value.entityId, period: value.period }
  }

  return null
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
  const read = readSession(raw)
  return read.ok ? read.session : EMPTY_SESSION
}

/**
 * WHAT A SESSION WAS READ AS, OR WHY IT COULD NOT BE.
 *
 * `parseSession` answers with a session or with an empty one, which is exactly
 * right where it is read from storage: a stored session that has gone bad is a
 * thing to start again from, not a thing to interrupt somebody about on load.
 *
 * It is exactly wrong where a visitor chose a file. There, discarding it
 * silently means the environment looks identical whether the import worked,
 * whether the file was empty, or whether they picked the wrong file — three
 * different situations with one indistinguishable outcome, and the visitor
 * left unable to tell which of them happened. So the reason travels out of
 * here, in words a person can act on, and the caller decides what to do with
 * it. See `ui/SessionBar.tsx`.
 */
export type SessionRead = { ok: true; session: Session } | { ok: false; why: string }

export function readSession(raw: string | null): SessionRead {
  if (raw === null || raw.trim() === '') {
    return { ok: false, why: 'it is empty' }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, why: 'it is not JSON' }
  }

  if (!isRecord(parsed)) return { ok: false, why: 'it does not hold a session' }
  if (parsed.version !== SESSION_VERSION) {
    return {
      ok: false,
      why:
        typeof parsed.version === 'number'
          ? `it was written by version ${parsed.version} of this environment and this one reads version ${SESSION_VERSION}`
          : 'it does not say which version of this environment wrote it',
    }
  }
  if (!Array.isArray(parsed.decisions) || !Array.isArray(parsed.requests)) {
    return { ok: false, why: 'it is missing the decisions or the requests it should carry' }
  }

  return {
    ok: true,
    session: {
      version: SESSION_VERSION,
      decisions: parsed.decisions.map(readDecision).filter((decision): decision is Decision => decision !== null),
      requests: parsed.requests.map(readRequest).filter((request): request is RaisedRequest => request !== null),
    /*
      Absent rather than required, which is what makes the version check right
      to leave alone: a session written before demands existed says the visitor
      raised none, and that is exactly what it is read as.
    */
      demands: (Array.isArray(parsed.demands) ? parsed.demands : [])
        .map(readDemand)
        .filter((demand): demand is RaisedDemand => demand !== null),
    },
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
