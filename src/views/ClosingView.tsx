import { useState } from 'react'
import { content } from '../content'
import type { InitiativeId } from '../content'
import { parseSession, serialiseSession } from '../session/store'
import type { OpportunityResponse, SessionState, Verdict } from '../session/types'

interface Props {
  initiativeId: InitiativeId
  session: SessionState
  onSession: (next: SessionState) => void
}

const VERDICT_GROUPS: { verdict: Verdict; heading: string }[] = [
  { verdict: 'believe', heading: 'What you believe in' },
  { verdict: 'blocked', heading: 'What you ruled out' },
  { verdict: 'conditional', heading: 'What could work if…' },
]

/**
 * What closes an owner session: not a summary written afterwards, but the
 * four things the owner actually said, gathered from `session.responses` and
 * `session.additions` and shown back verbatim. What stayed with them in each
 * layer of the step panel is my proposal; everything here is theirs -
 * including, and especially, the notes behind a ruled-out or conditional
 * verdict, because a condition is a requirement in disguise, and the owner's
 * own additions, which matter more than anything on my cards and are
 * credited as theirs rather than folded silently into "what you believe in".
 *
 * The session lives only in this browser - the prototype is hosted
 * statically and nothing is stored on a server - so this is also where the
 * session becomes carryable: exported as formatted JSON named after the
 * initiative, or replaced wholesale by a file loaded back in. A failed
 * import says so rather than doing nothing, because a facilitator who
 * believes a load worked when it did not is worse off than one who knows it
 * failed.
 */
export function ClosingView({ initiativeId, session, onSession }: Props) {
  const initiative = content.initiatives.find((i) => i.id === initiativeId)!
  const [importError, setImportError] = useState<string | null>(null)
  // Local, not derived from the session prop on every render: a textarea whose
  // value comes straight from a prop the parent only updates via a fire-and-forget
  // callback cannot be typed into past a single character, since nothing forces a
  // re-render between keystrokes. Kept in sync explicitly at the one other place
  // this value changes from outside typing - a session import - rather than
  // through a generic effect, since that is the only such place.
  const [draftCommitment, setDraftCommitment] = useState(session.commitments[initiativeId] ?? '')

  const opportunityIds = new Set(
    content.opportunities.filter((o) => o.initiativeId === initiativeId).map((o) => o.id),
  )
  const responses = session.responses.filter((r) => opportunityIds.has(r.opportunityId))
  const ownAdditions = session.additions.filter((a) => a.initiativeId === initiativeId)

  function responsesFor(verdict: Verdict): OpportunityResponse[] {
    return responses.filter((r) => r.verdict === verdict)
  }

  function changeCommitment(next: string) {
    setDraftCommitment(next)
    onSession({ ...session, commitments: { ...session.commitments, [initiativeId]: next } })
  }

  function handleExport() {
    const fileName = `initiative-${initiative.number}-${initiative.id}.json`
    const blob = new Blob([serialiseSession(session)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.click()
    URL.revokeObjectURL(url)
  }

  async function handleImport(file: File) {
    const text = await file.text()
    const parsed = parseSession(text)
    if (parsed === null) {
      setImportError(`"${file.name}" could not be read as a session file. Nothing was changed.`)
      return
    }
    setImportError(null)
    setDraftCommitment(parsed.commitments[initiativeId] ?? '')
    onSession(parsed)
  }

  return (
    <section className="abn-closing" aria-labelledby="abn-closing-heading">
      <span className="abn-kicker">Closing</span>
      <h2 id="abn-closing-heading" className="abn-closing__heading">
        What you said
      </h2>
      <hr className="abn-gold-line" />
      <p className="abn-closing__intro">
        Not my summary — what you said, across this conversation. Worth carrying into the next one.
      </p>

      {VERDICT_GROUPS.map(({ verdict, heading }) => {
        const groupResponses = responsesFor(verdict)
        const showOwnAdditions = verdict === 'believe'
        const isEmpty = groupResponses.length === 0 && (!showOwnAdditions || ownAdditions.length === 0)
        const headingId = `abn-closing-${verdict}-heading`
        return (
          <section key={verdict} className="abn-closing__group" aria-labelledby={headingId}>
            <h3 id={headingId} className="abn-closing__group-heading">
              {heading}
            </h3>
            {isEmpty ? (
              <p className="abn-closing__empty">Nothing recorded here yet.</p>
            ) : (
              <ul className="abn-closing__list">
                {showOwnAdditions &&
                  ownAdditions.map((addition) => (
                    <li key={addition.id} className="abn-closing__item abn-closing__item--own">
                      <p className="abn-closing__item-title">{addition.title}</p>
                      <p className="abn-closing__item-credit">Your own idea · Step {addition.stepNumber}</p>
                    </li>
                  ))}
                {groupResponses.map((response) => {
                  const opportunity = content.opportunities.find((o) => o.id === response.opportunityId)
                  return (
                    <li key={response.opportunityId} className="abn-closing__item" data-verdict={verdict}>
                      <p className="abn-closing__item-title">{opportunity?.title ?? response.opportunityId}</p>
                      {response.note && <p className="abn-closing__item-note">{response.note}</p>}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}

      <div className="abn-closing__group">
        <h3 id="abn-closing-commitment-heading" className="abn-closing__group-heading">
          What you take on
        </h3>
        <textarea
          aria-labelledby="abn-closing-commitment-heading"
          className="abn-closing__commitment"
          value={draftCommitment}
          onChange={(e) => changeCommitment(e.target.value)}
          placeholder="What are you taking on from this conversation?"
          rows={3}
        />
      </div>

      <div className="abn-closing__transfer">
        <span className="abn-kicker">Carry this session</span>
        <p className="abn-closing__transfer-note">
          Nothing is stored on a server — this session lives only in this browser. Export it to keep a copy, or to
          hand it on. Importing a file replaces the whole session, not just this initiative&rsquo;s part.
        </p>
        <div className="abn-closing__transfer-actions">
          <button type="button" onClick={handleExport} className="abn-closing__export-btn">
            Export this session
          </button>
          <label htmlFor="abn-closing-import" className="abn-closing__import-label">
            Load a session file
          </label>
          <input
            id="abn-closing-import"
            type="file"
            accept="application/json,.json"
            className="abn-closing__import-input"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void handleImport(file)
            }}
          />
        </div>
        {importError && (
          <p role="alert" className="abn-closing__import-error">
            {importError}
          </p>
        )}
      </div>
    </section>
  )
}
