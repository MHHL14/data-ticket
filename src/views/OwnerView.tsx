import { useState } from 'react'
import { content } from '../content'
import type { InitiativeId, Owner } from '../content'
import { ProcessBar } from '../components/ProcessBar'
import { StepPanel } from '../components/StepPanel'
import { ClosingView } from './ClosingView'
import type { SessionState } from '../session/types'

interface Props {
  initiativeId: InitiativeId
  session: SessionState
  onSession: (next: SessionState) => void
  showFullNames: boolean
}

function ownerLabel(owners: Owner[], showFullNames: boolean): string {
  return owners.map((owner) => (showFullNames ? owner.fullName : owner.initials)).join(' & ')
}

/**
 * The screen an owner sits in front of for the length of the session: the ABN
 * lockup once, this initiative's number/title/owner, the seven-step chain with
 * this initiative's steps highlighted, and the three-layer panel for whichever
 * step is selected. The selected step is local UI state on purpose — it is not
 * part of what the owner said, so it must not be persisted and must not survive
 * navigating away and back.
 *
 * The own-opportunity control sits below the panel on every step, not only at
 * the end, because the best outcome of this session is an idea the owner
 * thought of himself. It is attached to whichever step is on screen when he
 * opens it, and to this initiative — and it refuses to save nothing.
 *
 * The closing view sits at the end of the page, always rendered rather than
 * gated behind reaching a particular step — this is one continuous
 * conversation, not a wizard with a final screen, and the facilitator scrolls
 * to it whenever the conversation actually closes.
 */
export function OwnerView({ initiativeId, session, onSession, showFullNames }: Props) {
  const initiative = content.initiatives.find((i) => i.id === initiativeId)!
  const [activeStep, setActiveStep] = useState(initiative.stepNumbers[0]!)
  const [isAdding, setIsAdding] = useState(false)
  const [draft, setDraft] = useState('')

  const step = content.steps.find((s) => s.number === activeStep)!
  const ownAdditions = session.additions.filter((a) => a.initiativeId === initiativeId)

  function startAdding() {
    setDraft('')
    setIsAdding(true)
  }

  function cancelAdding() {
    setDraft('')
    setIsAdding(false)
  }

  function saveAddition() {
    const title = draft.trim()
    if (title === '') return
    onSession({
      ...session,
      additions: [
        ...session.additions,
        {
          id: `own-${session.additions.length + 1}`,
          initiativeId,
          stepNumber: activeStep,
          title,
          note: '',
        },
      ],
    })
    setDraft('')
    setIsAdding(false)
  }

  return (
    <div className="abn-owner-view">
      <header className="abn-owner-view__header">
        <img src="/brand/abn-amro-logo.png" alt="ABN AMRO" className="abn-owner-view__logo" />
        <div>
          <span className="abn-kicker">Initiative {initiative.number}</span>
          <h1 className="abn-owner-view__title">{initiative.title}</h1>
          <p className="abn-owner-view__owners">{ownerLabel(initiative.owners, showFullNames)}</p>
        </div>
      </header>

      <ProcessBar highlightedSteps={initiative.stepNumbers} activeStep={activeStep} onSelect={setActiveStep} />

      <div className="abn-owner-view__body">
        <StepPanel step={step} initiativeId={initiativeId} session={session} onSession={onSession} />

        <section className="abn-owner-view__own" aria-labelledby="abn-owner-view-own-heading">
          <span className="abn-kicker">Your own ideas</span>
          <h2 id="abn-owner-view-own-heading" className="abn-owner-view__own-heading">
            Add an opportunity of your own
          </h2>
          <hr className="abn-gold-line" />
          <p className="abn-owner-view__own-intro">
            Everything above is my proposal. If something would help more, say so here — at any point, on any step.
          </p>

          {ownAdditions.length > 0 && (
            <ul className="abn-owner-view__own-list">
              {ownAdditions.map((addition) => (
                <li key={addition.id} className="abn-owner-view__own-item">
                  <span className="abn-kicker">Step {addition.stepNumber}</span>
                  <p className="abn-owner-view__own-item-title">{addition.title}</p>
                </li>
              ))}
            </ul>
          )}

          {isAdding ? (
            <div className="abn-owner-view__own-form">
              <label htmlFor="abn-owner-view-own-input" className="abn-owner-view__own-label">
                What would really help here?
              </label>
              <textarea
                id="abn-owner-view-own-input"
                className="abn-owner-view__own-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
              />
              <div className="abn-owner-view__own-actions">
                <button type="button" onClick={saveAddition} className="abn-owner-view__own-save">
                  Save this
                </button>
                <button type="button" onClick={cancelAdding} className="abn-owner-view__own-cancel">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={startAdding} className="abn-owner-view__own-add">
              Add your own opportunity
            </button>
          )}
        </section>

        <ClosingView initiativeId={initiativeId} session={session} onSession={onSession} />
      </div>
    </div>
  )
}
