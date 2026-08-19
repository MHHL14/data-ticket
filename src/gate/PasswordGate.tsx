import { useState, type FormEvent, type ReactNode } from 'react'

/**
 * A doorknob, not a lock — and it is worth writing that down rather than
 * leaving it implied, because a password field looks like security whether or
 * not it is any.
 *
 * The password below sits in a static bundle. Anyone who opens the source, or
 * the network tab, walks straight past it; it stops a stray visitor, not an
 * interested one. That is acceptable here for exactly two reasons, and only
 * while both hold: every figure behind this door is invented, and the build
 * blocks on system identifiers, so there is nothing behind it that would cost
 * anything to leak. It is not acceptable as a pattern for anything else.
 *
 * Real protection, where the hosting account allows it, comes from deployment
 * protection in front of this page — an access check that runs before the
 * bundle is ever served. This screen's job is smaller: it sets the frame
 * before the first screen, states in the same breath that the data is
 * synthetic, and keeps a link that gets forwarded from opening cold on a
 * table of numbers nobody has been told are invented.
 */

const PASSWORD = 'abn'

const STORAGE_KEY = 'fr-data-ecosystem:unlocked'

/**
 * Private browsing throws on sessionStorage rather than merely failing to
 * persist. Degrading to "ask again" is the right failure here — the cost is
 * one extra typing of three letters, and it beats a blank screen.
 */
export function isUnlocked(): boolean {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === 'yes'
  } catch {
    return false
  }
}

function rememberUnlock(): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, 'yes')
  } catch {
    // Nothing to do: the session simply asks again on the next load.
  }
}

export function clearUnlock(): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Already effectively cleared — there is no store to clear it from.
  }
}

export function PasswordGate({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(isUnlocked)
  const [entry, setEntry] = useState('')
  const [wrong, setWrong] = useState(false)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (entry === PASSWORD) {
      rememberUnlock()
      setUnlocked(true)
      return
    }
    // Say only that it is wrong. A hint about length or shape would be a
    // courtesy to the wrong person and no help at all to the right one.
    setWrong(true)
  }

  if (unlocked) return <>{children}</>

  return (
    <div className="gate">
      <div className="gate__card">
        <span className="gate__kicker">ABN AMRO · Finance &amp; Risk</span>
        <h1 className="gate__title">Data Ecosystem</h1>
        <hr className="gate__rule" />

        <p className="gate__lead">
          A working view of what we know about our reporting data: what we need, where it comes from, how it is built,
          and whether we can prove it.
        </p>

        <p className="gate__note">
          Every figure in here is synthetic. The structure is real — the questions, the chain, the way the answers are
          counted — but the data itself is invented.
        </p>

        <form className="gate__form" onSubmit={submit}>
          <label className="gate__label" htmlFor="gate-password">
            Password
          </label>
          <input
            className="gate__input"
            id="gate-password"
            type="password"
            value={entry}
            autoComplete="current-password"
            onChange={(event) => {
              setEntry(event.target.value)
              setWrong(false)
            }}
          />
          {wrong && (
            <p className="gate__error" role="alert">
              That password is not correct.
            </p>
          )}
          <button className="gate__submit" type="submit">
            Enter
          </button>
        </form>
      </div>
    </div>
  )
}
