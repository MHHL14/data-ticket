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
import { periods, periodLabel } from '../model/periods'
import { PROVENANCE_CLAIMS, PROVENANCE_LABELS, PROVENANCE_TIERS } from '../model/provenance'
import { useEstate } from '../ui/SessionContext'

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
  const consumers = estate.consumers(view.period)

  return (
    <section className="list">
      <header className="list__head">
        <h1 className="list__title">Where these numbers come from</h1>
        <hr className="list__rule" />
        <p className="list__caption">
          Nothing here is stored. Every figure on every screen is counted at the moment it is shown, from a model of{' '}
          <strong>{attributes.length} attributes</strong>, {estate.termTotal()} lexicon terms, {consumers.length} consumers and{' '}
          {entities.length} delivering entities over {periods.length} month-ends. The requirements raised as at{' '}
          {periodLabel(view.period)} number {estate.requirementTotal(view.period)} — a figure that climbs across the history,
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
          The figure beside each consumer below is what that consumer had raised as at {periodLabel(view.period)}, so
          the {consumers.length} of them add up to the {estate.requirementTotal(view.period)} above.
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
                    {estate.requirementsForUseCase(useCase.id, view.period).length} requirements
                  </li>
                ))}
              </ul>
              <p className="tier__note">{TIER_NOTES[tier]}</p>
            </section>
          )
        })}
      </div>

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

const TIER_NOTES: Record<string, string> = {
  established: `The template and the number of attributes it asks for are published by the supervisor, so this consumer’s demand — ${useCaseById(
    'anacredit',
  ).requirementCount} requirements once all of them have been raised — can be checked against a public source rather than taken on trust. It is the one figure in this environment a reader can verify without asking anybody.`,
  derived:
    'Not published as such, but derived from what is: the requirement count follows the published template’s own proportions applied to the anchor above.',
  assumed:
    'Invented, on purpose and with the label attached. The requirement counts, the coverage each entity delivers and the definition conflicts between them are plausible and internally consistent; none of them is a claim about any real bank, and no system name or identifier appears anywhere in this environment.',
}
