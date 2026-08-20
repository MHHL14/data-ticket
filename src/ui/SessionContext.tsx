import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  EMPTY_SESSION,
  clearSession,
  isEmptySession,
  loadSession,
  raiseRequest,
  readSession,
  saveSession,
  serialiseSession,
  withAssumedCoverage,
  withDecision,
  withDemand,
  withoutAssumptions,
  withoutDemand,
  type RaisedRequest,
  type Session,
  type SessionRead,
  type SessionStorage,
} from '../model/session'
import type { RaisedDemand } from '../model/demand'
import { decide, type DecisionDetail, type Proposal, type ProposalAction } from '../model/proposals'
import { estateWith, type Estate } from '../derive/withSession'
import type { Period } from '../model/periods'

/**
 * THE ONE PLACE A SCREEN GETS ITS FIGURES FROM.
 *
 * Two things travel together and must never be able to disagree: what this
 * visitor decided, and the estate counted over those decisions. A screen that
 * held the first and read the second from somewhere else would show a decision
 * in one corner and an unmoved figure in the other — which is the single
 * contradiction this environment cannot survive.
 *
 * So they arrive as one object, from one context, and every view takes the
 * estate from here rather than importing a counted function of its own.
 *
 * **The default is an estate with nothing decided, not a throw.** A component
 * rendered outside the provider — which is every existing test of every
 * existing screen — gets the record as it shipped, which is exactly what those
 * screens showed before there was a session at all. Making it throw would have
 * bought nothing except a hundred tests that all have to say the same thing
 * about a session they are not testing.
 */

export interface SessionHandle {
  session: Session
  /** The estate as this visitor has left it. Rebuilt whenever the session changes. */
  estate: Estate
  decide: (proposal: Proposal, action: ProposalAction, detail: DecisionDetail, period: Period) => void
  raise: (request: RaisedRequest) => void
  /**
   * A reporting demand the visitor raised, or the same one amended.
   *
   * Amending replaces rather than appending, for the reason a second decision
   * on one proposal replaces the first — see `withDemand`. It is the same call
   * for both because from the screen's side they are one act: this is what the
   * report is now.
   */
  raiseDemand: (demand: RaisedDemand) => void
  /** The demand taken back, with every decision taken on its rows. */
  withdrawDemand: (demandId: string) => void
  /**
   * ONE OF THE STATED ASSUMPTIONS, SET TO WHAT THE VISITOR BELIEVES.
   *
   * It travels the same road a decision does — through the session, out
   * through `estateWith`, and into every figure counted from it — because a
   * second mechanism for the second kind of overlay is how the two of them
   * eventually disagree on one screen.
   */
  adjustAssumption: (entityId: string, coverage: number) => void
  /**
   * Every assumption back to the record's own, leaving what the visitor
   * decided alone. Narrower than `reset` on purpose: somebody who moved a
   * coverage figure to see what happened should not have to throw away an
   * afternoon of approvals to put it back.
   */
  resetAssumptions: () => void
  /** Back to the estate as it shipped. On a shared link this is a precondition, not a convenience. */
  reset: () => void
  /** The session as a file's worth of text, and the same read back in. */
  exportText: () => string
  /**
   * A file the visitor chose, read back in — and what happened to it.
   *
   * It returns rather than swallowing, because the caller is the only thing
   * that can tell the visitor. An import that silently did nothing looked
   * identical to one that worked on an empty session and to one where they
   * picked the wrong file, which is three situations and one outcome.
   */
  importText: (text: string) => SessionRead
}

/**
 * Built once at module level rather than per render. A context default that
 * was a fresh object each time would hand every consumer a new estate on every
 * render of anything above it.
 */
const UNDECIDED: SessionHandle = {
  session: EMPTY_SESSION,
  estate: estateWith(EMPTY_SESSION),
  decide: () => {},
  raise: () => {},
  raiseDemand: () => {},
  withdrawDemand: () => {},
  adjustAssumption: () => {},
  resetAssumptions: () => {},
  reset: () => {},
  exportText: () => serialiseSession(EMPTY_SESSION),
  importText: () => ({ ok: true, session: EMPTY_SESSION }),
}

