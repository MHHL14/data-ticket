import { PROPOSAL_ACTIONS, type Decision, type ProposalAction, type ProposalEffect, type Settles } from './proposals'
import { readDemand, type RaisedDemand } from './demand'
import { isPeriod, type Period } from './periods'
import { readBankProfileOverlay, type BankProfileFieldId, type BankProfileOverlay } from './bankProfile'
import type { FieldValue } from './fields'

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

/**
 * WHAT THIS VISITOR BELIEVES A COVERAGE FIGURE ACTUALLY IS.
 *
 * The coverage each entity delivers is an assumption — the spec labels it as
 * one, and the provenance page prints the label. An assumption somebody can
 * only disagree with is a wall; an assumption somebody can *set* is a
 * contribution, and turning an objection into a contribution is the single
 * most valuable thing that can happen in the room this is shown in.
 *
 * It lives here, beside the decisions, because it is the same kind of thing: a
 * fact about the visitor rather than a fact about the estate, and the one kind
 * of fact this environment does not derive. The estate re-counted over it is
 * `estateWith` and nowhere else, which is what keeps *reset* one line and keeps
 * "counted, never stored" literally true.
 *
 * Keyed by entity, valued as the share of the book that entity is believed to
 * deliver — the same 0-to-1 scale the record's own target is written on, so
 * that what a visitor types is directly comparable with what they are
 * replacing. Nothing about the shape of the history changes: the onboarding
 * ramp, the noise and the late deliveries are all still there, moved to a
 * different level. See `derive/coverage.ts`.
 */
export type AssumedCoverage = Readonly<Record<string, number>>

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
  /**
   * THE ASSUMPTIONS THIS VISITOR SET TO WHAT THEY BELIEVE.
   *
   * Held here for the reason a decision is: it cannot be derived, because it
   * did not come from the estate. What is stored is only the number the person
   * supplied; everything counted from it — every coverage cell, every
   * seven-degree answer, every portfolio picture resting on those — is counted
   * at the moment it is shown, in `derive/coverage.ts` and above it.
   *
   * **The version is not bumped for it**, under exactly the argument the
   * demands field carries: a session written before this existed is a session
   * in which nothing was adjusted, which is precisely what it means, and an
   * older reader does not read the field at all.
   */
  assumedCoverage: AssumedCoverage
  /**
   * THE EIGHT FACTS ABOUT THIS BANK THAT THIS VISITOR CORRECTED.
   *
   * Held here under exactly the argument the assumptions carry, and the
   * argument is worth restating because this is the third field to make it and
   * the first one somebody could reasonably have built a store of its own for.
   * What the bank registered — its perimeter, its accounting framework, where
   * its thresholds sit — is *data*, and it lives in `bankProfile.ts` beside
   * every other register in this estate. What a visitor changes is a fact
   * about the visitor: it cannot be derived, it has to survive a reload, it
   * has to leave with the exported file, and it has to disappear on reset. All
   * four of those are what this object is, so a correction belongs in it and
   * a second mechanism would only be a second thing for *reset* to miss.
   *
   * Only the correction is stored. The eight as they stand — registered
   * answers with corrections on top — are resolved at the moment they are
   * shown, by `profileWith`, which is what keeps a missing entry meaning *the
   * register speaks for itself* rather than being frozen into a copy of what
   * the register said on the day somebody opened the screen.
   *
   * **The version is not bumped for it**, under the rule the demands and the
   * assumptions already established: a session written before this existed is
   * a session in which nothing was corrected, which is precisely what it is
   * read as.
   */
  bankProfile: BankProfileOverlay
}

export const SESSION_VERSION = 1

export const EMPTY_SESSION: Session = {
  version: SESSION_VERSION,
  decisions: [],
  requests: [],
  demands: [],
  assumedCoverage: {},
  bankProfile: {},
}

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

/**
 * An assumption set to what the visitor believes, or set back.
 *
 * Setting it back removes the key rather than writing the record's own figure
 * into it. The two look identical on screen and are not the same thing: a key
 * holding 0.98 is somebody who considered the figure and agreed with it, and a
 * missing key is the record speaking for itself — and only the second may
 * quietly follow the record if the record ever changes.
 */
export function withAssumedCoverage(session: Session, entityId: string, coverage: number): Session {
  return { ...session, assumedCoverage: { ...session.assumedCoverage, [entityId]: coverage } }
}

export function withoutAssumedCoverage(session: Session, entityId: string): Session {
  const { [entityId]: _removed, ...rest } = session.assumedCoverage
  return { ...session, assumedCoverage: rest }
}

/** Every assumption back to the record's own, in one act. */
export function withoutAssumptions(session: Session): Session {
  return { ...session, assumedCoverage: {} }
}

/**
 * One of the eight corrected, or put back to what the bank registered.
 *
 * Putting it back removes the entry rather than writing the registered answer
 * into it, for the reason an assumption set back does: an entry holding the
 * registered answer is somebody who considered it and agreed, and an absent
 * entry is the register speaking for itself — and only the second may follow
 * the register if the register ever changes.
 */
export function withBankProfileValue(session: Session, fieldId: BankProfileFieldId, value: FieldValue): Session {
  return { ...session, bankProfile: { ...session.bankProfile, [fieldId]: value } }
}

export function withoutBankProfileValue(session: Session, fieldId: BankProfileFieldId): Session {
  const { [fieldId]: _removed, ...rest } = session.bankProfile
  return { ...session, bankProfile: rest }
}

