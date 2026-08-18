import { beforeEach, describe, expect, test, vi } from 'vitest'
import { STORAGE_KEY, emptySession, loadSession, saveSession, serialiseSession, parseSession } from './store'

beforeEach(() => {
  localStorage.clear()
})

describe('session store', () => {
  test('returns an empty session when nothing is stored', () => {
    expect(loadSession()).toEqual(emptySession())
  })

  test('round-trips a saved session', () => {
    const session = emptySession()
    session.commitments['translation'] = 'I will free up two SMEs for the mapping work.'
    saveSession(session)
    expect(loadSession().commitments['translation']).toBe('I will free up two SMEs for the mapping work.')
  })

  test('writes under a stable storage key', () => {
    saveSession(emptySession())
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull()
  })

  test('falls back to an empty session when the stored value is corrupt', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    expect(loadSession()).toEqual(emptySession())
  })

  test('falls back to an empty session on an unknown version', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 99 }))
    expect(loadSession()).toEqual(emptySession())
  })

  test('serialises to formatted json and parses back', () => {
    const session = emptySession()
    session.additions.push({ id: 'a1', initiativeId: 'sourcing', stepNumber: 3, title: 'Reuse earlier agreements', note: 'Raised by the owner.' })
    const text = serialiseSession(session)
    expect(text).toContain('\n')
    expect(parseSession(text)!.additions[0]!.title).toBe('Reuse earlier agreements')
  })

  test('parsing rubbish returns null rather than throwing', () => {
    expect(parseSession('not json at all')).toBeNull()
  })

  test('every empty session is a fresh object', () => {
    const first = emptySession()
    first.commitments['translation'] = 'changed'
    expect(emptySession().commitments).toEqual({})
  })

  test('falls back to an empty session when a required field is missing', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1 }))
    expect(loadSession()).toEqual(emptySession())
  })

  test('falls back to an empty session when a field has the wrong shape', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, stepInputs: {}, responses: 'not an array', additions: [], commitments: {} }),
    )
    expect(loadSession()).toEqual(emptySession())
  })

  test('reports success when storage accepts the write', () => {
    expect(saveSession(emptySession())).toBe(true)
  })

  test('reports failure when storage rejects the write', () => {
    // jsdom's Storage uses named-property-setter semantics, so a plain
    // `localStorage.setItem = fn` assignment is treated as storing a value
    // under the key "setItem" rather than overriding the method - it does
    // not actually intercept calls. Spying on the prototype method does.
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage full')
    })
    try {
      expect(saveSession(emptySession())).toBe(false)
    } finally {
      spy.mockRestore()
    }
  })
})