const SessionContext = createContext<SessionHandle>(UNDECIDED)

/**
 * Local storage, or nothing at all.
 *
 * Reading `localStorage` throws rather than returning null in more situations
 * than people expect — private browsing on some engines, a blocked
 * third-party context — and a demo that will not open is worse than one that
 * forgets. Where it cannot be reached the environment runs in memory and says
 * nothing about it, because a visitor who never reloads never notices, and one
 * who does has lost an afternoon of clicking rather than any part of the
 * estate.
 */
function browserStorage(): SessionStorage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function SessionProvider({ children, storage }: { children: ReactNode; storage?: SessionStorage | null }) {
  const store = useMemo(() => (storage === undefined ? browserStorage() : storage), [storage])
  const [session, setSession] = useState<Session>(() => (store === null ? EMPTY_SESSION : loadSession(store)))

  /**
   * EVERY WRITE IS A FUNCTION OF WHAT IS THERE, NOT OF WHAT WAS RENDERED.
   *
   * This took the next session as a value, computed from the `session` the
   * render had closed over — and two acts inside one tick therefore both
   * started from the same state, so the second silently discarded the first.
   * It is not a theoretical race: the intake puts a dozen proposal cards on one
   * screen, and a visitor deciding two of them quickly is the ordinary way to
   * use it. A decision that vanished would be the exact failure this whole
   * layer exists to prevent, arriving through the door nobody was watching.
   *
   * Storage is written from an effect rather than from here, because a write to
   * local storage inside a state updater runs twice under React's strict double
   * invocation and would be a side effect in a function that is required to be
   * pure. The effect sees the session that was actually applied.
   */
  const put = useCallback((next: (current: Session) => Session) => setSession(next), [])

  useEffect(() => {
    if (store === null) return
    /*
      An empty session is not stored; it is cleared. Writing it back would leave
      a key behind that a reset had just removed — and *reset environment* on a
      shared link is a precondition rather than a convenience, so it has to
      leave nothing at all rather than leave an empty something.
    */
    if (isEmptySession(session)) clearSession(store)
    else saveSession(store, session)
  }, [store, session])

  const handle = useMemo<SessionHandle>(
    () => ({
      session,
      estate: estateWith(session),
      decide: (proposal, action, detail, period) => {
        /*
          The decision is built outside the updater on purpose: `decide` refuses
          an adjustment with nothing changed and a rejection with no reason by
          throwing, and a throw inside a state updater takes the screen down
          rather than the action.
        */
        const decision = decide(proposal, action, detail, period)
        put((current) => withDecision(current, decision))
      },
      raise: (request) => put((current) => raiseRequest(current, request)),
      raiseDemand: (demand) => put((current) => withDemand(current, demand)),
      withdrawDemand: (demandId) => put((current) => withoutDemand(current, demandId)),
      adjustAssumption: (entityId, coverage) => put((current) => withAssumedCoverage(current, entityId, coverage)),
      resetAssumptions: () => put((current) => withoutAssumptions(current)),
      reset: () => {
        setSession(EMPTY_SESSION)
        if (store !== null) clearSession(store)
      },
      exportText: () => serialiseSession(session),
      /*
        An imported file replaces rather than merges. Merging two sessions
        would have to decide what happens where both decided the same proposal
        differently, and any answer to that is the environment quietly
        overruling somebody — on the one screen whose whole subject is what a
        person decided.
      */
      importText: (text) => {
        const read = readSession(text)
        /*
          A file that could not be read changes nothing. Replacing the session
          with an empty one would mean a visitor who picked the wrong file lost
          an afternoon of decisions to a mistake they had not made yet.
        */
        if (read.ok) put(() => read.session)
        return read
      },
    }),
    [session, put, store],
  )

  return <SessionContext.Provider value={handle}>{children}</SessionContext.Provider>
}

export function useSession(): SessionHandle {
  return useContext(SessionContext)
}

/** The estate alone, for the many screens that read figures and take no decisions. */
export function useEstate(): Estate {
  return useContext(SessionContext).estate
}
