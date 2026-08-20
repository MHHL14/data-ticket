import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import {
  EMPTY_SESSION,
  clearSession,
  loadSession,
  parseSession,
  raiseRequest,
  saveSession,
  serialiseSession,
  withDecision,
  type RaisedRequest,
  type Session,
  type SessionStorage,
} from '../model/session'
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
  /** Back to the estate as it shipped. On a shared link this is a precondition, not a convenience. */
  reset: () => void
  /** The session as a file's worth of text, and the same read back in. */
  exportText: () => string
  importText: (text: string) => void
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
  reset: () => {},
  exportText: () => serialiseSession(EMPTY_SESSION),
  importText: () => {},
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

  const put = useCallback(
    (next: Session) => {
      setSession(next)
      if (store !== null) saveSession(store, next)
    },
    [store],
  )

  const handle = useMemo<SessionHandle>(
    () => ({
      session,
      estate: estateWith(session),
      decide: (proposal, action, detail, period) => put(withDecision(session, decide(proposal, action, detail, period))),
      raise: (request) => put(raiseRequest(session, request)),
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
      importText: (text) => put(parseSession(text)),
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
