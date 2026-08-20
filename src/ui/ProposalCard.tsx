import { useState } from 'react'
import {
  CONFIDENCE_LABELS,
  DEFAULT_WORDING,
  type Decision,
  type DecisionDetail,
  type Proposal,
  type ProposalAction,
} from '../model/proposals'
import { periodLabel, type Period } from '../model/periods'

/**
 * ONE PROPOSAL, ITS BASIS, ITS UNCERTAINTY, AND THE THREE THINGS A PERSON CAN
 * DO WITH IT.
 *
 * This is the only place in the environment that draws a decision. Every
 * screen that offers one hands over a Proposal and is told what the visitor
 * did; none of them draws a button of its own. That is not tidiness — a
 * per-screen action model is what makes "you can act anywhere" unaffordable,
 * and no single screen would ever exercise all six states below, so the ones
 * nobody rehearsed would be exactly the ones a visitor found.
 *
 * **The order on the card is the order of the argument**: what is proposed,
 * what it rests on, where it is unsure, and only then what you can do about
 * it. A card that led with three buttons would be asking for a decision
 * before it had given the grounds for one, which is the behaviour this whole
 * environment exists to argue against.
 *
 * **Two of the three actions ask a question back.** An adjustment that does
 * not say what changed and a rejection with no reason are decisions nobody
 * can account for afterwards, so the confirm button stays disabled until the
 * field has something in it — the refusal is enforced in the model as well
 * (`decide`), because a screen is the wrong place for the only copy of a rule.
 *
 * **A decided proposal shows its decision.** Leaving the three buttons up
 * after a decision would let a second click silently overwrite the first, and
 * would tell a visitor coming back to the screen nothing about what they had
 * already done.
 */

export function ProposalCard({
  proposal,
  decision,
  period,
  onDecide,
}: {
  proposal: Proposal
  /** What the visitor already decided, or null while it is still on offer. */
  decision: Decision | null
  /** The period the visitor is standing in, for the decision they are about to take. */
  period: Period
  onDecide: (action: ProposalAction, detail: DecisionDetail) => void
}) {
  /**
   * Which action is being filled in, if any. Component state rather than URL
   * state: a half-typed rejection is not a finding anybody would send to a
   * colleague, and it should not survive a shared link either.
   */
  const [asking, setAsking] = useState<'adjust' | 'reject' | null>(null)
  const [text, setText] = useState('')

  /**
   * What the three actions are called on this proposal. It comes off the
   * proposal rather than from a prop, because the kind of thing being proposed
   * decides the verbs and a screen choosing them would be a second place the
   * action model lives. On a deviation they are correct · re-request · accept
   * with a reason, and printing "Reject" over the third would have a visitor
   * misreading their own trail for the rest of the session.
   */
  const wording = proposal.wording ?? DEFAULT_WORDING

  const ready = text.trim() !== ''
  const fieldId = `proposal-${proposal.id}-${asking ?? 'none'}`

  function close() {
    setAsking(null)
    setText('')
  }

  return (
    <section className="proposal" data-testid={`proposal-${proposal.id}`}>
      <header className="proposal__head">
        <span className="proposal__kicker">Proposed</span>
        <span className={`tag tag--confidence-${proposal.confidence.level}`}>
          {CONFIDENCE_LABELS[proposal.confidence.level]}
        </span>
      </header>

      <p className="proposal__proposes">{proposal.proposes}</p>

      <dl className="proposal__basis">
        {proposal.basis.map((line) => (
          <div className="proposal__basis-line" key={line.what}>
            <dt>{line.what}</dt>
            <dd>{line.detail}</dd>
          </div>
        ))}
      </dl>

      <p className="proposal__confidence" data-testid="proposal-confidence">
        {proposal.confidence.because}
      </p>

      {proposal.openQuestion !== null && (
        <p className="proposal__open" data-testid="proposal-open-question">
          <strong>Open question · </strong>
          {proposal.openQuestion}
        </p>
      )}

      {/*
        WHAT WOULD HAVE CHANGED MY MIND, AFTER THE UNCERTAINTY AND BEFORE THE
        BUTTONS.

        The order on this card is the order of the argument, and this is the
        line that turns reading into checking: the open question says where the
        agent does not know, and this says which single fact the answer rests
        on — so a person who wants to test the proposal knows where to go rather
        than only how much to doubt. It comes off the proposal, computed in the
        derivation that reached it; a sentence composed here would read
        plausibly for months after the reasoning under it had moved.
      */}
      <p className="proposal__counterfactual" data-testid="proposal-counterfactual">
        <strong>What would change this · </strong>
        {proposal.wouldChange.hinges} {proposal.wouldChange.otherwise}
      </p>

      {decision !== null ? (
        <p className="proposal__decision" data-testid="proposal-decision">
          <strong>{wording.decided[decision.action]}</strong> in {periodLabel(decision.period)}
          {decision.adjustment !== undefined && <> — {decision.adjustment}</>}
          {decision.reason !== undefined && <> — {decision.reason}</>}
        </p>
      ) : asking === null ? (
        <div className="proposal__actions">
          <button className="button" type="button" onClick={() => onDecide('accept', {})}>
            {wording.accept}
          </button>
          <button className="button button--quiet" type="button" onClick={() => setAsking('adjust')}>
            {wording.adjust}
          </button>
          <button className="button button--quiet" type="button" onClick={() => setAsking('reject')}>
            {wording.reject}
          </button>
        </div>
      ) : (
        <div className="proposal__ask">
          <label className="proposal__label" htmlFor={fieldId}>
            {asking === 'adjust' ? wording.askAdjust : wording.askReject}
          </label>
          <textarea
            className="proposal__field"
            id={fieldId}
            rows={2}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <div className="proposal__actions">
            <button
              className="button"
              type="button"
              disabled={!ready}
              onClick={() => {
                onDecide(asking, asking === 'adjust' ? { adjustment: text.trim() } : { reason: text.trim() })
                close()
              }}
            >
              {asking === 'adjust' ? 'Record adjustment' : 'Record rejection'}
            </button>
            <button className="button button--quiet" type="button" onClick={close}>
              Cancel
            </button>
          </div>
          {/*
            The period the decision would be taken in, stated before it is
            taken rather than discovered afterwards. Every figure here is as
            at a period and a decision is no exception: taken in March 2023 it
            applies from March 2023, and a visitor who has been walking the
            history should not have to infer that.
          */}
          <p className="proposal__as-at">Recorded as at {periodLabel(period)}.</p>
        </div>
      )}
    </section>
  )
}
