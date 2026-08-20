import type { ViewState } from '../routes'
import { destinationLabel } from '../model/destinations'
import { useCaseById } from '../model/useCases'

/*
  Requirements and the consumer list both come through the session layer now.
  This is the screen whose whole subject is that every figure here reconciles
  with every other one, so it is the last place that may go on counting ten
  consumers while the nav, the requirements screen and the lineage anchor list
  all count eleven.
*/
import { attributes } from '../model/attributes'
import { entities } from '../model/entities'
import { CURRENT_PERIOD, periods, periodLabel } from '../model/periods'
import { PROVENANCE_CLAIMS, PROVENANCE_LABELS, PROVENANCE_TIERS } from '../model/provenance'
import { useEstate, useSession } from '../ui/SessionContext'

/**
 * The page that exists so that it can be found.
 *
 * Somebody will probably never open it, and that does not matter: what it
 * costs to have is a screen, and what it buys is the difference between a
 * labelled assumption and an unannounced one. A reader who finds one visibly
 * marked assumption stops mistrusting the rest of the figures. A reader who
 * finds an unmarked one mistrusts all of them, including the true ones.
 *
 * Every number below is counted from the same model the rest of the
 * environment counts from — including the numbers about the model. A page
 * arguing that nothing here is written down cannot itself write anything
 * down.
 */