/** Whether the visitor has done anything at all, for the screens that say so. */
export function isEmptySession(session: Session): boolean {
  return (
    session.decisions.length === 0 &&
    session.requests.length === 0 &&
    session.demands.length === 0 &&
    /*
      An adjusted assumption counts. It moves several hundred figures across
      the environment, and a session holding one that reported itself empty
      would be cleared from storage on the next write — a visitor's adjustment
      quietly discarded on reload, which is the one thing this layer exists to
      prevent.
    */
    Object.keys(session.assumedCoverage).length === 0 &&
    /*
      And so does a corrected fact about the bank. It changes what a whole
      chain of agents reads before any of them starts, which is a larger act
      than most single decisions in here, and a session reporting itself empty
      while holding one would be cleared from storage on the next write.
    */
    Object.keys(session.bankProfile).length === 0
  )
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

  if (value.kind === 'settle-source') {
    if (typeof value.attributeId !== 'string' || value.attributeId === '') return null
    /*
      Null is a value here rather than an absence: a datum no register holds is
      settled *without* a register, and reading that back as unreadable would
      drop exactly the decisions this environment finds most expensive. What is
      refused is an empty string, which is a null that has lost its meaning on
      the way through a file.
    */
    if (value.sourceId !== null && (typeof value.sourceId !== 'string' || value.sourceId === '')) return null
    return { kind: 'settle-source', attributeId: value.attributeId, sourceId: value.sourceId }
  }

  if (value.kind === 'amend-agreement') {
    if (typeof value.entityId !== 'string' || value.entityId === '') return null
    if (typeof value.attributeId !== 'string' || value.attributeId === '') return null
    return { kind: 'amend-agreement', entityId: value.entityId, attributeId: value.attributeId }
  }

  if (value.kind === 'settle-reading') {
    if (typeof value.demandId !== 'string' || value.demandId === '') return null
    if (typeof value.attributeId !== 'string' || value.attributeId === '') return null
    if (typeof value.termId !== 'string' || value.termId === '') return null
    return {
      kind: 'settle-reading',
      demandId: value.demandId,
      attributeId: value.attributeId,
      termId: value.termId,
    }
  }

  if (value.kind === 'settle-mapping') {
    if (typeof value.attributeId !== 'string' || value.attributeId === '') return null
    if (typeof value.productId !== 'string' || value.productId === '') return null
    return { kind: 'settle-mapping', attributeId: value.attributeId, productId: value.productId }
  }

  if (value.kind === 'settle-check') {
    if (typeof value.attributeId !== 'string' || value.attributeId === '') return null
    if (typeof value.category !== 'string' || value.category === '') return null
    return { kind: 'settle-check', attributeId: value.attributeId, category: value.category }
  }

  return null
}

/**
 * WHAT MAKES A STORED DECISION CITABLE, WHERE IT IS THERE.
 *
 * Both halves or neither. A decision that said what was proposed but not what
 * class of question it settled could not be found by the proposal that wanted
 * it; one that said the class but not what was proposed would be found and then
 * cited as a blank. Neither is a partial record worth keeping, so a decision
 * carrying only one of them is read as an older decision that carries neither.
 */
function readCitation(value: Record<string, unknown>): { proposed?: string; settles?: Settles } {
  if (typeof value.proposed !== 'string' || value.proposed.trim() === '') return {}
  if (!isRecord(value.settles)) return {}

  const { question, desk } = value.settles
  if (typeof question !== 'string' || question.trim() === '') return {}
  if (typeof desk !== 'string' || desk.trim() === '') return {}

  return { proposed: value.proposed, settles: { question, desk } }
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
  const base: Decision = {
    proposalId: value.proposalId,
    action,
    period: value.period,
    effect,
    /*
      What was proposed and what class of question it settled, read back so that
      precedent survives the file. Both absent is a decision from before any of
      this existed: it still counts, it still moves every figure it moved
      before, and it simply cannot be cited — which is exactly what it is.
      Absent rather than guessed at, on the same rule the grounds follow.
    */
    ...readCitation(value),
  }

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
 * The assumptions in a stored or imported file, with anything unusable
 * dropped entry by entry.
 *
 * A share of a book is a number between nought and one. Anything else — a
 * percentage somebody hand-edited into the file as 85, a NaN, a string, a
 * negative — is not a coverage figure this environment can count with, and
 * carrying it through would put a percentage above 100 or below 0 in a table
 * cell on a screen whose whole claim is that its arithmetic holds. Dropped
 * per entry rather than whole, for the reason one bad decision does not
 * discard the other nine.
 */
function readAssumedCoverage(value: unknown): AssumedCoverage {
  if (!isRecord(value)) return {}

  const read: Record<string, number> = {}
  for (const [entityId, coverage] of Object.entries(value)) {
    if (entityId === '') continue
    if (typeof coverage !== 'number' || !Number.isFinite(coverage)) continue
    if (coverage < 0 || coverage > 1) continue
    read[entityId] = coverage
  }

  return read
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
      /* Absent means nothing was adjusted, under the same rule as the demands. */
      assumedCoverage: readAssumedCoverage(parsed.assumedCoverage),
      /* Absent means nothing was corrected, under the same rule again. */
      bankProfile: readBankProfileOverlay(parsed.bankProfile),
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
