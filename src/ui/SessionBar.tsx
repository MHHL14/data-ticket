import { useRef, useState } from 'react'
import { useSession } from './SessionContext'

/**
 * WHAT THIS VISITOR HAS DONE, AND THE THREE THINGS THEY CAN DO WITH IT.
 *
 * It sits in the top bar beside the period switch, because those are the two
 * controls that change what every figure on every screen says. The period
 * moves the estate through time; this one moves it through what somebody
 * decided. A visitor who has taken a decision and cannot see anywhere that
 * they took one has been given a button that lit up.
 *
 * **Reset is a precondition rather than a convenience.** On a link shared
 * around a management team, two weeks in, the environment is full of other
 * people's decisions — and a visitor who cannot clear them is not being shown
 * this estate, they are being shown somebody else's reading of it. It is also
 * the one control here that destroys work, three inches from the control
 * people click most, so it asks first.
 *
 * **Export is a plain link, not a script.** The session is small and it is
 * already text, so the file is the text: no object URL to revoke, nothing to
 * clean up, and a reader can see what would be downloaded by looking at the
 * href. Import replaces rather than merges, for the reason given in
 * `SessionContext`.
 */
export function SessionBar() {
  const { session, reset, exportText, importText } = useSession()
  const [asking, setAsking] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const decisions = session.decisions.length
  const requests = session.requests.length
  const nothing = decisions === 0 && requests === 0

  const parts = [
    decisions > 0 ? `${decisions} ${decisions === 1 ? 'decision' : 'decisions'}` : null,
    requests > 0 ? `${requests} ${requests === 1 ? 'request' : 'requests'}` : null,
  ].filter((part): part is string => part !== null)

  return (
    <div className="shell__session">
      <span className="shell__session-count" data-testid="session-count">
        {nothing ? 'Nothing decided yet' : parts.join(' · ')}
      </span>

      <a
        className="shell__session-link"
        download="fr-ecosystem-session.json"
        href={`data:application/json;charset=utf-8,${encodeURIComponent(exportText())}`}
      >
        Export
      </a>

      {/*
        A file input styled out of the way, with a label doing the asking. The
        native control renders "No file chosen" beside itself, which in a bar
        this size reads as a broken layout rather than a state.
      */}
      <label className="shell__session-link" htmlFor="session-import">
        Import
      </label>
      <input
        className="shell__sr-only"
        id="session-import"
        ref={file}
        type="file"
        accept="application/json,.json"
        onChange={async (event) => {
          const chosen = event.target.files?.[0]
          if (chosen === undefined) return
          importText(await chosen.text())
          /*
            Cleared so that choosing the same file twice fires a change both
            times. Without it a visitor who reset and then re-imported the file
            they had just exported would get nothing, with no way to tell
            whether the import or the reset had failed.
          */
          if (file.current !== null) file.current.value = ''
        }}
      />

      {asking ? (
        <>
          <button
            className="shell__session-link"
            type="button"
            onClick={() => {
              reset()
              setAsking(false)
            }}
          >
            Discard them
          </button>
          <button className="shell__session-link" type="button" onClick={() => setAsking(false)}>
            Keep them
          </button>
        </>
      ) : (
        <button className="shell__session-link" type="button" onClick={() => setAsking(true)}>
          Reset
        </button>
      )}
    </div>
  )
}