export function ProvenancePanel({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const estate = useEstate()
  /*
    The way back is to wherever the visitor was, which since this environment
    grew a second group in the nav is not necessarily a block. Naming it by
    label rather than by looking a block up keeps a button that reads "Back to
    Architecture" from being an exception somebody has to remember to add.
  */
  const back = destinationLabel(view.destination)
  const consumers = estate.consumers(CURRENT_PERIOD)

  return (
    <section className="list">
      <header className="list__head">
        <h1 className="list__title">Where these numbers come from</h1>
        <hr className="list__rule" />
        <p className="list__caption">
          Nothing here is stored. Every figure on every screen is counted at the moment it is shown, from a model of{' '}
          <strong>{attributes.length} attributes</strong>, {estate.termTotal()} lexicon terms, {consumers.length} consumers and{' '}
          {entities.length} delivering entities over {periods.length} month-ends. The requirements raised as at{' '}
          {periodLabel(CURRENT_PERIOD)} number {estate.requirementTotal(CURRENT_PERIOD)} — a figure that climbs across the history,
          because requirements accumulate and this counts the ones that had been raised by the period you chose.
        </p>
        <p className="list__caption">
          That makes the figures consistent. It does not make them true. So each of the {consumers.length} consumers
          carries one of {PROVENANCE_TIERS.length} provenance tiers, and the tier is printed next to its name wherever the consumer appears
          — in a drawer, in a conflict, in a list. The label is always there, which is the point of it.
        </p>
        {/*
          The figure beside each consumer used to be its declared total, on a
          page whose opening sentence gives the requirements raised as at the
          chosen period. At any period but the last the ten numbers summed to
          558 under a headline of 461 — the kind of arithmetic a reader checks
          on a page that is asking to be trusted about arithmetic.
        */}
        <p className="list__caption">
          The figure beside each consumer below is what that consumer had raised as at {periodLabel(CURRENT_PERIOD)}, so
          the {consumers.length} of them add up to the {estate.requirementTotal(CURRENT_PERIOD)} above.
        </p>
      </header>

      <div className="tiers">
        {PROVENANCE_TIERS.map((tier) => {
          const inTier = consumers.filter((useCase) => useCase.provenance === tier)

          return (
            <section className="tier" key={tier} data-testid={`tier-${tier}`}>
              <h2 className="tier__name">
                <span className={`tag tag--tier tag--tier-${tier}`}>{PROVENANCE_LABELS[tier]}</span>
                <span className="tier__count">
                  {inTier.length} of {consumers.length} consumers
                </span>
              </h2>
              <p className="tier__claim">{PROVENANCE_CLAIMS[tier]}</p>
              <ul className="tier__list">
                {inTier.map((useCase) => (
                  <li key={useCase.id}>
                    {useCase.name}
                    {useCase.userCreated === true && <span className="tag tag--build">you raised this</span>} —{' '}
                    {estate.requirementsForUseCase(useCase.id, CURRENT_PERIOD).length} requirements
                  </li>
                ))}
              </ul>
              <p className="tier__note">{TIER_NOTES[tier]}</p>
            </section>
          )
        })}
      </div>

      <Assumptions period={CURRENT_PERIOD} />

      <div className="placeholder">
        <p className="placeholder__line placeholder__line--plain">
          <strong>One verifiable anchor does more than a hundred plausible figures.</strong> That is the whole reason
          the other {consumers.length - consumers.filter((useCase) => useCase.provenance === 'established').length} are allowed to be estimates rather than a
          reason to distrust them — and the reason each one says which it is.
        </p>
        <p className="placeholder__line">
          The {periods.length} months of history are generated deterministically from a fixed seed: the same input
          always produces exactly the same series. That is what lets a figure from an earlier period be reproduced
          rather than re-invented, and it is why the period switch recomputes rather than filters.
        </p>
        <p className="placeholder__line">
          What is <strong>not</strong> synthetic is the shape of the problem: the seven availability degrees, the
          separation between not having the data and not having the capability to find out, and the handover to an
          approval queue that no agent can skip.
        </p>

        <button className="button" type="button" onClick={() => onChange({ ...view, about: false })}>
          Back to {back}
        </button>
      </div>
    </section>
  )
}

/**
 * THE PLACE AN OBJECTION BECOMES A CONTRIBUTION.
 *
 * Everything above this argues that the assumptions are labelled. That is the
 * defensible version of the claim and it is also the one that ends the
 * conversation: a reader who thinks the coverage figure for an entity is wrong
 * has been told, politely, that it is an assumption — which answers a question
 * they were not asking.
 *
 * So they can set it. Six boxes, the record's own figure in each, and every
 * figure counted from them recounts on the way to the next paint. What that
 * buys is not accuracy — nothing here is real — but the difference between a
 * room watching a demonstration and a room using one.
 *
 * **The record stays on screen beside whatever they type.** A control that
 * replaced 98% with 60% and said nothing would have turned a labelled
 * assumption into an unannounced one, which is precisely the failure the three
 * tiers above exist to prevent, arriving through the control built to prevent
 * it.
 */
function Assumptions({ period }: { period: string }) {
  const { estate, adjustAssumption, resetAssumptions } = useSession()
  const assumptions = estate.assumptions()
  const adjusted = assumptions.filter((assumption) => assumption.adjusted)

  /*
    The recount is AnaCredit's own portfolio, which is the page's argument in
    one figure: the anchor a reader can verify, answered over the assumptions
    they can change. Any figure would have demonstrated that the environment
    recounts; this one demonstrates what the recount is for.
  */
  const answered = estate.portfolioAvailability(ANCHOR, period)
  const asked = Object.values(answered).reduce((total, count) => total + count, 0)

  return (
    <section className="assume" aria-labelledby="assume-title">
      <h2 className="assume__title" id="assume-title">
        If you think one of these is wrong, set it to what you believe
      </h2>
      <p className="assume__lead">
        The share of its book each entity delivers is an assumption — the bottom tier above, invented on purpose. These
        are the {assumptions.length} of them. Change one and every figure counted from it recounts: the coverage tables,
        the seven-degree answers resting on them, and the portfolio pictures resting on those. Nothing is sent anywhere
        and nothing about the record changes; it lives in this browser until you reset it.
      </p>

      <ul className="assume__list">
        {assumptions.map((assumption) => (
          <li className="assume__row" key={assumption.entityId} data-testid={`assumption-${assumption.entityId}`}>
            <label className="assume__label" htmlFor={`assume-${assumption.entityId}`}>
              {assumption.entityName}
            </label>
            <span className="assume__field">
              <input
                className="assume__input"
                id={`assume-${assumption.entityId}`}
                type="number"
                min={0}
                max={100}
                step={1}
                value={Math.round(assumption.inForce * 100)}
                onChange={(event) => adjustAssumption(assumption.entityId, share(event.target.value))}
              />
              <span aria-hidden="true">%</span>
            </span>
            {/*
              The marker is a word and not a colour, under the same rule every
              other status in this environment obeys: a reader who cannot tell
              the tint apart still has to be able to tell an adjusted figure
              from an untouched one.
            */}
            {assumption.adjusted ? (
              <span className="assume__moved">
                <span className="tag tag--build">you set this</span> the record assumed{' '}
                {Math.round(assumption.record * 100)}%
              </span>
            ) : (
              <span className="assume__moved assume__moved--none">assumed by the record</span>
            )}
          </li>
        ))}
      </ul>

      <p className="assume__recount" data-testid="assumptions-recount">
        Counted over the {assumptions.length} figures as they stand right now,{' '}
        <strong>
          {answered['have-it']} of the {asked} attributes {useCaseById(ANCHOR).name} asks for as at{' '}
          {periodLabel(period)}
        </strong>{' '}
        are answered <em>we have it</em> outright. That figure is not stored anywhere. It is counted from the boxes
        above, every time this page is drawn.
      </p>

      {adjusted.length > 0 && (
        <p className="assume__adjusted" data-testid="assumptions-adjusted">
          <strong>
            {adjusted.length} of {assumptions.length}
          </strong>{' '}
          moved from what the record assumed — {adjusted.map((assumption) => assumption.entityName).join(', ')}. Every
          figure on every screen is now counted over those, and says so wherever this page is reached from.{' '}
          <button className="button button--quiet" type="button" onClick={resetAssumptions}>
            Back to the assumed figures
          </button>
        </p>
      )}
    </section>
  )
}

/**
 * What a person typed, as a share of a book.
 *
 * Clamped here as well as in the derivation, and the repetition is deliberate:
 * the derivation clamps so that no arithmetic can produce a cell above 100%,
 * and this clamps so that the box a person is looking at never shows them a
 * number the environment is not counting with. An empty box reads as nought
 * rather than as NaN — somebody clearing a field to type into it passes
 * through empty on every keystroke, and a NaN there would blank the six
 * figures below it mid-type.
 */
function share(typed: string): number {
  const asked = Number(typed)
  if (!Number.isFinite(asked)) return 0
  return Math.min(100, Math.max(0, Math.round(asked))) / 100
}

/** The one consumer whose demand a reader can check against a public source. */
const ANCHOR = 'anacredit'

const TIER_NOTES: Record<string, string> = {
  established: `The template and the number of attributes it asks for are published by the supervisor, so this consumer’s demand — ${useCaseById(
    'anacredit',
  ).requirementCount} requirements once all of them have been raised — can be checked against a public source rather than taken on trust. It is the one figure in this environment a reader can verify without asking anybody.`,
  derived:
    'Not published as such, but derived from what is: the requirement count follows the published template’s own proportions applied to the anchor above.',
  assumed:
    'Invented, on purpose and with the label attached. The requirement counts, the coverage each entity delivers and the definition conflicts between them are plausible and internally consistent; none of them is a claim about any real bank, and no system name or identifier appears anywhere in this environment.',
}
