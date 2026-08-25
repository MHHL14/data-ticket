import {
  EMPTY_SESSION,
  SESSION_KEY,
  decisionFor,
  isEmptySession,
  loadSession,
  parseSession,
  raiseRequest,
  saveSession,
  serialiseSession,
  withAssumedCoverage,
  withBankProfileValue,
  withDecision,
  withoutAssumedCoverage,
  withoutAssumptions,
  withoutBankProfileValue,
  type RaisedRequest,
} from './session'
import { decide, termApprovalProposals } from './proposals'
import type { FieldValue } from './fields'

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

/**
 * AN ASSUMPTION SOMEBODY DISAGREED WITH.
 *
 * The coverage each entity delivers is labelled an assumption on the
 * provenance page, and an assumption a reader can only disagree with is a
 * wall. What is stored is the number the person supplied and nothing counted
 * from it — the same rule every other thing in this file obeys.
 */
describe('an assumption set to what the visitor believes', () => {
  test('starts with nothing adjusted', () => {
    expect(EMPTY_SESSION.assumedCoverage).toEqual({})
  })

  test('holds the number the visitor supplied, per entity', () => {
    const session = withAssumedCoverage(withAssumedCoverage(EMPTY_SESSION, 'mainbank', 0.6), 'ics', 0.5)
    expect(session.assumedCoverage).toEqual({ mainbank: 0.6, ics: 0.5 })
  })

  /**
   * Setting one back removes the key rather than writing the record's own
   * figure into it. On screen the two look identical and they are not the same
   * statement: a key holding the record's figure is somebody who considered it
   * and agreed, a missing key is the record speaking for itself.
   */
  test('setting one back leaves the others, and leaves no key behind', () => {
    const session = withoutAssumedCoverage(
      withAssumedCoverage(withAssumedCoverage(EMPTY_SESSION, 'mainbank', 0.6), 'ics', 0.5),
      'mainbank',
    )

    expect(session.assumedCoverage).toEqual({ ics: 0.5 })
    expect('mainbank' in session.assumedCoverage).toBe(false)
  })

  test('every assumption back to the record in one act', () => {
    const session = withAssumedCoverage(withAssumedCoverage(EMPTY_SESSION, 'mainbank', 0.6), 'ics', 0.5)
    expect(withoutAssumptions(session).assumedCoverage).toEqual({})
  })

  /**
   * It moves several hundred figures across the environment. A session holding
   * one that reported itself empty would be cleared from storage on the next
   * write, and the visitor's adjustment would be gone on reload.
   */
  test('counts as something the visitor did', () => {
    expect(isEmptySession(EMPTY_SESSION)).toBe(true)
    expect(isEmptySession(withAssumedCoverage(EMPTY_SESSION, 'mainbank', 0.6))).toBe(false)
  })

  test('survives being written out and read back', () => {
    const session = withAssumedCoverage(EMPTY_SESSION, 'mainbank', 0.6)
    expect(parseSession(serialiseSession(session)).assumedCoverage).toEqual({ mainbank: 0.6 })
  })

  /**
   * A share of a book is a number between nought and one. A percentage
   * hand-edited into the file as 85, a NaN or a string is not one, and
   * carrying it through would put a cell reading 8500% on the screen whose
   * whole claim is that its arithmetic holds. Dropped entry by entry, for the
   * reason one bad decision does not discard the other nine.
   */
  test('drops a stored figure that is not a share of a book, and keeps the ones that are', () => {
    const session = parseSession(
      JSON.stringify({
        version: 1,
        decisions: [],
        requests: [],
        assumedCoverage: { mainbank: 0.6, ics: 85, new10: 'lots', neuflize: -0.2, aahg: Number.NaN, clearing: 1 },
      }),
    )

    expect(session.assumedCoverage).toEqual({ mainbank: 0.6, clearing: 1 })
  })

  /** A session written before this existed is a session in which nothing was adjusted. */
  test('a file without the field reads as nothing adjusted', () => {
    expect(parseSession(JSON.stringify({ version: 1, decisions: [], requests: [] })).assumedCoverage).toEqual({})
  })
})

