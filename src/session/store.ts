import type { SessionState } from './types'

export const STORAGE_KEY = 'fr-change-process-session'

export function emptySession(): SessionState {
  return { version: 1, stepInputs: {}, responses: [], additions: [], commitments: {} }
}

/**
 * Guards against more than a bare `{ version: 1 }`: a hand-edited or
 * older-version file that passes the version check but is missing one of
 * the four fields (or has the wrong shape for one) would otherwise reach a
 * component expecting e.g. `session.responses` to be an array. We only
 * check the outer shape, not the contents of each record/array entry -
 * that would mean reimplementing the type system here for little benefit,
 * given that a corrupt entry deeper down still degrades to an empty
 * session at worst, never a throw.
 */
function isSession(value: unknown): value is SessionState {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return (
    candidate.version === 1 &&
    typeof candidate.stepInputs === 'object' &&
    candidate.stepInputs !== null &&
    !Array.isArray(candidate.stepInputs) &&
    Array.isArray(candidate.responses) &&
    Array.isArray(candidate.additions) &&
    typeof candidate.commitments === 'object' &&
    candidate.commitments !== null &&
    !Array.isArray(candidate.commitments)
  )
}

export function parseSession(text: string): SessionState | null {
  try {
    const parsed: unknown = JSON.parse(text)
    return isSession(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function serialiseSession(session: SessionState): string {
  return JSON.stringify(session, null, 2)
}

export function loadSession(): SessionState {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw === null) return emptySession()
  return parseSession(raw) ?? emptySession()
}

/**
 * `localStorage.setItem` can throw - storage full, or blocked entirely in
 * private/incognito modes in some browsers. This runs mid-session, often
 * from a React event handler or effect while an initiative owner is
 * present, so we never let the exception propagate: crashing the UI is
 * worse than a failed save. Instead we report success as a boolean -
 * `true` once the write has actually landed in storage, `false` when it
 * did not - so the caller can decide what to do about a failed save
 * (warn, retry, whatever), without this module dictating that policy.
 */
export function saveSession(session: SessionState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, serialiseSession(session))
    return true
  } catch {
    return false
  }
}
