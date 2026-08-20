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
/** What the last import did, in the words the bar says back. */
interface ImportSaid {
  ok: boolean
  text: string
}

export function SessionBar() {
  const { session, reset, exportText, importText } = useSession()
  const [asking, setAsking] = useState(false)
  const [said, setSaid] = useState<ImportSaid | null>(null)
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

          /*
            THE ONE FAILURE A VISITOR CAN CAUSE, AND IT USED TO PASS IN SILENCE.

            An unreadable file changed nothing on the screen, which is exactly
            what a *successful* import of an empty session looks like, and also
            what picking the wrong file looks like. Three situations, one
            indistinguishable outcome, and no way for the person to tell which
            of them had happened — on the one control in the environment that
            can lose their afternoon's work.

            So it says, in both directions: what came in, or what could not, and
            what the file would have to be. The failing case names the file,
            because the commonest cause is the wrong file rather than a broken
            one.
          */
          const read = importText(await chosen.text())
          setSaid(
            read.ok
              ? { ok: true, text: `${chosen.name} read.` }
              : {
                  ok: false,
                  /*
                    Short enough to fit the bar at 1280 without being clipped —
                    a message that has to be widened to be read is a message
                    half the room will not read. The file is named because the
                    commonest cause is the wrong file rather than a broken one,
                    and the reason is named because "it failed" leaves somebody
                    trying the same file twice.
                  */
                  text: `${chosen.name} could not be read: ${read.why}.`,
                },
          )

          /*
            Cleared so that choosing the same file twice fires a change both
            times. Without it a visitor who reset and then re-imported the file
            they had just exported would get nothing, with no way to tell
            whether the import or the reset had failed.
          */
          if (file.current !== null) file.current.value = ''
        }}
      />

      {/*
        Announced as well as drawn: the visitor's attention is on the file
        dialog they have just dismissed, not on a bar at the top of the screen,
        and a failure they do not notice is a failure that did not happen as far
        as they are concerned.
      */}
      {said !== null && (
        <span
          className={said.ok ? 'shell__session-said' : 'shell__session-said shell__session-said--wrong'}
          data-testid="import-said"
          role="status"
        >
          {said.text}
        </span>
      )}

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
