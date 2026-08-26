import { periodLabel, type Period } from '../model/periods'
import { useEstate } from '../ui/SessionContext'

/**
 * THE FOURTH SECTION, IN ONE PLACE, FOR EVERY OBJECT THAT HAS ATTRIBUTES.
 *
 * Four drawers answer *can we trust it, and can we prove it* about overlapping
 * sets of the same attributes: one attribute in Requirements, the attributes a
 * register is the record for in Sourcing, the attributes a product publishes
 * and the ones a step produces in Integration. Each of them wrote its own
 * version, and each of those versions said the same thing — that no quality
 * rule was modelled in this environment. That was true for four plans and is
 * not true now, and it would have had to be corrected in four places.
 *
 * So the sentences live here and the arithmetic lives one file further down, in
 * `derive/quality`. A visitor who opens an attribute, then the register it
 * comes from, then the product it lands in, gets three views of one calculation
 * — which is the promise this whole environment is making, tested on the
 * question it is hardest to keep it on.
 *
 * This is the same argument `BuildChain` settles for the chain, and it is
 * settled the same way: one component, no variants, and the only thing a caller
 * chooses is which attributes it is asking about.
 */
export function Assurance({
  attributeIds,
  period,
  /** How the object refers to what it carries — "this register is the record for", say. */
  carries,
}: {
  attributeIds: readonly string[]
  period: Period
  carries: string
}) {
  const estate = useEstate()
  const summary = estate.assuranceOf(attributeIds, period)

  if (summary.attributes === 0) {
    return (
      <div data-testid="assurance-summary">
        <p className="drawer__answer">
          Nothing {carries} as at {periodLabel(period)}, so there is nothing here for a check to read, a control to
          stand over or an evidence pack to contain.
        </p>
      </div>
    )
  }

  const one = summary.attributes === 1

  return (
    <div data-testid="assurance-summary">
      <p className="drawer__answer" data-testid="assurance-checked">
        {one ? (
          summary.guarded === 1 ? (
            <>
              <strong>
                {summary.rules} {summary.rules === 1 ? 'check guards' : 'checks guard'} it
              </strong>{' '}
              as at {periodLabel(period)}, and{' '}
              {summary.deviations === 0
                ? 'none of them found anything this month'
                : `${summary.deviations} of the runs behind them deviated this month`}
              .
            </>
          ) : (
            <>
              <strong>Nothing checks it.</strong> No quality rule guards it as at {periodLabel(period)} — a check gets
              written where a consumer presses, where something arrives and where the lexicon has agreed what the datum
              means, and criticality is on none of those three lists.
            </>
          )
        ) : (
          <>
            <strong>
              {summary.guarded} of the {summary.attributes} attributes {carries} carry a check
            </strong>{' '}
            in force as at {periodLabel(period)} — {summary.rules} checks between them, and{' '}
            {/*
              A RUN, NOT A PART OF THE CHECKS.

              This said *of which N deviated*, and printed *25 checks between
              them, of which 37 deviated* on every register drawer in the
              estate. A check is written once and runs once per delivering
              entity per month, so the runs outnumber the checks and the second
              figure was never a part of the first. The singular branch above
              had it right; this is now the same sentence.
            */}
            {summary.deviations === 0
              ? 'none of the runs behind them deviated'
              : `${summary.deviations} of the runs behind them deviated`}{' '}
            this month.
          </>
        )}
      </p>

      <p className="drawer__meta" data-testid="assurance-controls">
        {summary.critical === 0 ? (
          <>
            {one ? 'It is not a critical data element' : `None of them is a critical data element`}, so no control
            regime applies and there is no evidence to assemble.
          </>
        ) : (
          <>
            {one ? (
              <>A critical data element.</>
            ) : (
              <>
                {summary.critical} of them {summary.critical === 1 ? 'is a critical data element' : 'are critical data elements'}.
              </>
            )}{' '}
            {summary.controls === 0 ? (
              <>
                Nothing stands over {one ? 'it' : 'any of them'}: {summary.uncovered}{' '}
                {summary.uncovered === 1 ? 'is' : 'are'} uncovered, which is the rule catalogue's gap arriving one layer
                up.
              </>
            ) : (
              <>
                {summary.controls} {summary.controls === 1 ? 'control stands' : 'controls stand'} over{' '}
                {one ? 'it' : 'them'}
                {summary.uncovered > 0 && ` and ${summary.uncovered} critical ${
                  summary.uncovered === 1 ? 'element has' : 'elements have'
                } nothing standing over ${summary.uncovered === 1 ? 'it' : 'them'} at all`}
                . {summary.evidenced === 0
                  ? `No evidence pack has been assembled for ${periodLabel(period)} under any of them — packs exist only where somebody made one.`
                  : `${summary.evidenced} of them ${summary.evidenced === 1 ? 'has' : 'have'} an assembled pack for ${periodLabel(period)}; the rest would have to be reconstructed from scratch.`}
              </>
            )}
          </>
        )}
      </p>

      <p className="drawer__meta" data-testid="assurance-chain">
        {summary.chains === 0 ? (
          <>
            No data product publishes {one ? 'it' : 'any of them'}, so there is no chain behind{' '}
            {one ? 'it' : 'them'} to read and nothing an examiner could be shown.
          </>
        ) : summary.chainsUnreadable === 0 ? (
          <>
            The chain behind {one ? 'it' : 'them'} can be read end to end: every step of the{' '}
            {summary.chains === 1 ? 'product' : `${summary.chains} products`} publishing {one ? 'it' : 'them'} has a
            description behind it.
          </>
        ) : (
          <>
            <strong>
              {summary.chainsUnreadable} of the {summary.chains}{' '}
              {summary.chains === 1 ? 'product' : 'products'} publishing {one ? 'it' : 'them'} cannot be read end to end
            </strong>
            . Every one of those chains runs, every month; what it means is that between the register and the published
            figure there is a stretch that exists only as code — which is the answer an examiner gets today.
          </>
        )}
      </p>
    </div>
  )
}