/**
 * A FACT ABOUT THIS BANK THAT SOMEBODY CORRECTED.
 *
 * The third thing in this file that cannot be derived, and it is here rather
 * than only beside the eight it belongs to for one reason: whoever changes the
 * rules of this file — what an empty session is, what survives a write, what
 * a bad entry costs the good ones — reads this file, and a guard sited two
 * files away is a guard they will not see. What it holds is what the visitor
 * changed and nothing else; the eight as they stand are resolved from the
 * register at the moment they are shown, in `bankProfile.ts`.
 */
describe('a fact about the bank the visitor corrected', () => {
  const significant: FieldValue = { kind: 'choice', option: 'significant' }
  const perInstrument: FieldValue = { kind: 'measure', amount: 40_000, unit: 'EUR', basis: 'per-instrument' }

  test('starts with nothing corrected', () => {
    expect(EMPTY_SESSION.bankProfile).toEqual({})
  })

  test('holds what the visitor changed, per field', () => {
    const session = withBankProfileValue(
      withBankProfileValue(EMPTY_SESSION, 'criticality', significant),
      'thresholds',
      perInstrument,
    )
    expect(session.bankProfile).toEqual({ criticality: significant, thresholds: perInstrument })
  })

  /**
   * Putting one back removes the key rather than writing the registered answer
   * into it, for the reason an assumption set back does: a key holding the
   * bank's own answer is somebody who considered it and agreed, a missing key
   * is the register speaking for itself — and only the second may follow the
   * register if the register ever changes.
   */
  test('putting one back leaves the others, and leaves no key behind', () => {
    const session = withoutBankProfileValue(
      withBankProfileValue(withBankProfileValue(EMPTY_SESSION, 'criticality', significant), 'thresholds', perInstrument),
      'criticality',
    )

    expect(session.bankProfile).toEqual({ thresholds: perInstrument })
    expect('criticality' in session.bankProfile).toBe(false)
  })

  /**
   * It changes what a whole chain of agents reads before any of them starts,
   * which is a larger act than most single decisions in here. A session
   * holding one and reporting itself empty would be cleared from storage on
   * the next write, and the visitor's perimeter would be gone on reload.
   */
  test('counts as something the visitor did', () => {
    expect(isEmptySession(withBankProfileValue(EMPTY_SESSION, 'criticality', significant))).toBe(false)
  })

  test('survives being written out and read back', () => {
    const session = withBankProfileValue(EMPTY_SESSION, 'thresholds', perInstrument)
    expect(parseSession(serialiseSession(session)).bankProfile).toEqual({ thresholds: perInstrument })
  })

  /**
   * Checked against the field it names, and dropped entry by entry. A rating
   * hand-edited to one the register does not offer would run three agents on a
   * criticality nobody can defend; discarding the visitor's other corrections
   * along with it would throw away the one thing in a session that cannot be
   * recomputed.
   */
  test('drops a stored correction that does not fit its field, and keeps the ones that do', () => {
    const session = parseSession(
      JSON.stringify({
        version: 1,
        decisions: [],
        requests: [],
        bankProfile: {
          criticality: { kind: 'choice', option: 'catastrophic' },
          'consolidation-basis': { kind: 'choice', option: 'liquidity' },
          'a-field-nobody-declared': { kind: 'text', text: 'x' },
        },
      }),
    )

    expect(session.bankProfile).toEqual({ 'consolidation-basis': { kind: 'choice', option: 'liquidity' } })
  })

  /** A session written before this existed is a session in which nothing was corrected. */
  test('a file without the field reads as nothing corrected', () => {
    expect(parseSession(JSON.stringify({ version: 1, decisions: [], requests: [] })).bankProfile).toEqual({})
  })
})
