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
import { useEstate } from './SessionContext'

/** How many comparable decisions a card prints before it starts counting them. */
const CITED = 3

const DECIDED: Record<ProposalAction, string> = {
  accept: 'was taken as proposed',
  adjust: 'was taken on different terms',
  reject: 'was declined',
}

/**
 * WHAT THE BANK HAS ALREADY DECIDED ABOUT A QUESTION OF THIS SHAPE.
 *
 * The compounding half of the argument, and it belongs on the card rather than
 * on a screen of its own: it is worth nothing filed somewhere a person would
 * have to go and look, and worth the whole of the weeks it saves sitting where
 * they are about to act. Approving stops being an investigation into what has
 * been done before and becomes a decision taken against it.
 *
 * **It says plainly when there is none.** A first decision of its kind has no
 * precedent, and an environment that reached for the nearest thing that looked
 * like one would be worse than an environment with none — the invented
 * precedent is the one that gets cited afterwards. So the empty state is not an
 * absence to hide: it is where the argument is actually made, because it says
 * what this decision becomes.
 */
function Precedents({ proposal, period }: { proposal: Proposal; period: Period }) {
  const cited = useEstate().precedentsFor(proposal, period)

  if (cited.length === 0) {
    return (
      <p className="proposal__precedent proposal__precedent--none" data-testid="proposal-no-precedent">
        <strong>No comparable decision stands behind this one. </strong>
        {/*
          THE CLASS SET APART, BECAUSE IT WOULD NOT SURVIVE BEING RUN INTO THE
          SENTENCE.

          This read "Nothing in this record settles {question} yet". Two of the
          three classes are clauses rather than nouns, so the month's checks
          printed *nothing in this record settles what to do about a check that
          failed yet* — a sentence a reader has to take two runs at, on the one
          line whose whole job is to be plain. Set apart between dashes, all
          three read as what they are: a kind of question.
        */}
        Nothing of this kind — {proposal.settles.question} — has been decided in this record before, so this would be
        the first, and it becomes the precedent the next one is decided against. That is where the return on any of this
        actually is: the investigation is what takes the weeks, and it only has to happen once.
      </p>
    )
  }

  return (
    <div className="proposal__precedent" data-testid="proposal-precedent">
      <p className="proposal__precedent-head">
        <strong>
          {cited.length} comparable earlier {cited.length === 1 ? 'decision' : 'decisions'} on{' '}
          {proposal.settles.question} ·{' '}
        </strong>
        Settling this is a decision taken against {cited.length === 1 ? 'it' : 'them'} rather than an investigation into
        what was done before.
      </p>
      <ul className="proposal__precedent-list">
        {cited.slice(0, CITED).map((entry) => (
          <li key={entry.proposalId}>
            <span className="proposal__precedent-what">{entry.proposed}</span>
            <span className="proposal__precedent-who">
              {/* What was decided, by which desk, and on what grounds — the three things §7 asks of a precedent. */}
              It {DECIDED[entry.action]} at {entry.desk}’s desk, as at {periodLabel(entry.period)}. {entry.grounds}
            </span>
          </li>
        ))}
      </ul>
      {cited.length > CITED && (
        <p className="proposal__precedent-more">
          And {cited.length - CITED} more in the trail, all of them settling {proposal.settles.question}.
        </p>
      )}
    </div>
  )
}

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
  proposesAlready = false,
}: {
  proposal: Proposal
  /** What the visitor already decided, or null while it is still on offer. */
  decision: Decision | null
  /** The period the visitor is standing in, for the decision they are about to take. */
  period: Period
  onDecide: (action: ProposalAction, detail: DecisionDetail) => void
  /**
   * WHETHER THE LINE THIS PROPOSES IS ALREADY ON THE SCREEN, AN INCH ABOVE THE
   * CARD.
   *
   * True on exactly one shape: a table row whose own cell *is* what the agent
   * proposes — the approval queue is the whole of it, fourteen rows each
   * reading *approve this term into the lexicon* — opened to show the argument
   * under it. Printed again at the top of the card, that sentence does not read
   * as a layout repeating itself. It reads as two proposals about one term.
   *
   * Which of the two copies to drop is decided by which one a reader needs to
   * navigate by, and in a table that is always the row: it is what they clicked
   * and what they will look for when they close it again. So the card gives its
   * line up and keeps everything the row cannot carry.
   */
  proposesAlready?: boolean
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

      {!proposesAlready && <p className="proposal__proposes">{proposal.proposes}</p>}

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

      <Precedents proposal={proposal} period={period} />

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
