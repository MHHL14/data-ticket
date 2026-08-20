import {
  EMPTY_SESSION,
  SESSION_KEY,
  decisionFor,
  loadSession,
  parseSession,
  raiseRequest,
  saveSession,
  serialiseSession,
  withDecision,
  type RaisedRequest,
} from './session'
import { decide, termApprovalProposals } from './proposals'

/**
 * What this visitor did, and nothing else. The estate is not in here: a
 * session that carried a copy of the record would be a second source of truth
 * for figures the whole environment insists are counted rather than stored.
 */

const AT_2026 = '2026-06'
const proposal = termApprovalProposals(AT_2026)[0]!
const accepted = decide(proposal, 'accept', {}, AT_2026)

const REQUEST: RaisedRequest = {
  id: 'request-1',
  wording: 'lifetime expected loss by vintage',
  period: AT_2026,
  carried: [{ what: 'The wording', detail: 'lifetime expected loss by vintage' }],
  waitingOn: 'The lexicon approval queue',
}

describe('a session', () => {
  test('starts with nothing decided and nothing asked for', () => {
    expect(EMPTY_SESSION.decisions).toEqual([])
    expect(EMPTY_SESSION.requests).toEqual([])
  })

  test('records a decision, and finds it again by the proposal it was taken on', () => {
    const session = withDecision(EMPTY_SESSION, accepted)

    expect(session.decisions).toEqual([accepted])
    expect(decisionFor(session, proposal.id)).toEqual(accepted)
    expect(decisionFor(session, 'term-approval:nothing')).toBeNull()
  })

  /**
   * Deciding twice on one proposal is one decision, not two. A trail with
   * both in it would count the same act twice on the closing screen, and the
   * overlay would have to pick one without saying which.
   */
  test('a second decision on the same proposal replaces the first', () => {
    const rejected = decide(proposal, 'reject', { reason: 'Wrong population.' }, AT_2026)
    const session = withDecision(withDecision(EMPTY_SESSION, accepted), rejected)

    expect(session.decisions).toEqual([rejected])
  })

  test('leaves the session it was given alone', () => {
    const before = withDecision(EMPTY_SESSION, accepted)
    withDecision(before, decide(proposal, 'reject', { reason: 'no' }, AT_2026))

    expect(before.decisions).toEqual([accepted])
    expect(EMPTY_SESSION.decisions).toEqual([])
  })

  test('records a request the visitor raised, with what the search already knew', () => {
    const session = raiseRequest(EMPTY_SESSION, REQUEST)

    expect(session.requests).toEqual([REQUEST])
    expect(session.decisions).toEqual([])
  })
})

describe('carrying a session out and back', () => {
  test('exports and imports back to the same session', () => {
    const session = raiseRequest(withDecision(EMPTY_SESSION, accepted), REQUEST)

    expect(parseSession(serialiseSession(session))).toEqual(session)
  })

  test('survives a round trip through storage', () => {
    const storage = new Map<string, string>()
    const fake = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
      removeItem: (key: string) => void storage.delete(key),
    }
    const session = withDecision(EMPTY_SESSION, accepted)

    saveSession(fake, session)
    expect(storage.has(SESSION_KEY)).toBe(true)
    expect(loadSession(fake)).toEqual(session)
  })

  test('nothing stored is an empty session rather than an error', () => {
    expect(parseSession(null)).toEqual(EMPTY_SESSION)
    expect(parseSession('')).toEqual(EMPTY_SESSION)
  })
})

/**
 * A stored session outlives the code that wrote it. On a shared link two weeks
 * old, the thing in local storage may have been written by a version of this
 * environment that no longer exists — and a blank screen with a stack trace is
 * the one failure this environment cannot afford in front of the people it is
 * being shown to.
 */
describe('a session that cannot be trusted', () => {
  test('discards anything that is not a session at all', () => {
    expect(parseSession('not json')).toEqual(EMPTY_SESSION)
    expect(parseSession('[]')).toEqual(EMPTY_SESSION)
    expect(parseSession('null')).toEqual(EMPTY_SESSION)
    expect(parseSession('{"decisions":"lots"}')).toEqual(EMPTY_SESSION)
  })

  test('discards a session written by a version this one cannot read', () => {
    expect(parseSession(JSON.stringify({ version: 99, decisions: [], requests: [] }))).toEqual(EMPTY_SESSION)
  })

  /**
   * One unreadable decision is not a reason to throw away the other nine.
   * They are what the visitor did, and this is the screen that tells them so.
   */
  test('drops the entries it cannot read and keeps the ones it can', () => {
    const session = parseSession(
      JSON.stringify({
        version: 1,
        decisions: [
          accepted,
          { proposalId: 'x', action: 'demolish', period: AT_2026, effect: accepted.effect },
          { proposalId: 'y', action: 'adjust', period: AT_2026, effect: accepted.effect },
          { proposalId: 'z', action: 'accept', period: 'the future', effect: accepted.effect },
          { proposalId: 'w', action: 'accept', period: AT_2026, effect: { kind: 'do-something-else' } },
        ],
        requests: [REQUEST, { id: 'broken' }],
      }),
    )

    expect(session.decisions).toEqual([accepted])
    expect(session.requests).toEqual([REQUEST])
  })

  test('a decision that lost what it was for is not kept', () => {
    const session = parseSession(
      JSON.stringify({
        version: 1,
        decisions: [{ proposalId: 'y', action: 'reject', period: AT_2026, effect: accepted.effect }],
        requests: [],
      }),
    )

    expect(session.decisions).toEqual([])
  })

  test('storage that cannot be read at all is an empty session', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {},
      removeItem: () => {},
    }

    expect(loadSession(broken)).toEqual(EMPTY_SESSION)
  })
})
